// Dated evidence. Never attach this receipt to a later catalogue or evidence index.
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const sha = s => createHash('sha256').update(s).digest('hex');
const read = path => readFileSync(path, 'utf8');
const maintenance = path => JSON.parse(read('docs/maintenance/' + path));
const receipt = maintenance('official-sources-2026-12-29.json');
const map = maintenance('legacy-sources-67.json');
const data = read('public/data/insurance-data.json');
const index = read('docs/review/pdf-version-evidence.json');
const counts = (rows, key) => rows.reduce((t,r) => { t[r[key]] = (t[r[key]] ?? 0) + 1; return t; }, {});
const matchingSnapshot = sha(data) === receipt.catalogue_sha256;
const digest = (rows, hashes) => sha(rows.sort().map(url => url + '\t' + hashes.get(url) + '\n').join(''));

test('R25 source receipts: do not treat a refusal, a deferred fetch or an index result as a PDF match', () => {
  const {unconfirmed: pending, pdf_check: pdf, vhis} = receipt;
  assert.equal(map.catalogue_sha256, receipt.catalogue_sha256);
  assert.equal(pending.length, 33);
  assert.equal(new Set(pending.map(x=>x.document_url)).size, pending.length);
  assert.deepEqual(counts(pending, 'reason'), {
    'http-403':9, 'deferred-after-403':18, 'non-pdf':3, 'deferred-after-non-pdf':3,
  });
  assert.deepEqual(counts(pending, 'reason'), pdf.unconfirmed_by_reason);
  assert.equal(pending.filter(r=>r.indexed_at).length, pdf.indexed_text_only);
  assert.equal(pdf.indexed_text_only, 30);
  for (const row of pending) {
    assert.match(row.document_url, /^https:\/\//);
    assert.match(row.prior_sha256, /^[a-f0-9]{64}$/);
    assert.equal(Boolean(row.indexed_at), row.matched_text_markers.length>0);
    if (row.indexed_at) assert.ok(row.indexed_at<=receipt.checked_hk);
  }
  assert.equal(pdf.urls, 1787);
  assert.equal(pdf.matched, 1754);
  assert.equal(pdf.urls - pdf.matched, pending.length);
  assert.equal(pdf.matched, pdf.other_matched+pdf.government_vhis);
  assert.equal(pdf.government_vhis, vhis.core_file_urls + vhis.supplement_or_english_urls);
  assert.equal(vhis.core_file_urls, vhis.certificates*2);
  assert.equal(vhis.certificates, vhis.active + vhis.renewal_only + vhis.withdrawn);
  assert.equal(vhis.certificates, vhis.standard + vhis.flexi);
  assert.equal(Object.keys(vhis.inputs).length, 6);
  assert.equal(map.entries[56].affected_product_ids[0], 'domestic-helper-cntaiping');
  assert.equal(map.entries[56].exact_current_fields['domestic-helper-cntaiping'].length, 28);
});

test('R25 receipts bind the exact dated set of official URLs and full hashes, not filenames or all local copies', t => {
  if (sha(index) !== receipt.version_index_sha256) {
    if (matchingSnapshot) assert.fail('version index changed without a catalogue update: review R25 snapshot scope');
    return t.diagnostic('Newer mapping: the R25 receipt only attests the original Git snapshot');
  }
  const paths = JSON.parse(index);
  const hashes = new Map();
  const current = Object.values(paths).filter(x=>x.status === receipt.scope_status);
  for(const entry of current) {
    const previous=hashes.get(entry.document_url);
    if (previous) assert.equal(previous,entry.sha256);
    hashes.set(entry.document_url,entry.sha256);
  }
  const pending=new Set();
  for (const row of receipt.unconfirmed) {
    assert.equal(paths[row.path].document_url, row.document_url);
    assert.equal(hashes.get(row.document_url), row.prior_sha256);
    pending.add(row.document_url);
  }
  const all=[...hashes.keys()];
  const govt=all.filter(url=>new URL(url).hostname==='www.vhis.gov.hk');
  assert.ok(govt.every(url=>!pending.has(url)));
  const pdf=receipt.pdf_check;
  assert.equal(govt.length,pdf.government_vhis);
  assert.equal(current.length,pdf.version_paths);
  assert.equal(hashes.size,pdf.urls);
  assert.equal(digest(all, hashes),pdf.all_set_sha256);
  assert.equal(digest(all.filter(url=>!pending.has(url)), hashes),pdf.matched_set_sha256);
});

test('R25 legacy map keeps all original IDs and suppresses both promotional deep links', () => {
  const original=read('docs/review/2026-12-26-source-67.md');
  const urls=[...original.matchAll(/^\| (\d+) \| \[(https?:\/\/[^\]]+)\]/gm)].map(x=>x[2]);
  const summary=read('docs/review/2026-12-29-source-67.md');
  const rows=map.entries;
  assert.equal(rows.length,67);
  assert.equal(urls.length,67);
  const states=rows.map(r=>r.recheck);
  assert.deepEqual(counts(states,'result'),{'pdf-match':6,'html-text':13,'maintenance-shell':4,redirect:2,'http-error':36,'connection-error':4,'not-replayed':2});
  assert.equal(rows.filter(r=>Object.keys(r.exact_current_fields).length).length,41);
  assert.equal(rows.flatMap(r=>Object.keys(r.exact_current_fields)).length,42);
  assert.equal(rows.flatMap(r=>Object.values(r.exact_current_fields).flat()).length,118);
  assert.equal(Object.keys(map.product_lookup).length,35);
  for(const [i,row] of rows.entries()) {
    assert.equal(row.number,i+1);
    const url=urls[i];
    if([12,13].includes(row.number)){
      assert.equal(row.legacy_url,null);
      assert.equal(row.legacy_url_sha256,sha(url));
      assert.ok(!summary.includes(url) && !JSON.stringify(map).includes(url));
      assert.equal(row.recheck.result,'not-replayed');
    }else{
      assert.equal(row.legacy_url,url);
      assert.ok(summary.includes('['+row.number+'](<'+url+'>)'));
    }
    if(row.recheck.result==='pdf-match') {
      assert.equal(row.recheck.sha256,row.direct_observation.sha256);
      assert.equal(row.recheck.status,200);
    }
    for(const id of row.affected_product_ids) {
      const target=map.product_lookup[id];
      assert.equal(target.lookup.id,id);
      assert.ok(summary.includes(target.register.replace('.json','.md')+'#policy-'+id));
    }
  }
});

