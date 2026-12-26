import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { premiumExamples } from '../src/lib/premium-sample.ts';
import { comparableTiers, scopePlanText } from '../src/lib/plan-scope.ts';
import { extractItemPrice } from '../src/lib/price-sorting.ts';

const product = JSON.parse(readFileSync('public/data/insurance-data.json')).products.find(p => p.id === 'pet-onedegree');
const tiers = comparableTiers(product);

test('OneDegree Pet CEO: four comparable tiers; scans and consultation do not leak between tiers', () => {
  assert.deepEqual(tiers.map(t => t.name), ['精選計劃', '全方位計劃', '尊寵計劃', '珍寵計劃']);
  for (const [i, tier] of tiers.entries()) {
    const limit = name => scopePlanText(product.coverage.find(c => c.item.startsWith(name)).limit, tier, tiers, 'coverage').text;
    assert.ok(limit('年度醫療').startsWith(['HK$30,000','HK$50,000','HK$100,000','HK$100,000'][i]));
    assert.equal(limit('普通科').startsWith('不適用'), i === 0);
    assert.equal(limit('MRI').startsWith('不適用'), i !== 3);
    if (i === 3) assert.match(limit('MRI'), /180天/);
    assert.match(limit('賠償百分比'), /13週至11個月.+50%/);
    assert.match(limit('貓傳染性腹膜炎'), /GS-441524.+70%.+84日.+25,000/);
  }
});

test('Pet CEO v11: controlling text, chronic upgrade, optional benefits and recovery limits', () => {
  const ref = text => product.citations.find(c => c.claim_summary.includes(text));
  assert.equal(ref('從4米或以上').page, 47);
  assert.match(ref('從4米或以上').quote, /4metersorabove/);
  assert.match(ref('中文版用').quote, /超過4米/);
  assert.equal(ref('原保障額不受新增額').page, 21);
  assert.equal(ref('IRIS').page, 27);
  assert.match(ref('化療、免疫').quote, /化療.*免疫治療/);
  assert.match(ref('出院起30天').quote, /出院日期的30天內/);
  assert.equal(product.coverage.filter(x => x.item.includes('另購')).length, 3);
  assert.ok(product.coverage.every(r => r.source_url.startsWith('/docs/brochures/')));
});

test('Pet quotes: annual and monthly displayed values, separate channel, pet age not owner age', () => {
  assert.equal(extractItemPrice(product).numericPrice, null);
  assert.equal(product.promo.code, undefined);
  assert.equal(product.original_price, undefined);
  const annual = [[2942,2500,273,232],[4051,3443,376,319],[4701,3995,436,370],[5548,4715,514,436]];
  for (const [i, tier] of product.plan_tiers.entries()) {
    const [two, ages, breeds, promo] = premiumExamples(product, tier);
    assert.deepEqual(two.rows.map(r => r.noAge), annual[i]);
    assert.equal(new Set(ages.rows.map(r => r.plan.split(' · ')[0])).size, 11);
    assert.equal(breeds.rows.length, 28);
    assert.equal(promo.rows[0].noAge, [2146,2972,3433,4052][i]);
    assert.match(promo.conditions, /體檢券.+未確認/);
    for (const sample of [two, ages, breeds, promo]) for (const r of sample.rows) {
      assert.ok(r.noAge > 0 && !r.age30 && !r.age60);
      assert.equal(r.tier, tier);
      assert.match(r.plan, /年繳|月繳/);
    }
  }
});
