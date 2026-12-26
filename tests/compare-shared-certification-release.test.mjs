import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sharedCertifications} from '../src/components/compare/shared-certification.ts';
const products=JSON.parse(readFileSync('public/data/insurance-data.json')).products;
const get=id=>products.find(p=>p.id===id);

test('shared F00060 is identified precisely, other series codes are not duplicated',()=>{
 const list=[get('medical-bowtie'),get('high-end-bowtie-pink')];
 const rows=sharedCertifications(list);
 assert.deepEqual(rows.map(r=>r.code),['F00060']);
 assert.deepEqual(rows[0].products.map(p=>p.id),['medical-bowtie','high-end-bowtie-pink']);
 assert.deepEqual(sharedCertifications(list.slice(0,1)),[]);
});

test('do not infer overlap from partial codes, repeated tiers or same product',()=>{
 const p=(id,plan_tiers,product_name_zh='')=>({id,plan_tiers,product_name_zh,product_name:id});
 const a=p('a',['計劃 F00060','F00060-01-000-07']);
 const b=p('b',['計劃 F000600','計劃 XF00060']);
 assert.deepEqual(sharedCertifications([a,b]),[]);
 assert.deepEqual(sharedCertifications([a,a]),[]);
 const c=p('c',['F00060-02-000-07']);
 assert.deepEqual(sharedCertifications([a,b,c]).map(x=>[x.code,x.products.map(p=>p.id)]),[['F00060',['a','c']]]);
});

test('notice renders only on overlap and does not imply other codes are duplicates',async()=>{
 const [{createServer},{default:React},{renderToStaticMarkup}]=await Promise.all([import('vite'),import('react'),import('react-dom/server')]);
 const vite=await createServer({server:{middlewareMode:true,hmr:false,ws:false},appType:'custom',logLevel:'error'});
 try{
  const {default:Notice}=await vite.ssrLoadModule('/src/components/compare/SharedCertificationNotice.tsx');
  const render=products=>renderToStaticMarkup(React.createElement(Notice,{products}));
  const html=render([get('medical-bowtie'),get('high-end-bowtie-pink')]);
  assert.match(html,/認可產品重疊提示/);assert.match(html,/<strong[^>]*>F00060<\/strong>/);
  assert.match(html,/其他計劃、版本、級別及保費仍須分別核對/);
  assert.equal(render([get('medical-bowtie')]),'');
 }finally{await vite.close()}
});
