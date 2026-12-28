import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { premiumAnchor } from '../src/lib/vhis-premium-anchors.ts';
import { wordingAnchor, wordingClauses, wordingSupplements } from '../src/lib/vhis-wording.ts';
import { standardPremiumAgeNote } from '../src/components/product/vhis-utils.ts';

const read = f => JSON.parse(readFileSync(f));
const registry = read('public/data/vhis-plans.json');
const grid = read('public/data/vhis-premiums.json');
const number = s => Number(s.replace(/^HK\$/, '').replaceAll(',', ''));
const proofs = base => read('src/lib/generated/vhis-anchors/' + base + '.json');

test('HSBC Life standard: keep the two amendments separate from the annual cap and the tariff date', () => {
  const b = 'S00042';
  const { cert_no: c, plan_doc_url: doc, premium_doc_url: tariff } = registry.standard_plans.find(x => x.cert_base === b);
  const p = proofs(b);
  assert.match(standardPremiumAgeNote(b, 0), /15日/);
  assert.equal(standardPremiumAgeNote(b, 1), undefined);
  assert.match(wordingAnchor(c, doc).quote, /每年保障限額每保單年度\$420,000$/);
  assert.deepEqual(wordingSupplements(c, doc).map(x => x.effectiveDate), ['2021-12-06', '2023-02-06']);
  assert.deepEqual(wordingSupplements(c, doc, {}), []);
  const conditions = wordingClauses(c, doc);
  assert.deepEqual(conditions.map(x => x.page), [19, 32, 30, 31]);
  assert.match(conditions[0].quote, /專科醫生建議.*香港境[内內]住院/);
  assert.match(conditions[1].quote, /30,000.*恩恤身故賠償\$10,000.*420,000/);
  assert.match(conditions[2].quote, /三十\(30\).*九十\(90\).*合理地盡快/);
  assert.match(conditions[3].quote, /年內自殺身故/);
  for (let age = 0; age < 100; age++) {
    const x = premiumAnchor(p, c, tariff, age);
    assert.equal(x.effectiveDate, '2026-11-30');
    assert.equal(x.renewalOnly, age > 80);
    assert.deepEqual(x.rates.map(number), [grid.standard[b].male[age], grid.standard[b].female[age]]);
    assert.equal(premiumAnchor(p, c, tariff, age, undefined, false, true), null);
  }
  assert.deepEqual(premiumAnchor(p, c, tariff, 60).rates.map(number), [8597, 8034]);
});

for (const b of ['F00049', 'F00076']) {
  test(b + ' separates five levels, four deductibles and both age panels for each payment period', () => {
    const p = proofs(b);
    const { levels } = registry.flexi_products.find(x => x.cert_base === b);
    assert.equal(levels.length, 20);
    const limits = { 銅: '5,000,000', 銀: '25,000,000', 金: '30,000,000', 鉑: '35,000,000', 鑽: '40,000,000' };
    for (const { cert_no: c, plan_doc_url: doc, premium_doc_url: tariff, level_zh: level } of levels) {
      const wording = wordingAnchor(c, doc);
      assert.ok(wording.quote.endsWith('港元' + limits[level[0]]));
      assert.ok(wording.quote.includes('(I)-(VIII)'));
      const notices = wordingClauses(c, doc);
      assert.deepEqual(wordingClauses(c, tariff), []);
      assert.deepEqual(wordingClauses(c, doc, {}), []);
      assert.ok(notices.every(r => r.officialUrl === doc && r.sha256 === wording.sha256));
      if (b === 'F00049') {
        assert.match(notices[0].quote, /\(2\)\(IX\)/);
        assert.match(notices[0].caption, /沒有列入/);
      } else {
        assert.match(notices[0].quote, /連續六\(6\)小時/);
        const waiver = notices.find(r => r.label === '調低自付費');
        if (level.includes('（0港元')) assert.equal(waiver, undefined);
        else assert.match(waiver.quote, /五十五\(55\).*一生只可行使一次/);
      }
      for (let age = 0; age < 100; age++) {
        for (const monthly of [false, true]) {
          const a = premiumAnchor(p, c, tariff, age, undefined, false, monthly);
          const offset = (monthly ? 4 : 0) + (age >= 50 ? 2 : 0);
          assert.deepEqual(a.selection, { firstCell: offset, cellCount: 2 });
          assert.equal(a.quote.split(' ')[offset + 1], String(age) + (age > 80 ? '*' : ''));
          assert.equal(a.renewalOnly, age > 80);
          assert.equal(a.period, monthly ? 'monthly' : 'annual');
          if (!monthly) assert.equal(number(a.rates[0]), grid.flexi[c].annual[age]);
        }
      }
    }
    const x = levels[0];
    const at = (age, monthly) => number(premiumAnchor(p, x.cert_no, x.premium_doc_url, age, undefined, false, monthly).rates[0]);
    assert.deepEqual([at(30, false), at(30, true), at(60, false), at(60, true)], [9001, 750.7, 30641, 2555.5]);
  });
}


