import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';import path from 'node:path';import {tmpdir} from 'node:os';import {createHash,webcrypto} from 'node:crypto';import {splitCatalogue} from '../scripts/split_catalogue.mjs';import {onRequest} from '../functions/data/insurance-data.json.js';
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const tmp=await mkdtemp(path.join(tmpdir(),'catalogue-compat-'));
const fixture=async(name,bytes)=>{let d=path.join(tmp,name);await mkdir(path.join(d,'data'),{recursive:true});await writeFile(path.join(d,'data/insurance-data.json'),bytes);await writeFile(path.join(d,'_routes.json'),JSON.stringify({version:1,include:['/api/vhis-premium/*','/docs/brochures/*'],exclude:['/assets/*']}));return d};
const makeEnv=(d,mutate)=>({ASSETS:{async fetch(req){let p=new URL(req.url).pathname;try{const data=await readFile(path.join(d,p));const base=new Response(req.method==='HEAD'?null:data,{headers:{'content-type':p.endsWith('.json')?'application/json':'application/octet-stream','content-length':String(data.length)}});return mutate?.(p,base,data)??base}catch{return new Response('<html>SPA</html>',{headers:{'content-type':'text/html'}})}}}});
const call=(env,method='GET',headers={})=>onRequest({request:new Request('https://test.invalid/data/insurance-data.json',{method,headers}),env});
test('large realistic 26MB byte identical, preserved routes, hash and unchanged static mode',async()=>{let bytes=Buffer.from(JSON.stringify({products:Array.from({length:27000},(_,i)=>({i,name:'香港🐶',text:'a'.repeat(960)}))}));assert.ok(bytes.length>25*1024*1024);let d=await fixture('large',bytes);let m=await splitCatalogue(d);assert.equal(m.split,true);let routes=JSON.parse(await readFile(path.join(d,'_routes.json')));assert.deepEqual(routes.include,['/api/vhis-premium/*','/docs/brochures/*','/data/insurance-data.json']);let resp=await call(makeEnv(d));assert.equal(resp.status,200);assert.deepEqual(Buffer.from(await resp.arrayBuffer()),bytes);assert.equal(m.sha256,createHash('sha256').update(bytes).digest('hex'));assert.equal((await call(makeEnv(d),'HEAD')).status,200);const ranged=await call(makeEnv(d),'GET',{Range:'bytes=0-2'});assert.equal(ranged.status,200);assert.deepEqual(Buffer.from(await ranged.arrayBuffer()),bytes);assert.deepEqual(routes.exclude,['/assets/*']);let small=await fixture('small',Buffer.from('{"n":1}'));assert.equal((await splitCatalogue(small)).split,false);assert.equal((JSON.parse(await readFile(path.join(small,'_routes.json')))).include.length,2)});
test('24 MiB exact split boundary and 25 MiB static cap',async()=>{const threshold=24*1024*1024;for(const n of [threshold-1,threshold,25*1024*1024,25*1024*1024+1]){const bytes=Buffer.from('{"x":"'+'a'.repeat(n-8)+'"}');assert.equal(bytes.length,n);const d=await fixture('boundary-'+n,bytes);assert.equal((await splitCatalogue(d)).split,n>=threshold)}const d=await fixture('too-large-static',Buffer.from('{"x":"'+'a'.repeat(25*1024*1024)+'"}'));await assert.rejects(splitCatalogue(d,{threshold:30*1024*1024}),/Oversize/) });
test('missing, wrong type, wrong length fail; equal length corruption breaks stream',async()=>{let bytes=Buffer.from('{"text":"'+ 'a'.repeat(100)+'"}'),d=await fixture('bad',bytes);await splitCatalogue(d,{threshold:1,partSize:40});for(let mutation of [(p,r)=>p.endsWith('.bin')?new Response('<html>',{headers:{'content-type':'text/html'}}):r,(p,r)=>p.endsWith('.bin')?new Response('x',{headers:{'content-type':'application/octet-stream','content-length':'1'}}):r])assert.equal((await call(makeEnv(d,mutation))).status,503);let r=await call(makeEnv(d,(p,base,data)=>p.endsWith('.bin')?new Response(Buffer.alloc(data.length,120),{headers:{'content-type':'application/octet-stream','content-length':String(data.length)}}):base));assert.equal(r.status,200);await assert.rejects(r.arrayBuffer())});
test('reject unsafe routes and stale output',async()=>{let d=await fixture('stale',Buffer.from('{"a":1}'));await mkdir(path.join(d,'data/legacy-catalogue-parts'));await assert.rejects(splitCatalogue(d,{threshold:1}));let x=await fixture('unsafe',Buffer.from('{"a":1}'));await writeFile(path.join(x,'_routes.json'),JSON.stringify({version:1,include:[],exclude:['/data/*']}));await assert.rejects(splitCatalogue(x,{threshold:1}));});
test.after(async()=>{await rm(tmp,{recursive:true,force:true})});

test('UTF-8 boundaries and original JSON number / escape syntax remain byte-identical', async () => {
  const source=Buffer.from('{"中文":"🐶\\u4e2d","number":9007199254740993,"exp":1e+02}');
  const d=await fixture('literal',source);const m=await splitCatalogue(d,{threshold:1,partSize:7});
  assert.ok(m.parts.length>2);const response=await call(makeEnv(d));assert.deepEqual(Buffer.from(await response.arrayBuffer()),source);
});

