import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const data=JSON.parse(readFileSync('public/data/insurance-data.json'));
const get=id=>data.products.find(p=>p.id===id);

test('category table displays status and partial renewal scope without labelling active product discontinued',async()=>{
 const [{createServer},{default:React},{renderToStaticMarkup},{MemoryRouter}]=await Promise.all([import('vite'),import('react'),import('react-dom/server'),import('react-router')]);
 const vite=await createServer({server:{middlewareMode:true,hmr:false,ws:false},appType:'custom',logLevel:'error'});
 try{
  const {default:ProductTable}=await vite.ssrLoadModule('/src/components/category/ProductTable.tsx');
  const {CompareProvider}=await vite.ssrLoadModule('/src/providers/CompareProvider.tsx');
  const ids=['high-end-axa-global-elite','pet-allianz','travel-aig','medical-aia'];
  const render=products=>renderToStaticMarkup(React.createElement(MemoryRouter,null,React.createElement(CompareProvider,null,
    React.createElement(ProductTable,{products,color:'#000',coverageKeywords:[]}))));
  const html=render(ids.map(get));
  for(const text of ['僅核到保單服務；新投保待核','產品身份待核（不代表停售）','已停售、不可續保，只供查閱舊保單','有計劃或級別只供現有保單續保，請核對所選級別']) assert.ok(html.includes(text),text);
  const base=get('medical-aia');
  assert.match(render([{...base,plan_tiers:['靈活計劃：級別甲只供續保／級別乙']}]),/有計劃或級別只供現有保單續保/);
  assert.doesNotMatch(render([{...base,plan_tiers:['靈活計劃：81歲起只供續保']}]),/有計劃或級別只供現有保單續保/);
 }finally{await vite.close()}
});