test('F00079: only the option with SMM carries an additional limit; sex order is read from the original table', () => {
  const b = 'F00079';
  const p = proofs(b);
  const { levels } = registry.flexi_products.find(x => x.cert_base === b);
  assert.equal(levels.length, 2);
  for (const [i, { cert_no: c, plan_doc_url: doc, premium_doc_url: tariff }] of levels.entries()) {
    const a = wordingAnchor(c, doc);
    assert.match(a.quote, /每年保障限額無.*終身保障限額無/);
    const notes = wordingClauses(c, doc);
    assert.equal(notes.length, i ? 9 : 7);
    const [room, limits, incident, proof, firstYear] = notes.slice(-5);
    assert.deepEqual([room.page, limits.page, incident.page, proof.page, firstYear.page], [18, 33, 51, 52, 52]);
    assert.match(room.quote, /不設醫院病房級別選擇的限制/);
    assert.match(limits.quote, /每份保單\$60,000.*每份保單\$10,000/);
    assert.match(incident.quote, /在香港或澳門.*三十\(30\)天內身故.*公開承認.*死因研訊/);
    assert.match(proof.quote, /三十\(30\).*九十\(90\).*合理地盡快/);
    assert.match(firstYear.quote, /年內自殺身故/);
    assert.equal(notes[0].page, 32);
    assert.match(notes[0].quote, /20,000設30%共同保險/);
    if (i) {
      assert.equal(notes[2].page, 33);
      assert.match(notes[2].quote, /120,000.*第181日.*第91日/);
      assert.equal(notes[3].page, 54);
      assert.match(notes[3].quote, /80%.*最長支付期完結前.*不被計算在內/);
    }
    for (let age = 0; age < 100; age++) {
      const annual = premiumAnchor(p, c, tariff, age);
      const monthly = premiumAnchor(p, c, tariff, age, undefined, false, true);
      assert.equal(annual.page, 1);
      assert.equal(monthly.page, 2);
      assert.equal(monthly.renewalOnly, age > 80);
      assert.equal(annual.renewalOnly, age > 80);
      const amounts = [...new Set(annual.rates.map(number))].sort((a,b) => a-b);
      assert.deepEqual(amounts, [grid.flexi[c].annual[age]].flat());
    }
    assert.deepEqual(premiumAnchor(p, c, tariff, 30).rates.map(number), i ? [4456, 5346] : [2696, 3457]);
    assert.deepEqual(premiumAnchor(p, c, tariff, 60).rates.map(number), i ? [14265, 14812] : [9082, 9233]);
  }
});


test('F00049: keep both official room-upgrade lists for every deductible and label the different private nursing rules', async () => {
  const product = read('public/data/insurance-data.json').products.find(x=>x.id==='medical-hsbc-life');
  const { evidenceEntries } = await import('../src/lib/pdf-evidence.ts');
  const entries = evidenceEntries(product);
  const rooms = entries.filter(e => e.kind==='coverage' && e.item.startsWith('自付費及病房'));
  assert.equal(rooms.length,20);
  for (const e of rooms) {
    assert.ok(e.review.highlight_segments[0].includes('可享病房級別'));
    const cert = e.item.match(/F00049-\d\d-000-\d\d/)[0];
    const refs = entries.filter(c=>c.kind==='citation' && product.citations[c.index].claim_field==='coverage['+e.index+']');
    assert.equal(refs.length,2);
    assert.ok(refs.every(c => c.review && c.url.toUpperCase().includes(cert) && c.item.startsWith('條款對照：')));
    const issuer = refs.find(c=>c.page===31), gov = refs.find(c=>c.page===39);
    assert.equal(issuer.review.related_coverage,e.reviewKey);
    assert.match(issuer.quote,/\(2\)\(VIII\)節/);
    assert.doesNotMatch(issuer.quote,/\(2\)\(IX\)/);
    assert.match(gov.quote,/\(2\)\(IX\)節/);
  }
  const limits = product.coverage.map(r => r.limit);
  assert.equal(limits.filter(s => s.includes('主診註冊醫生書面建議物理治療師跟進')).length, 5);
  assert.ok(limits.some(s => /跟進|門診/.test(s) && /90天內合共最多3次/.test(s)));
  assert.ok(limits.some(s => /意外後超過90天.*口腔頜面.*乳癌.*12個月.*乳房/.test(s)));
  assert.ok(limits.some(s => /身故.*一年內自殺.*30天.*90天.*合理地盡快/.test(s)));
  assert.ok(limits.some(s => /穴位按摩.*人參種類/.test(s)));
  assert.match(product.promo.conditions, /第3組.*分行.*須先確認/);
  assert.ok(product.citations.some(c=>c.page===8 && /SelectedGroupGroup1.*Group8/.test(c.quote)));
});
