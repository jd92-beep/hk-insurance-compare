import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { comparableTiers, scopePlanText } from '../src/lib/plan-scope.ts';
import { extractTravelSinglePrice, flattenProductsForPriceSort } from '../src/lib/price-sorting.ts';

const { products } = JSON.parse(readFileSync(new URL('../public/data/insurance-data.json', import.meta.url)));
const get = id => products.find(product => product.id === id);
const values = (product, text, field) => {
  const tiers = comparableTiers(product);
  return tiers.map(tier => scopePlanText(text, tier, tiers, field)?.text ?? null);
};

test('each ordered plan amount keeps its own age bands and shared condition', () => {
  const p = get('travel-fwd');
  assert.deepEqual(comparableTiers(p).map(tier => tier.name), ['經濟計劃','特選計劃','頭等計劃']);
  assert.deepEqual(values(p, p.coverage[0].limit), [
    '60日至70歲 HK$500,000；71至80歲 HK$250,000；住院房間及膳食每日HK$3,000',
    '60日至70歲 HK$1,000,000；71至80歲 HK$500,000；住院房間及膳食每日HK$3,000',
    '60日至70歲 HK$1,500,000；71至80歲 HK$750,000；住院房間及膳食每日HK$3,000',
  ]);
  assert.deepEqual(values(p, '經濟／特選／頭等：HK$100／200'), [null,null,null]);
  assert.deepEqual(values(p, '經濟HK$3,000（每日HK$300）；特選／頭等HK$5,000（每日HK$500）；適用住院或意外強制隔離條件'), [
    'HK$3,000(每日HK$300)；適用住院或意外強制隔離條件', 'HK$5,000(每日HK$500)；適用住院或意外強制隔離條件', 'HK$5,000(每日HK$500)；適用住院或意外強制隔離條件',
  ]);
  const tiers = comparableTiers(p);
  assert.deepEqual(scopePlanText('所有計劃：實際費用；受保單緊急支援條件限制', tiers[0], tiers), {
    kind:'shared', text:'所有計劃:實際費用；受保單緊急支援條件限制',
  });
});

test('premium examples stay with the named plan, and preserve basis and age qualifications', () => {
  const blue = get('travel-blue-cross');
  const offers = flattenProductsForPriceSort([blue], { categoryId:'travel',trip:'single' }).filter(row=>row.numericPrice !== null);
  assert.deepEqual(offers.map(row => [row.tier?.name,row.numericPrice,row.priceBasis]), [
    ['尊尚計劃',462,'7 日旅程'], ['智選計劃',248,'7 日旅程'],
  ]);
  const fees = values(blue, blue.premium_range, 'premium');
  assert.match(fees[0], /單次7日個人參考保費.*HK\$462/);
  assert.doesNotMatch(fees[0], /248/);
  assert.match(values(blue, blue.coverage[0].limit)[1], /HK\$600,000.*70歲以上.*50%/);
  const named = get('travel-generali');
  assert.deepEqual(flattenProductsForPriceSort([named],{categoryId:'travel',trip:'annual'}).map(row=>row.numericPrice), [1680,2580,3780]);
  const withoutTierPrices = { ...blue, premium_range:'單次旅程每日約 HK$50 起' };
  assert.equal(extractTravelSinglePrice(withoutTierPrices, comparableTiers(blue)[0]).numericPrice, null);
  assert.equal(extractTravelSinglePrice(withoutTierPrices).numericPrice, 50);
});

test('other tiers, channels and options are never a selected tier fallback', () => {
  assert.deepEqual(comparableTiers(get('travel-axa')), []);
  assert.deepEqual(comparableTiers(get('travel-allianz')), []);
  const pet = get('pet-fwd');
  const tiers = comparableTiers(pet);
  assert.deepEqual(values(pet, '計劃1不適用，計劃2及3每年分別HK$250及HK$400'), ['不適用',null,null]);
  assert.equal(scopePlanText('產品保費 HK$580 起',tiers[0],tiers,'premium'),null);
  assert.equal(comparableTiers(get('travel-starr')).some(tier=>tier.name.includes('Bupa')), false);
});
