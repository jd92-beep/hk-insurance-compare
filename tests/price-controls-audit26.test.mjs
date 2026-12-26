import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {extractItemPrice,flattenProductsForPriceSort,sortFlatProductsByPrice} from '../src/lib/price-sorting.ts';
import {premiumExamples} from '../src/lib/premium-sample.ts';
import {comparableTiers,scopePlanText} from '../src/lib/plan-scope.ts';
const products=JSON.parse(readFileSync('public/data/insurance-data.json','utf8')).products;
const get=id=>products.find(p=>p.id===id);
const base={...get('life-za-insure'),id:'fixture',category:'life',plan_tiers:[],record_status:'active',premium_available:true,premium_example_basis:undefined,premium_notes:''};
const parse=text=>extractItemPrice({...base,premium_range:text});
test('annual price takes precedence over a separate monthly price and shows the basis',()=>{
 let r=parse('年繳 HK$1,000；月繳 HK$90/月');assert.equal(r.numericPrice,1000);assert.match(r.priceBasis,/年繳/);assert.match(r.priceSortNote,/年繳 HK\$1,000/);
 r=parse('基本年繳 HK$1,000；附加契約 HK$90/月');assert.equal(r.numericPrice,1000);assert.match(r.priceSortNote,/1,000/);
 r=parse('每年 HK$1,000；保障額 HK$50,000/月');assert.equal(r.numericPrice,1000);
});
test('monthly is kept separate; daily, renewal-only, unsupported and promotions do not become annual',()=>{
 let m=parse('月繳 HK$90/月');assert.equal(m.numericPrice,90);assert.match(m.priceBasis,/月繳.*不作年繳換算/);assert.match(m.priceSortNote,/月繳/);
 for(const text of ['HK$2/日','只限續保，年繳 HK$1,000','附加契約年繳 HK$90','優惠到期前首年年繳 HK$300，續保年繳 HK$900']){let x=parse(text);assert.equal(x.numericPrice,null,text);assert.match(x.priceDisplay,/請查保費表/);assert.equal(x.isQuoteOnly,false);}
 assert.match(parse('首年年繳 HK$900').priceBasis,/首年/);assert.match(parse('續保年繳 HK$900').priceBasis,/續保/);
});
test('decimal annual amounts keep their precise sort order',()=>{
 let a={...parse('每年 HK$1,000.49'),insurer:'X'},b={...parse('每年 HK$1,000.01'),insurer:'Y'};assert.equal(a.numericPrice,1000.49);assert.equal(b.numericPrice,1000.01);assert.deepEqual(sortFlatProductsByPrice([a,b],'asc').map(x=>x.numericPrice),[1000.01,1000.49]);
});
test('age-labelled annual examples select the explicit 30-year value with both ages retained',()=>{
 const p=get('topup-fwd-supplementary');for(const c of flattenProductsForPriceSort([p])){assert.match(c.priceDisplay,/30歲.*60歲/);assert.match(c.priceSortNote,/30歲年繳/);}
});
test('other dated schedules remain distinct from sorted cards and retain own qualifying context',()=>{
 for(const [id,tierName,condition] of [['home-qbe','住客基本',/樓齡50年或以下/],['life-sun-life','SunPlus',/15日至65歲/],['home-blue-cross','家居至專寶 計劃 A',/未計徵費/]]){
  const p=get(id);const tier=comparableTiers(p).find(t=>t.name===tierName);assert.ok(tier);let examples=premiumExamples(p,tier.name);assert.ok(examples.some(s=>condition.test(s.conditions)),id);
  const card=flattenProductsForPriceSort([p]).find(c=>c.tier?.name===tierName);assert.ok(card);assert.equal(card.priceObservation,undefined,'do not infer provenance from equal amount');
  if(id==='home-qbe')assert.match(scopePlanText(p.premium_notes,tier,comparableTiers(p),'premium-note').text,/樓齡上限50年/);
 }
});
