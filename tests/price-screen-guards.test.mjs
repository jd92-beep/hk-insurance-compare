import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {extractItemPrice,extractTravelSinglePrice,extractTravelAnnualPrice,flattenProductsForPriceSort} from '../src/lib/price-sorting.ts';
import {premiumExamples} from '../src/lib/premium-sample.ts';
import {promoDisplay} from '../src/lib/premium-display.ts';
const products=JSON.parse(readFileSync('public/data/insurance-data.json','utf8')).products;
const get=id=>structuredClone(products.find(p=>p.id===id));

test('six ZA cards bind context to the correct exact dated annual trial',()=>{
 for(const id of ['life-za-insure','critical-illness-za-insure']){
  const p=get(id);const cards=flattenProductsForPriceSort([p]);assert.equal(cards.length,3);
  for(const c of cards){assert.ok(c.numericPrice);assert.equal(c.priceObservation.checked,p.premium_sample.checked);assert.equal(c.priceObservation.checked,'2026-12-28');assert.match(c.priceObservation.scenario,/年繳.*上次生日年齡/);assert.match(c.priceObservation.conditions,/未明示是否含徵費/);}
 }
});

test('bad, mismatched, future or non-calculator sample cannot supply card context or price',()=>{
 const p=get('life-za-insure');const before=flattenProductsForPriceSort([p]).map(c=>c.numericPrice);
 for(const change of [s=>s.checked='2027-12-26',s=>s.source='https://not-in-sources.invalid/',s=>s.currency='USD',s=>s.method='published-table',s=>s.rows[0].age30=999,s=>s.scenario='ZA 月繳保額 HK$1,000,000']){
  const x=structuredClone(p);change(x.premium_sample);const cards=flattenProductsForPriceSort([x]);assert.deepEqual(cards.map(c=>c.numericPrice),before);assert.equal(cards[0].priceObservation,undefined);
 }
});

test('inactive, unresolved, missing-status and service-only do not enter priced ranking or validated promo/sample',()=>{
 const life=get('life-za-insure'), travel=get('travel-msig');
 for(const patch of [{record_status:'unverified'},{record_status:undefined},{record_status:'archived'},{record_status:'discontinued'},{service_only:true},{identity_unconfirmed:true}]){
  const a={...life,...patch};assert.equal(extractItemPrice(a).numericPrice,null);assert.ok(flattenProductsForPriceSort([a]).every(c=>c.numericPrice===null));assert.equal(premiumExamples(a).length,0);
  const b={...travel,...patch};assert.equal(extractTravelSinglePrice(b).numericPrice,null);assert.equal(extractTravelAnnualPrice(b).numericPrice,null);assert.equal(promoDisplay(b).present,false);
 }
 const unresolved={...life,record_status:'unverified'};assert.match(extractItemPrice(unresolved).priceDisplay,/HK\$600/);assert.match(extractItemPrice(unresolved).priceBasis,/未核實/);
});
