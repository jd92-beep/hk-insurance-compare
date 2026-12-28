import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { premiumExamples } from '../src/lib/premium-sample.ts';
import { premiumSourceLinks } from '../src/lib/premium-source-links.ts';
import { flattenProductsForPriceSort } from '../src/lib/price-sorting.ts';
import { comparableTiers, scopePlanText } from '../src/lib/plan-scope.ts';

const p = JSON.parse(readFileSync('public/data/insurance-data.json')).products.find(x => x.id === 'domestic-helper-msig');

test('iHelper uses whole terms, including repeated rider cells and a distinct 1-year sort price', () => {
  assert.deepEqual(p.plan_tiers, ['基本計劃', '標準計劃', '優進計劃']);
  assert.deepEqual(flattenProductsForPriceSort([p]).map(row => row.numericPrice), [380,568,750]);
  const byTier = [[380,688],[568,1028,120,200,250,450,280,500],[750,1350,120,200,250,450,380,660]];
  const refs = new Set();
  for (const [i, name] of p.plan_tiers.entries()) {
    const [table, ...trials] = premiumExamples(p, name, new Date('2026-12-31T15:59:59Z'));
    assert.deepEqual(premiumExamples(p, name, new Date('2026-12-31T16:00:00Z')), [table]);
    assert.deepEqual(table.rows.map(r => r.noAge), byTier[i]);
    assert.match(table.source, /Brochure_Sept%202026\.pdf$/);
    const resolve = premiumSourceLinks(p, table);
    for (const row of table.rows) {
      const link = resolve(row, 'noAge');
      assert.equal(link.page, 5);
      assert.ok(link.summary.startsWith(row.plan + '：'));
      assert.ok(!resolve({ ...row, noAge: row.noAge + 1 }, 'noAge'));
      refs.add(link.href);
    }
    assert.equal(trials.length, 4);
    assert.ok(trials.every(t => t.rows.length === (i ? 6 : 2) && t.conditions.includes('未滿45歲')));
  }
  assert.equal(refs.size,18);
});

test('iHelper quote observations are not tariff-derived discounts or unrestricted age quotes', () => {
  assert.ok(p.premium_trials.every(t => t.source.endsWith('domestichelper-insurance/quote')
    && t.method === 'official-calculator' && t.checked === '2026-12-28' && t.trialOffer.validUntil === p.promo.valid_until
    && t.rows.length === 14 && t.rows.every(r => !r.age30 && !r.age60)));
  assert.deepEqual(p.premium_trials.map(t => t.rows.map(r => r.noAge)), [
    [285.26,285.26,426.41,563.05,516.5,653.14,614.1,750.73,636.62,848.33,726.71,938.42,824.31,1036.02],
    [209.19,209.19,312.7,412.9,378.77,478.97,450.34,550.54,466.85,622.11,532.92,688.18,604.49,759.75],
    [516.47,516.47,771.74,1013.48,921.89,1163.63,1109.58,1351.32,1147.12,1508.98,1297.27,1659.13,1484.95,1846.82],
    [378.74,378.74,565.94,743.22,676.05,853.33,813.69,990.97,841.22,1106.58,951.33,1216.69,1088.97,1354.33],
  ]);
  assert.equal(p.promo.valid_until,'2026-12-31');
  assert.ok(!p.source_urls.some(url => url.includes('March%202026')));
});

test('iHelper basic has EC only, accident is Enhanced only, cancer waiting period is not unconditional', () => {
  const tiers = comparableTiers(p);
  const scoped = (tier, row) => scopePlanText(row.limit,tier,tiers,'coverage')?.text;
  assert.deepEqual(tiers.map(t => p.coverage.filter(r => scoped(t,r)).length),[1,15,17]);
  for (const t of tiers) assert.match(scoped(t,p.coverage[0]),/每宗事故 HK\$100,000,000/);
  assert.equal(scoped(tiers[1],p.coverage[5]),undefined);
  assert.match(scoped(tiers[2],p.coverage[5]),/香港休假日/);
  assert.match(p.key_terms.join(' '),/90天內開始或出現徵狀/);
  assert.match(p.key_terms.join(' '),/除第六節個人意外/);
});

test('iHelper records original English limits where the Chinese paraphrase is narrower', () => {
  assert.match(p.key_terms[6], /工作性質首次影響.*首次感染/);
  assert.match(p.coverage[8].limit, /期滿後30天.*最早.*24小時/);
  for (const i of [6, 7]) assert.match(p.coverage[i].limit, /境外起程的遣返或遺體運送/);
  assert.match(p.exclusions[10], /代攜.*物品或金錢/);
  for (const [field, page, phrase] of [
    ['key_terms[6]', 16, 'firstaffectedtheDomesticHelper'],
    ['exclusions[8]', 18, 'anyrepatriationortransportation'],
    ['exclusions[10]', 20, 'itemormoneybeingleftbehind'],
    ['coverage[8]', 19, 'whicheveristhesooner'],
  ]) {
    assert.ok(p.citations.some(c => c.claim_field === field && c.page === page && c.quote.replace(/\s/g,'').includes(phrase)));
  }
});
