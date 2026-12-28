import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compareBenefits, supplementScope } from '../src/components/compare/benefit-sources.ts';
import { clauseSourceLinks, coverageSupplementLinks } from '../src/components/product/citation/clause-source.ts';
import { resolveCoverage } from '../src/components/compare/canonical-benefits.ts';
const { products } = JSON.parse(readFileSync(new URL('../public/data/insurance-data.json', import.meta.url)));
const get = id => products.find(p => p.id === id);

test('all products: comparison supplements are exactly the reviewed indexed same-policy supplements of displayed primary rows', () => {
  let count = 0, expectedCount = 0;
  for (const product of products) {
    const expected = clauseSourceLinks(product).supplements;
    expectedCount += [...expected.values()].reduce((sum, links) => sum + links.length, 0);
    assert.deepEqual(coverageSupplementLinks(product), expected, product.id);
    const result = compareBenefits([product]);
    const canonical = resolveCoverage([product]);
    assert.deepEqual(result.map(({key, label, limits}) => ({key,label,limits})), [...canonical.matched,...canonical.others].map(({key,label,limits}) => ({key,label,limits})), product.id);
    for (const row of result) {
      const references = row.entries[0].flatMap(e => (expected.get(e.index) ?? []).map(s => ({...s,item:e.item,limit:e.limit})));
      assert.deepEqual(row.supplemental[0], references, product.id + ':' + row.key);
      count += references.length;
    }
  }
  assert.ok(count > 20, `expected real supplements, found ${count}`);
  assert.equal(count, expectedCount, 'all indexed supplements remain accessible in a single-product comparison');
});

test('AIA ICU and Blue Cross travel link correct supplemental conditions with no foreign-policy leakage', () => {
  const aia = get('critical-illness-aia');
  const icu = compareBenefits([aia]).find(r => r.key === 'icu');
  assert.match(icu.limits[0], /72小時/);
  assert.deepEqual(icu.supplemental[0].map(({href, page}) => [
    new URL(href, 'https://site.invalid').searchParams.get('entry'), page,
  ]), [['22', 15], ['42', 15], ['43', 20], ['44', 13]]);
  assert.match(icu.supplemental[0][0].href, /product=critical-illness-aia.*entry=22/);
  assert.equal(icu.supplemental[0][0].page, 15);
  assert.match(icu.supplemental[0][0].summary, /50,000.*10%/);
  const blue = get('travel-blue-cross');
  const hospital = compareBenefits([blue]).find(r => r.key === 'hospital-cash');
  assert.equal(hospital.supplemental[0][0].page, 10);
  assert.match(hospital.supplemental[0][0].summary, /隔離津貼/);
  assert.match(supplementScope(hospital.supplemental[0][0].limit), /尊尚計劃.*智選計劃.*郵輪計劃/);
  const altered = structuredClone(aia);
  altered.coverage[5].source_url = '/docs/brochures/unrelated-policy.pdf#page=12';
  assert.equal(coverageSupplementLinks(altered).has(5), false);
});

test('A signed local table keeps its own numeric links alongside a separately checked external wording', () => {
  const pa = get('accident-dah-sing');
  const refs = product => coverageSupplementLinks(product).get(0) ?? [];
  const ids = links => links.map(link => Number(new URL(link.href,'https://test.invalid').searchParams.get('entry')));
  const links = refs(pa);
  assert.deepEqual(ids(links.filter(x => x.external)), [4, 5, 59, 60]);
  assert.deepEqual(ids(links.filter(x => !x.external)), [1, 55]);
  assert.equal([...coverageSupplementLinks(pa).values()].flat().filter(x => x.external).length, 19);
  assert.match(pa.citations[59].quote, /永久性.*十二/);
  assert.match(pa.citations[60].quote, /剩餘保險期.*不予退還/);
  for (const change of [
    p => p.citations[4].quote += ' changed',
    p => p.citations[4].claim_field = 'coverage[1]',
    p => p.citations[5].page++,
    p => p.citations[59].quote += ' changed',
    p => p.citations[60].page++,
    p => p.coverage[0].limit += ' changed',
    p => p.plan_tiers.reverse(),
    p => p.source_document_version += ' new',
  ]) {
    const alt = structuredClone(pa);
    change(alt);
    assert.equal(refs(alt).some(x => x.external), false, 'do not reuse a partial or stale external group');
  }
  const alt = structuredClone(pa);
  alt.citations[4].claim_summary += ' changed';
  assert.deepEqual(ids(refs(alt)), [1, 55], 'the unchanged primary and local excerpts are independent');
});


test("every approved external group resolves in full to the main row with the same field and version", () => {
  const approved = JSON.parse(readFileSync(new URL("../src/lib/generated/external-coverage-links.json", import.meta.url)));
  for (const [id, {groups, version, tiers}] of Object.entries(approved)) {
    const p = get(id);
    assert.equal(p.source_document_version, version, id);
    assert.deepEqual(p.plan_tiers, tiers, id);
    const supplements = coverageSupplementLinks(p);
    for (const [index, [primary, ...keys]] of Object.entries(groups)) {
      const links = supplements.get(Number(index))?.filter(q => q.external);
      const query = links?.map(q => new URL(q.href, "https://site.invalid").searchParams);
      assert.deepEqual(query?.map(q => q.get("ref")), keys, id + " coverage[" + index + "]");
      for (const q of query) {
        const c = p.citations[Number(q.get("entry"))];
        assert.equal(q.get("kind"), "citation");
        assert.equal(q.get("product"), id);
        assert.equal(c.claim_field, "coverage[" + index + "]");
        assert.match(c.url, /^https:\/\//);
      }
      assert.equal(primary.startsWith("pdf:"), p.coverage[index].source_url.startsWith("/docs/"));
    }
  }
});
