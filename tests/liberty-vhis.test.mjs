import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { premiumAnchor } from '../src/lib/vhis-premium-anchors.ts';
import { wordingAnchor, wordingClauses, wordingSupplements } from '../src/lib/vhis-wording.ts';

const read = path => JSON.parse(readFileSync(path));
const register = read('public/data/vhis-plans.json');
const grid = read('public/data/vhis-premiums.json');
const rows = [...register.standard_plans, ...register.flexi_products.flatMap(x => x.levels)];
const examples = {
  'S00017-01-000-02': ['420,000', 2277, 9830],
  'F00046-01-000-02': ['2,000,000', 11660, 33440],
  'F00047-01-000-02': ['500,000', 4081, 11704],
  'F00047-01-001-02': ['500,000', 4898, 14045],
  'F00048-01-000-02': ['1,000,000', 6180, 17724],
  'F00048-01-001-02': ['1,000,000', 7417, 21268],
};

test('Liberty: annual-only unisex tariffs bind either age panel, never the stale Chinese Premium tariff', () => {
  for (const [cert, [, age30, age60]] of Object.entries(examples)) {
    const b = cert.slice(0, 6);
    const { premium_doc_url: tariff } = rows.find(x => x?.cert_no === cert);
    const proof = read('src/lib/generated/vhis-anchors/' + b + '.json');
    const annual = b.startsWith('S') ? grid.standard[b].male : grid.flexi[cert].annual;
    assert.equal(annual[30], age30);
    assert.equal(annual[60], age60);
    if (b.startsWith('S')) assert.deepEqual(annual, grid.standard[b].female);
    for (let age = 0; age <= 99; age++) {
      const a = premiumAnchor(proof, cert, tariff, age);
      assert.equal(a.effectiveDate, '2026-11-01');
      assert.equal(a.ageLabel, String(age));
      assert.equal(a.renewalOnly, age > 80);
      assert.deepEqual(a.selection, { firstCell: age >= 50 ? 2 : 0, cellCount: 2 });
      assert.deepEqual(a.rates.map(v => Number(v.replace(/^HK\$/, '').replaceAll(',', ''))), [annual[age]]);
      assert.equal(premiumAnchor(proof, cert, tariff, age, undefined, false, true), null);
    }
  }
});

test('Liberty: same annual cap with or without SMM, separate wording and two amendments for each certificate', () => {
  for (const [cert, [cap]] of Object.entries(examples)) {
    const { plan_doc_url: doc } = rows.find(x => x?.cert_no === cert);
    const a = wordingAnchor(cert, doc);
    assert.ok(a.quote.endsWith('每年保障限額每保單年度$' + cap));
    assert.deepEqual(wordingSupplements(cert, doc).map(n => n.effectiveDate), ['保單生效日', '2023-04-01']);
    const clauses = wordingClauses(cert, doc);
    if (cert.startsWith('F00046')) {
      assert.match(clauses.find(x => x.label === '升房計算').quote, /非自願/);
      assert.match(clauses.find(x => x.label === '表註歧義').quote, /除非自願/);
    } else if (cert.includes('-001-')) {
      assert.match(clauses[0].quote, /並不會賠償.*共同保險金額/);
      assert.match(a.caption, /20%共同保險/);
      assert.equal(wordingAnchor(cert, doc.replace('-001-', '-000-')), null);
    } else if (cert.startsWith('S')) {
      assert.deepEqual(clauses, []);
    }
    if (/^F0004[78]/.test(cert)) {
      const base = clauses.at(-1);
      assert.equal(base.page, cert.startsWith('F00047') ? 22 : 23);
      assert.match(base.quote, /所有保障均不設醫院病房級別選擇的限制.*附加醫療保障/);
      assert.match(base.caption, cert.includes('-001-') ? /另有病房限制/ : /沒有附加醫療保障/);
    }
  }
});


test('Liberty: the rider, exhaustion conditions and the room-upgrade conflict remain reachable from the relevant total', async () => {
  const { coverageSupplementLinks } = await import('../src/components/product/citation/clause-source.ts');
  const product = read('public/data/insurance-data.json').products.find(p => p.id === 'medical-liberty-international');
  const links = coverageSupplementLinks(product);
  const refs = index => (links.get(index) ?? []).map(link =>
    product.citations[Number(new URL(link.href, 'https://site.invalid').searchParams.get('entry'))]);
  for (const [cert, index, cap] of [['F00047-01-001-02', 49, '100,000'], ['F00048-01-001-02', 69, '200,000']]) {
    const claim = product.coverage[index];
    assert.ok(claim.limit.includes(cert) && claim.limit.includes(cap) && claim.limit.includes('20%'));
    const rider = refs(index).find(c => c.claim_summary.includes('20%'));
    assert.ok(rider.claim_summary.includes(cert) && rider.quote.includes(cap));
    assert.ok(refs(index + 1).some(c => c.quote.includes('已經耗盡') && c.claim_summary.includes(cert)));
    for (const c of [...refs(index), ...refs(index + 1)]) {
      if (c.url === '/docs/brochures/liberty-plus-smm-001-en.pdf#page=53') {
        assert.equal(cert, 'F00048-01-001-02');
        assert.ok(c.quote.includes('200,000'));
      } else assert.ok(c.url.toLowerCase().includes(cert.toLowerCase()), c.url);
    }
  }
  const notes = refs(13);
  assert.ok(notes.some(c => c.page === 51 && c.quote.includes('除非自願')));
  assert.ok(notes.some(c => c.page === 53 && c.quote.includes('involuntaryupgrade')));
  assert.ok(notes.some(c => c.page === 5 && c.claim_summary.includes('較有利')));
});

test('Liberty: specialist, surgeon, imaging and follow-up conditions apply to all four plans', () => {
  const product = read('public/data/insurance-data.json').products.find(p => p.id === 'medical-liberty-international');
  for (const i of [4, 18, 36, 55]) {
    const at = delta => product.coverage[i + delta].limit;
    assert.match(at(0), /住院期間.*書面建議.*不可是該主診醫生/);
    for (const j of [3, 4]) assert.match(at(j), /外科醫生費.*3\(f\)/);
    assert.match(at(5), /日症.*主診註冊醫生書面建議/);
    assert.match(at(7), /跟進.*書面建議.*直接相關/);
  }
  for (const i of [6, 17, 28, 39]) assert.match(product.exclusions[i], /產科狀況及其併發症/);
});
