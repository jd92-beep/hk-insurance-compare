import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { verifyVhis, checkSnapshotDigests } from '../scripts/check_vhis_baseline.mjs';
const hash = x => createHash('sha256').update(x).digest('hex');
const sourceNames = ['standard-plans.csv', 'flexi-plans.csv', 'premium-male.xlsx', 'premium-female.xlsx'];
const sourceUrls = {
  'standard-plans.csv':'https://www.vhis.gov.hk/public/data/standard-plans.csv',
  'flexi-plans.csv':'https://www.vhis.gov.hk/public/data/flexi-plans.csv',
  'premium-male.xlsx':'https://www.vhis.gov.hk/doc/en/information_centre/Standard_Plan_Premium_Summary_Male.xlsx',
  'premium-female.xlsx':'https://www.vhis.gov.hk/doc/en/information_centre/Standard_Plan_Premium_Summary_Female.xlsx',
};
function fixture() {
  const files = new Map(), evidence = {}, sources = Object.fromEntries(sourceNames.map(name => [name, {url:sourceUrls[name], bytes: 8, sha256:hash(name)}]));
  const sourcesUrls = Object.fromEntries(sourceNames.map(name => [name,sources[name].url]));
  const std = {cert_base:'S00001',cert_no:'S00001-01-000-01',status:'active'};
  const flex = {cert_base:'F00001',levels:[{cert_no:'F00001-01-000-01',status:'active'}]};
  const tuples=[];
  for(const [base,row] of [[std.cert_base,std],[flex.cert_base,flex.levels[0]]]) for(const [field,suffix] of [['plan_doc_url','PlanDoc-c.pdf'],['premium_doc_url','StandardPremium-c.pdf']]) {
    const url=`https://www.vhis.gov.hk/doc/certifiedplan/${base[0]==='S'?'sp':'fp'}/${base}/${row.cert_no}-${suffix}`;
    const path=`/docs/brochures/${row.cert_no}-${suffix}`; const bytes=Buffer.from(`%PDF-${row.cert_no}-${suffix}`);
    row[field]=url;files.set(path,bytes);evidence[path]={document_url:url,sha256:hash(bytes),status:'matches-current-official-link'};
    tuples.push([row.cert_no,field,url,hash(bytes)]);
  }
  tuples.sort((a,b)=>{for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]<b[i]?-1:1;return 0});
  const rate={basis:'attained',currency:'HKD',start:0,annual:[1,2],source:flex.levels[0].premium_doc_url,
    document_sha256:evidence[`/docs/brochures/${flex.levels[0].cert_no}-StandardPremium-c.pdf`].sha256,new_application_ages:[0,1]};
  const summary={standard_plan_count:1,flexi_product_count:1,flexi_level_count:1,total_cert_bases:2};
  const baseline={sources,as_of:'2026年11月30日',checked_hk:'2026-12-26',registry:summary,
    pdf_check:{count:4,ordered_json_sha256:hash(JSON.stringify(tuples))},standard_rows:4,flexi_age_rows:2,flexi_both_forms:0,flexi_rider_only:0};
  const registry={fetched_at:baseline.checked_hk,source_urls:sourcesUrls,standard_plans:[std],flexi_products:[flex],summary};
  const premiums={source:{as_of:baseline.as_of,fetched_at:baseline.checked_hk,urls:sourcesUrls,
    workbook_sha256:{'premium-male.xlsx':sources['premium-male.xlsx'].sha256,'premium-female.xlsx':sources['premium-female.xlsx'].sha256}},
    standard:{S00001:{male:[1,2],female:[1,2],new_application_ages:[0,1]}},flexi:{[flex.levels[0].cert_no]:rate}};
  const overrides=structuredClone(premiums.flexi);
  return {baseline,registry,premiums,overrides,evidence,expectedSources:structuredClone(sources),readMirror:path=>{if(!files.has(path))throw Error('missing');return files.get(path)},files};
}
const run = f => verifyVhis(f);
test('valid fixture and identical aliases pass, historical differing bytes are ignored',()=>{
 const f=fixture();assert.equal(run(f).pdfs,4);let [path,entry]=Object.entries(f.evidence)[0];
 f.evidence['/docs/brochures/alias.pdf']={...entry};f.files.set('/docs/brochures/alias.pdf',f.files.get(path));
 f.evidence['/docs/brochures/old.pdf']={...entry,sha256:hash('old'),status:'historical'};
 assert.equal(run(f).mirrors,5);
});
test('reject source drift, duplicate certificates and wrong government mapping',()=>{
 let f=fixture();f.registry.source_urls['standard-plans.csv']='https://other.example/';assert.throws(()=>run(f),/source URL mismatch/);
 f=fixture();f.baseline.sources['standard-plans.csv'].sha256=hash('changed');assert.throws(()=>run(f),/government source fingerprint drift/);
 f=fixture();f.registry.flexi_products[0].levels.push(structuredClone(f.registry.flexi_products[0].levels[0]));assert.throws(()=>run(f),/duplicate certificate/);
 f=fixture();f.registry.standard_plans[0].plan_doc_url=f.registry.standard_plans[0].plan_doc_url.replace('S00001-01-000-01','S00002-01-000-01');assert.throws(()=>run(f),/wrong certificate URL/);
});
test('reject missing, changed and competing current mirror bytes',()=>{
 let f=fixture();let [path,entry]=Object.entries(f.evidence)[0];f.files.delete(path);assert.throws(()=>run(f),/missing mirror file/);
 f=fixture();[path]=Object.keys(f.evidence);f.files.set(path,Buffer.from('%PDF-changed'));assert.throws(()=>run(f),/mirror SHA\/PDF mismatch/);
 f=fixture();[path,entry]=Object.entries(f.evidence)[0];f.evidence['/docs/brochures/conflict.pdf']={...entry,sha256:hash('other')};assert.throws(()=>run(f),/conflicting mirror mappings/);
 f=fixture();f.baseline.pdf_check.ordered_json_sha256=hash('bad');assert.throws(()=>run(f),/tuple digest mismatch/);
});
test('reject rate, age and rider discrepancies even if the other copy is changed',()=>{
 let f=fixture();let cert=Object.keys(f.overrides)[0];f.overrides[cert].annual[0]=99;assert.throws(()=>run(f),/tariff or age\/rider metadata/);
 f=fixture();cert=Object.keys(f.overrides)[0];for(const r of [f.overrides[cert],f.premiums.flexi[cert]])r.new_application_ages=[80,10];assert.throws(()=>run(f),/invalid new_application_ages/);
 f=fixture();cert=Object.keys(f.overrides)[0];for(const r of [f.overrides[cert],f.premiums.flexi[cert]]){r.rider_only=true;r.policy_rates=[[1,2]]}assert.throws(()=>run(f),/conflicting rider\/policy/);
});
test('withdrawn certificates remain in mirror count but may lack tariffs',()=>{
 const f=fixture();const plan=f.registry.flexi_products[0].levels[0];plan.status='withdrawn';delete f.premiums.flexi[plan.cert_no];delete f.overrides[plan.cert_no];f.baseline.flexi_age_rows=0;
 assert.equal(run(f).pdfs,4);plan.status='active';assert.throws(()=>run(f),/active flexi tariff missing/);
});
test('offline snapshot digest binds exact bytes',()=>{
 const r=Buffer.from('registry'),p=Buffer.from('premium'),o=Buffer.from('overrides');
 const b={offline_snapshots:{registry_json_sha256:hash(r),premiums_json_sha256:hash(p),flexi_overrides_json_sha256:hash(o)}};
 assert.doesNotThrow(()=>checkSnapshotDigests(b,r,p,o));assert.throws(()=>checkSnapshotDigests(b,Buffer.from('changed'),p,o),/snapshot drift/);
});