test('R25 precise field matches and page/edition anchors can be reproduced from the pinned snapshot', t=>{
  if(!matchingSnapshot || sha(index)!==receipt.version_index_sha256) return t.diagnostic('Use the recorded build to replay this historical join');
  const byUrl=new Map(map.entries.filter(r=>r.legacy_url).map(r=>[r.legacy_url,{}]));
  const collect=(z,id,path)=>{
    if(typeof z==='string'&&byUrl.has(z)) (byUrl.get(z)[id]??=[]).push(path);
    if(Array.isArray(z))z.forEach((v,i)=>collect(v,id,path+'['+i+']'));
    else if(z&&typeof z==='object')for(const [k,v]of Object.entries(z))collect(v,id,path?path+'.'+k:k);
  };
  for(const p of JSON.parse(data).products)collect(p,p.id,'');
  for(const row of map.entries) {
    if(row.legacy_url)assert.deepEqual(byUrl.get(row.legacy_url),row.exact_current_fields,'link '+row.number);
  }
  for(const [id,target] of Object.entries(map.product_lookup)){
    assert.match(target.register,/^policies\/[a-z0-9-]+\.json$/);
    const p=maintenance(target.register).products.find(p=>p.id===id);
    assert.equal(p.review_state,target.state);
    assert.ok(target.anchors.length);
    for(const doc of target.anchors){
      assert.ok(doc.pages.length && doc.pages.every(n=>Number.isInteger(n)&&n>0));
      const found=p.documents.some(d=>Object.entries(doc).every(([k,v])=>JSON.stringify(d[k]??null)===JSON.stringify(v)));
      assert.ok(found,id+' '+doc.official_url);
    }
  }
});
