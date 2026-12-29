import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sampleTimeContext,premiumSample} from '../src/lib/premium-sample.ts';
const products=JSON.parse(readFileSync('public/data/insurance-data.json')).products;
const get=id=>products.find(p=>p.id===id);

test('sample time context separates snapshot, public tariff and illustrated example',()=>{
  const trial=premiumSample(get('travel-chubb'),undefined,new Date('2026-12-29T12:00:00Z'));
  const tariff=premiumSample(get('travel-fwd'));
  const illustration={...tariff,illustration:true};
  const display=premiumSample(get('life-fwd'));
  assert.match(sampleTimeContext(trial),/香港時間查核日試算快照/);
  assert.match(sampleTimeContext(trial),/行程或生效日期已過/);
  assert.match(sampleTimeContext(tariff),/查核日唔等於費表生效日期/);
  assert.match(sampleTimeContext(illustration),/唔等於個案投保日期/);
  assert.match(sampleTimeContext(display),/現時金額及條件可能不同/);
});

test('rendered trial and table preserve example dates, amounts, sources and limits',async(t)=>{
  t.mock.timers.enable({apis:['Date'],now:Date.parse('2026-12-29T12:00:00Z')});
  const [{createServer},{default:React},{renderToStaticMarkup},{MemoryRouter}]=await Promise.all([
    import('vite'),import('react'),import('react-dom/server'),import('react-router')]);
  const vite=await createServer({server:{middlewareMode:true,hmr:false,ws:false},appType:'custom',logLevel:'error'});
  try {
    const {default:PremiumExample}=await vite.ssrLoadModule('/src/components/premium/PremiumExample.tsx');
    const {TravelPlanPrices}=await vite.ssrLoadModule('/src/components/compare/TravelPlanPrices.tsx');
    const {FeaturedPremium}=await vite.ssrLoadModule('/src/pages/home/FeaturedCompare.tsx');
    const render=(component,product)=>renderToStaticMarkup(React.createElement(MemoryRouter,null,React.createElement(component,{product})));
    const chubb=render(PremiumExample,get('travel-chubb'));
    for(const value of ['2026-12-26','1月10–14日','官網試算例子','行程或生效日期已過','唔係你嘅即時報價']) assert.ok(chubb.includes(value),value);
    const axa=render(TravelPlanPrices,get('travel-axa'));
    for(const value of ['2027年1月11至17日','HK$456','HK$292','HK$180','試算快照','行程或生效日期已過']) assert.ok(axa.includes(value),value);
    const fwd=render(PremiumExample,get('travel-fwd'));
    for(const value of ['公開保費表例子','HK$207','HK$1,403','費表生效日期','查保費表']) assert.ok(fwd.includes(value),value);
    assert.ok(fwd.includes(`href="${get('travel-fwd').premium_sample.source}"`));
    for(const component of [TravelPlanPrices,FeaturedPremium]) {
      const blueCross=render(component,get('travel-blue-cross'));
      for(const value of ['公開費表例子','2024年11月','2026-12-27','HK$462','HK$248','HK$580','未計會員優惠','是否已含徵費未確認']) assert.ok(blueCross.includes(value),value);
    }
  } finally {await vite.close();}
});
