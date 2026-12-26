import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { flattenProductsForPriceSort, extractItemPrice } from '../src/lib/price-sorting.ts';
import { comparableTiers } from '../src/lib/plan-scope.ts';
import { withPlanDestination, purchaseUrl } from '../src/lib/product-availability.ts';
import { quotePathway } from '../src/lib/quote-pathway.ts';
import { annualRangeFromText } from '../src/lib/premium-spectrum.ts';

const products = JSON.parse(readFileSync('public/data/insurance-data.json', 'utf8')).products;
const product = id => products.find(p => p.id === id);

test('FWD top-up age 30 premiums stop at the following age, retaining both ages', () => {
  const cards = flattenProductsForPriceSort([product('topup-fwd-supplementary')]);
  assert.deepEqual(cards.map(c => c.numericPrice), [1869, 3760, 6836]);
  for (const card of cards) {
    assert.match(card.priceDisplay, /30歲/);
    assert.match(card.priceDisplay, /60歲/);
    assert.match(card.priceDisplay, /下次生日31及61歲/);
    assert.match(card.priceDisplay, /未計徵費/);
  }
});

test('per-tier prices retain the explicit common area and occupational conditions', () => {
  const [home] = flattenProductsForPriceSort([product('home-hsbc')]);
  assert.match(home.priceDisplay, /526至750平方呎/);
  const [accident] = flattenProductsForPriceSort([product('accident-axa')]);
  assert.match(accident.priceDisplay, /職業第1或2類/);
});

test('explicit annual fee can be ranked without hiding the area and levy conditions', () => {
  const [card] = flattenProductsForPriceSort([product('home-fwd')]);
  assert.equal(card.numericPrice, 420);
  assert.match(card.priceDisplay, /1,000/);
  assert.match(card.priceDisplay, /徵費/);
});

test('unconfirmed FWD quote pathways do not promise instant quotes and keep exact destinations', () => {
  for (const id of ['life-fwd', 'critical-illness-fwd']) {
    const p = product(id);
    for (const tier of comparableTiers(p)) {
      const selected = withPlanDestination(p, tier.code ?? tier.fullName);
      const pathway = quotePathway(selected);
      assert.equal(pathway.buyUrl, purchaseUrl(selected));
      assert.equal(pathway.buyUrl, new URL(p.plan_official_urls[tier.fullName]).href);
      assert.doesNotMatch(`${pathway.headline} ${pathway.buyLabel}`, /即時報價/);
    }
    for (const card of flattenProductsForPriceSort([p])) {
      assert.equal(card.numericPrice, null);
      assert.doesNotMatch(card.priceDisplay, /即時報價/);
    }
  }
});

test('example parser separates a following age from the amount', () => {
  const p = {...product('home-fwd'), premium_range: '30歲年繳 HK$1,869,60歲年繳 HK$5,406', premium_example_basis: '30歲例子'};
  assert.equal(extractItemPrice(p).numericPrice, 1869);
});

test('FWD accident sorts the exact named annual examples with their shared scenario', () => {
  const p = product('accident-fwd');
  const cards = flattenProductsForPriceSort([p]);
  assert.deepEqual(cards.map(c => [c.title, c.numericPrice]), [['標準計劃', 375], ['更心安計劃', 750]]);
  for (const card of cards) assert.match(card.priceDisplay, /職業類別1.*HK\$500,000.*另計徵費/);
  const changed = {...p, premium_range: p.premium_range.replace('職業類別1', '職業類別2')};
  assert.ok(flattenProductsForPriceSort([changed]).every(c => c.numericPrice === null));
});

test('FWD helper compares the one-year premium, never the two-year total as annual', () => {
  const p = product('domestic-helper-fwd');
  const cards = flattenProductsForPriceSort([p]);
  assert.deepEqual(cards.map(c => [c.title, c.numericPrice]), [['一年保單', 680], ['兩年保單', null]]);
  assert.match(cards[0].priceDisplay, /一年保單.*680.*未計徵費/);
  assert.match(cards[1].priceDisplay, /兩年合共.*1,292.*不作一年保費排序/);
  const changed = {...p, premium_range: p.premium_range.replace('未計徵費', '已計徵費')};
  assert.ok(flattenProductsForPriceSort([changed]).every(c => c.numericPrice === null));
});

test('spectrum distinguishes monthly instalments and multi-year totals', () => {
  assert.deepEqual(annualRangeFromText('1年期標準月供HK$38'), {min:456, max:456, monthly:true});
  assert.deepEqual(annualRangeFromText('一年保單：HK$680；兩年保單：兩年合共HK$1,292'), {min:680, max:680, monthly:false});
  assert.deepEqual(annualRangeFromText('30歲年繳 HK$1,869,60歲'), {min:1869, max:1869, monthly:false});
});

test('travel prices retain the source trip geography and insured group', () => {
  const options = {categoryId: 'travel', trip: 'single'};
  const [fwd] = flattenProductsForPriceSort([product('travel-fwd')], options);
  assert.equal(fwd.numericPrice, 207);
  assert.match(fwd.priceDisplay, /7日日本.*207/);
  const [blue] = flattenProductsForPriceSort([product('travel-blue-cross')], options);
  assert.match(blue.priceDisplay, /7日・個人/);
  const [asia] = flattenProductsForPriceSort([product('travel-asia-insurance')], options);
  assert.match(asia.priceDisplay, /亞洲7日成人.*213/);
  const [annual] = flattenProductsForPriceSort([product('travel-fwd')], {categoryId: 'travel', trip: 'annual'});
  assert.match(annual.priceDisplay, /全年亞洲.*1,403/);
});