test('method and path guarding; missing, HTML or encoded manifest are unavailable',async()=>{
  const d=await fixture('manifest',Buffer.from('{"a":1}'));await splitCatalogue(d,{threshold:1});
  assert.equal((await call(makeEnv(d),'POST')).status,405);
  assert.equal((await onRequest({request:new Request('https://test.invalid/not-catalogue'),env:makeEnv(d)})).status,404);
  for(const mutate of [
    (p,r)=>p.endsWith('manifest.json')?new Response('<html/>',{headers:{'content-type':'text/html'}}):r,
    (p,r)=>p.endsWith('manifest.json')?new Response('{}',{headers:{'content-type':'application/json','content-encoding':'gzip'}}):r,
    (p,r)=>p.endsWith('manifest.json')?new Response('a'.repeat(17000),{headers:{'content-type':'application/json'}}):r,
  ]) assert.equal((await call(makeEnv(d,mutate))).status,503);
});

test('lying or missing length with overlong or truncated body never completes a JSON response',async()=>{
  const d=await fixture('body-length',Buffer.from('{"value":"abcdefghi"}'));await splitCatalogue(d,{threshold:1,partSize:12});
  for(const n of [1,100]){
    const r=await call(makeEnv(d,(p,base)=>p.endsWith('.bin')?new Response('x'.repeat(n),{headers:{'content-type':'application/octet-stream'}}):base));
    assert.equal(r.status,200);await assert.rejects(r.arrayBuffer());
  }
});

test('static mode leaves route bytes unchanged, split preserves unrelated routes and refuses conflicting patterns',async()=>{
  const bytes=Buffer.from('{"a":1}'),d=await fixture('routes-static',bytes),before=await readFile(path.join(d,'_routes.json'));
  await splitCatalogue(d);assert.deepEqual(await readFile(path.join(d,'_routes.json')),before);assert.deepEqual(await readFile(path.join(d,'data/insurance-data.json')),bytes);
  for(const [name,include,exclude] of [['wildcard',['/*'],[]],['excluded',[],['/data/*']]]){
    const f=await fixture('routes-'+name,bytes);await writeFile(path.join(f,'_routes.json'),JSON.stringify({version:1,include,exclude}));await assert.rejects(splitCatalogue(f,{threshold:1}));
  }
});

test('preview intercepts only canonical split output, passes API/static through and never falls back to HTML when missing',async()=>{
  const {cataloguePreview}=await import('../scripts/catalogue_preview.mjs');
  const {PassThrough}=await import('node:stream');
  class Sink extends PassThrough {constructor(){super();this.statusCode=200;this.headers={}}setHeader(k,v){this.headers[k.toLowerCase()]=v}}
  const body=Buffer.from('{"quote":"香港🐶","number":9007199254740993}');
  const dist=await fixture('preview',body);await splitCatalogue(dist,{threshold:1,partSize:8});
  let handler;const plugin=cataloguePreview();assert.equal(plugin.configureServer,undefined);
  plugin.configurePreviewServer({config:{root:tmp,build:{outDir:'preview'}},middlewares:{use(fn){handler=fn}}});
  const invoke=async(url,method='GET')=>{const res=new Sink(),parts=[];res.on('data',x=>parts.push(x));let called=false;
    const end=new Promise((resolve,reject)=>{res.on('end',resolve);res.on('error',reject)});
    await handler({url,method,headers:{}},res,()=>{called=true;res.end()});await end;
    return {called,status:res.statusCode,headers:res.headers,body:Buffer.concat(parts)};
  };
  const result=await invoke('/data/insurance-data.json');assert.equal(result.status,200);assert.deepEqual(result.body,body);assert.match(result.headers['content-type'],/^application\/json/);
  assert.equal((await invoke('/api/vhis-premium/test')).called,true);
  const stat=await fixture('preview-static',body);plugin.configurePreviewServer({config:{root:tmp,build:{outDir:'preview-static'}},middlewares:{use(fn){handler=fn}}});assert.equal((await invoke('/data/insurance-data.json')).called,true);
  await rm(path.join(stat,'data/insurance-data.json'));const missing=await invoke('/data/insurance-data.json');assert.equal(missing.status,503);assert.doesNotMatch(missing.body.toString(),/<html/i);
});

test('manifest path traversal, oversized part and invalid UTF-8 source fail closed',async()=>{
  const d=await fixture('bad-manifest',Buffer.from('{"a":1}'));const valid=await splitCatalogue(d,{threshold:1});
  const invalid=[
    {...valid,parts:[{...valid.parts[0],path:'/data/legacy-catalogue-parts/../outside.bin'}]},
    {...valid,parts:[{...valid.parts[0],size:8*1024*1024+1}],size:8*1024*1024+1},
  ];
  for(const bad of invalid){const r=await call(makeEnv(d,(p,base)=>p.endsWith('manifest.json')?Response.json(bad):base));assert.equal(r.status,503)}
  const broken=await fixture('bad-utf8',Buffer.from([0x7b,0x22,0x61,0x22,0x3a,0x22,0xff,0x22,0x7d]));
  await assert.rejects(splitCatalogue(broken),/encoded data|UTF-8/i);
});
