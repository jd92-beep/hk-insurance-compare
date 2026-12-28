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
  const cancellation = product.citations.filter(c => c.claim_field === 'key_terms[15]');
  const supports = (page, phrase) => cancellation.some(c => c.page === page &&
    c.quote.replace(/\s+/g, '').includes(phrase));
  assert.ok(supports(54, 'noclaimhasbeenpaid'));
  assert.ok(supports(30, 'noclaimhasarisen'));
  assert.ok(supports(22, '無任何索償紀錄'));
  assert.match(product.key_terms[15], /未獲理賠.*無索償紀錄.*未發生索償.*未獲賠時須先確認/);
  assert.match(product.coverage[9].limit, /指定診所.*費用由公司承擔/);
  assert.ok(product.citations.some(c => c.page === 39 && c.quote.replace(/\s+/g, '').includes('Wewillpayforthesetests')));
  assert.ok(product.citations.some(c => c.url.endsWith('upgrade-the-plan-for-pawfect-care') &&
    /100,000.*50,000/.test(c.quote)));
  assert.ok(product.coverage.every(r => r.source_url.startsWith('/docs/brochures/')));
});

test('Pet quotes: annual and monthly displayed values, separate channel, pet age not owner age', () => {
  assert.equal(extractItemPrice(product).numericPrice, null);
  assert.equal(product.promo.code, undefined);
  assert.equal(product.original_price, undefined);
  const annual = [[2942,2500,273,232],[4051,3443,376,319],[4701,3995,436,370],[5548,4715,514,436]];
  for (const [i, tier] of product.plan_tiers.entries()) {
    const examples = premiumExamples(product, tier, new Date('2026-12-31T15:59:59Z'));
    const regular = examples.filter(x => !x.trialOffer);
    const [two, ages, breeds] = regular;
    const offers = examples.filter(x => x.trialOffer);
    const [twoOffer, agesOffer, breedsOffer] = offers;
    const [promo, hero] = offers.slice(-2);
    assert.deepEqual(premiumExamples(product, tier, new Date('2026-12-31T16:00:00Z')), regular);
    assert.equal(offers.length, regular.length + 2);
    assert.equal(regular.length, 3);
    for (const example of examples) assert.equal(example.checked, '2026-12-28');
    assert.equal(hero.rows[0].noAge, [2816,3967,4600,5428][i]);
    assert.match(hero.rows[0].plan, /MONEYHERO20/);
    assert.match(promo.rows[0].plan, /MONEYSMART20/);
    assert.deepEqual(two.rows.flatMap((r, n) => [r.noAge, twoOffer.rows[n].noAge]), annual[i]);
    assert.equal(agesOffer.rows.length, ages.rows.length);
    assert.equal(breedsOffer.rows.length, breeds.rows.length);
    assert.equal(new Set(ages.rows.map(r => r.plan.split(' · ')[0])).size, 11);
    assert.equal(breeds.rows.length, 18);
    const pom = table => table.rows.filter(r => r.plan.includes('松鼠犬 1歲') && r.plan.includes('年繳')).map(r => r.noAge);
    assert.deepEqual(pom(breeds), Array(2).fill([3520,4959,5750,6786][i]));
    assert.deepEqual(pom(breedsOffer), Array(2).fill([2992,4215,4887,5768][i]));
    assert.equal(promo.rows[0].noAge, [2146,2972,3433,4052][i]);
    assert.match(promo.conditions, /體檢券.+未確認/);
    for (const sample of examples) for (const r of sample.rows) {
      assert.ok(r.noAge > 0 && !r.age30 && !r.age60);
      assert.equal(r.tier, tier);
      assert.match(r.plan, /年繳|月繳/);
    }
  }
});
