import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {checkMetadata} from '../scripts/check_public_metadata.mjs';
import {validatePublicPhysicalRows} from '../scripts/check_public_physical.mjs';
import {verifyVhis} from '../scripts/check_vhis_baseline.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
function fixture() {
  const bytes=Buffer.from('{"products":[{"id":"a","category":"test"}]}');
  const path='/docs/brochures/a.pdf', hash='a'.repeat(64);
  const version={sha256:hash,status:'matches-current-official-link',source_url:'https://example.com',document_url:'https://example.com/a.pdf',scope:'test',checked_at:'2026-12-25'};
  const audit={schema_version:1,audited_at:'2026-12-26',source_dataset_sha256:createHash('sha256').update(bytes).digest('hex'),summary:{products:1,pdfs:1},documents:[{path,sha256:hash,bytes:123,pages:2,latest_version_status:version.status,version_evidence:{source_url:version.source_url,document_url:version.document_url,scope:version.scope,checked_at:version.checked_at}}],products:[{id:'a',category:'test',name:'a',entries:[],counts:{}}]};
  return {bytes,audit,manifest:{[path]:hash},versions:{[path]:version}};
}

test('public metadata accepts consistent recorded references without opening PDF bytes',()=>{
  assert.deepEqual(checkMetadata(fixture()),{catalogueProducts:1,documents:1,versions:1});
});
test('stale catalogue, changed document hash, dropped document and duplicate ledger fail closed',()=>{
  let x=fixture();x.bytes=Buffer.from('{"products":[]}');assert.throws(()=>checkMetadata(x),/ledger is stale/);
  x=fixture();x.manifest['/docs/brochures/a.pdf']='b'.repeat(64);assert.throws(()=>checkMetadata(x),/hash mismatch/);
  x=fixture();x.audit.documents=[];assert.throws(()=>checkMetadata(x),/manifest\/ledger size mismatch/);
  x=fixture();x.audit.documents.push(x.audit.documents[0]);assert.throws(()=>checkMetadata(x),/duplicate document/);
});
test('version metadata cannot silently change, point to invalid URLs, future dates or cyclic replacements',()=>{
  let x=fixture();x.versions['/docs/brochures/a.pdf'].scope='other';assert.throws(()=>checkMetadata(x),/scope mismatch/);
  x=fixture();x.versions['/docs/brochures/a.pdf'].document_url='http://example.com/a.pdf';assert.throws(()=>checkMetadata(x),/invalid source URL/);
  x=fixture();x.versions['/docs/brochures/a.pdf'].checked_at='2026-12-27';assert.throws(()=>checkMetadata(x),/invalid version date/);
  x=fixture();const v=x.versions['/docs/brochures/a.pdf'];v.status='superseded-edition';v.replaced_by='/docs/brochures/a.pdf';assert.throws(()=>checkMetadata(x),/cyclic replacement/);
});
test('ledger row identity, page and status counts are tied to the catalogue',()=>{
  const x=fixture();
  x.bytes=Buffer.from(JSON.stringify({products:[{id:'a',category:'test',coverage:[{item:'住院',source_url:'/docs/brochures/a.pdf#page=2',quote:'example quote'}]}]}));
  x.audit.source_dataset_sha256=createHash('sha256').update(x.bytes).digest('hex');
  x.audit.products[0].entries=[{kind:'coverage',index:0,item:'住院',source:'/docs/brochures/a.pdf#page=2',page:2,status:'literal-match',flags:[]}];
  x.audit.products[0].counts={'literal-match':1};
  assert.doesNotThrow(()=>checkMetadata(x));
  const altered=structuredClone(x);altered.bytes=x.bytes;altered.audit.products[0].entries[0].page=1;
  assert.throws(()=>checkMetadata(altered),/ledger page differs/);
  x.audit.products[0].entries[0].item='其他';assert.throws(()=>checkMetadata(x),/ledger item differs/);
});
test('physical highlight rows are only shape-checked publicly',()=>{
  const row={row:'第三者',columns:['計劃一','計劃二'],values:['10','20']};
  assert.doesNotThrow(()=>validatePublicPhysicalRows([row]));
  assert.throws(()=>validatePublicPhysicalRows([{...row,values:['10']} ]));
  assert.throws(()=>validatePublicPhysicalRows([{...row,extra:true}]));
});
test('VHIS public path skips only PDF bytes; private default requires and reads them',()=>{
  const read=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url),'utf8'));
  const input={baseline:read('docs/maintenance/vhis-baseline.json'),registry:read('public/data/vhis-plans.json'),premiums:read('public/data/vhis-premiums.json'),overrides:read('public/data/vhis-flexi-premium-overrides.json'),evidence:read('docs/review/pdf-version-evidence.json')};
  let calls=0;const readMirror=()=>{calls++;throw new Error('private fixture: absent PDF')};
  const publicResult=verifyVhis({...input,readMirror,metadataOnly:true});
  assert.ok(publicResult.certificates>0);assert.equal(calls,0);
  assert.throws(()=>verifyVhis({...input,readMirror}),/missing mirror file/);assert.equal(calls,1);
  assert.throws(()=>verifyVhis({...input}),/private PDF byte reader is required/);
  assert.throws(()=>verifyVhis({...input,readMirror,metadataOnly:'true'}),/explicit boolean/);
  const changed={...input,registry:{...input.registry,summary:{...input.registry.summary,total_cert_bases:-1}}};
  assert.throws(()=>verifyVhis({...changed,metadataOnly:true}),/registry summary mismatch/);
  assert.throws(()=>verifyVhis({...changed,readMirror}),/registry summary mismatch/);
});
test('unknown excerpt modes fail closed rather than silently enabling public mode',()=>{
  const result=spawnSync(process.execPath,['--experimental-strip-types','scripts/check_pdf_excerpts.mjs','--public-typo'],{cwd:root,encoding:'utf8'});
  assert.notEqual(result.status,0);assert.match(result.stderr,/Unknown option/);
});
