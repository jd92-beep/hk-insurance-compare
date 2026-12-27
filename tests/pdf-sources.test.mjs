import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { buildIndex, renderIndex } from '../scripts/build_pdf_sources.mjs';
import { officialPdfSource, decodePdfSource } from '../src/lib/pdf-sources.ts';

const a = 'a'.repeat(64), b = 'b'.repeat(64);
const path = '/docs/brochures/example.pdf';
const make = (extra = {}) => ({sha256:a,status:'matches-current-official-link',document_url:'https://www.aia.com.hk/terms.pdf',source_url:'https://www.aia.com.hk/product',...extra});

test('generated index is deterministic and valid without reading PDFs', () => {
  execFileSync(process.execPath, ['scripts/build_pdf_sources.mjs', '--check'], {stdio:'pipe'});
  const x = buildIndex({[path]:a}, {[path]:make()});
  assert.equal(renderIndex(x),renderIndex(buildIndex({[path]:a}, {[path]:make()})));
});
test('preserves explicit PDF page only for byte-matched documents', () => {
  assert.deepEqual(officialPdfSource('/docs/brochures/aia-ceo-medical-plan-5-tc.pdf#page=4'), {url:'https://www.aia.com.hk/content/dam/hk/zh-hk/pdf/product-brochure/individuals/ceo-medical-plan-5/CEO5_tc.pdf#page=4',sourcePageOnly:false});
  assert.deepEqual(officialPdfSource('/docs/brochures/bupa-global-hk-elite-renewal-notice-202505.pdf#page=4'), {url:'https://www.bupaglobal.com/en/private-health-insurance/hk',sourcePageOnly:true});
  for (const input of ['/docs/brochures/aia-ceo-medical-plan-5-tc.pdf#page=0','/docs/brochures/aia-ceo-medical-plan-5-tc.pdf#page=None','/docs/brochures/aia-ceo-medical-plan-5-tc.pdf?x=1','https://evil.test/docs/brochures/aia-ceo-medical-plan-5-tc.pdf','/docs/brochures/unknown.pdf']) assert.equal(officialPdfSource(input),null);
});
test('rejects changed hash, malformed or insecure URLs, unknown status', () => {
  assert.throws(() => buildIndex({[path]:b},{[path]:make()}),/SHA/);
  for (const url of ['http://www.aia.com.hk/terms.pdf','https://user@www.aia.com.hk/a.pdf','https://www.aia.com.hk/a.pdf#page=2','https://www.aia.com.hk/a.pdf?next=https%3A%2F%2Fevil.test']) assert.throws(() => buildIndex({[path]:a},{[path]:make({document_url:url})}),/URL/);
  assert.throws(() => buildIndex({[path]:a},{[path]:make({status:'revoked'})}),/status/);
  assert.deepEqual(buildIndex({[path]:a},{[path]:make({document_url:'https://untrusted.example/a.pdf'})}),{});
});
test('never substitutes superseded editions or historical withdrawn URLs, including hash aliases', () => {
  const alias='/docs/brochures/alias.pdf', history='/docs/brochures/old.pdf';
  const result=buildIndex({[path]:a,[alias]:a,[history]:a},{[path]:make(),[history]:make({status:'superseded-edition'})});
  assert.deepEqual(result[alias], result[path]);
  assert.equal(result[history],undefined);
  assert.deepEqual(buildIndex({[path]:a},{[path]:make({status:'historical-product-withdrawn'})}),{});
});
test('distributor comparisons cannot claim byte identity; only directly relevant official HTML can be fallback', () => {
  const v=make({status:'distributor-copy-checked-against-issuer',document_url:'https://broker.example/a.pdf'});
  assert.deepEqual(buildIndex({[path]:a},{[path]:v})[path],{url:'https://www.aia.com.hk/product',sourcePageOnly:true});
  assert.deepEqual(buildIndex({[path]:a},{[path]:{...v,source_url:'https://www.aia.com.hk/other.pdf'}}),{});
  assert.deepEqual(buildIndex({[path]:a},{[path]:{...v,source_url:'https://broker.example/product'}}),{});
});
test('conflicting current bytes for an official URL fail closed', () => {
  const other='/docs/brochures/other.pdf';
  assert.throws(() => buildIndex({[path]:a,[other]:b},{[path]:make(),[other]:make({sha256:b})}),/Conflicting/);
});

test('ZA 223030: resolve only the confirmed brochure on the shared distributor path', () => {
  const brochure = 'https://cdn.zaticdn.com/if/zaif-cps-seagull-service/20210120/Product%20Brochure%20-%20ZA%20Cancer_ZH_2895.pdf';
  assert.deepEqual(officialPdfSource('/docs/brochures/za-hk-cancer-protection-summary-tc.pdf#page=3'),
    {url:brochure + '#page=3',sourcePageOnly:false});
  for (const url of [brochure + '?copy=1',brochure.replace('2895','2894'),brochure.replace('20210120','20210119')]) {
    assert.deepEqual(buildIndex({[path]:a},{[path]:make({document_url:url})}),{});
  }
});

const archiveUrl = 'https://www.aig.com.hk/content/dam/aig/apac/hong-kong/documents/brochure/travelwise.pdf';
const archivePage = 'https://www.aig.com.hk/zh/personal/travel-insurance';
const archive = (extra = {}) => ({sha256:a,status:'historical-product-withdrawn',document_url:archiveUrl,source_url:archivePage,checked_at:'2026-12-27',archive_link:{url:archiveUrl,sha256:a,checked_at:'2026-12-27',source:archivePage},...extra});

test('historical AIG link requires explicit four-way matched evidence and carries an h marker', () => {
  const result=buildIndex({[path]:a},{[path]:archive()});
  assert.deepEqual(result[path],{url:archiveUrl,sourcePageOnly:false,historical:true});
  const ts=renderIndex(result);
  assert.match(ts,/0h:travelwise\.pdf/);
  const prefix=archiveUrl.slice(0,archiveUrl.lastIndexOf('/')+1);
  const out=decodePdfSource(path+'#page=3',{[path]:'0h:travelwise.pdf'},[prefix]);
  assert.deepEqual(out,{url:archiveUrl+'#page=3',sourcePageOnly:false,historical:true});
  assert.deepEqual(decodePdfSource(path,{[path]:'0d:travelwise.pdf'},[prefix]),{url:archiveUrl,sourcePageOnly:false});
  assert.deepEqual(decodePdfSource(path+'#page=3',{[path]:'0p:travelwise.pdf'},[prefix]),{url:archiveUrl,sourcePageOnly:true});
  assert.equal(decodePdfSource(path,{[path]:'0x:travelwise.pdf'},[prefix]),null);
});

test('historical links fail closed on mismatches, unsafe publisher, paths, queries, and superseded status', () => {
  const valid=archive();
  for (const patch of [{url:archiveUrl+'?v=1'},{sha256:b},{checked_at:'2026-12-26'},{source:archivePage+'/other'}, {url:undefined}]) {
    assert.deepEqual(buildIndex({[path]:a},{[path]:archive({archive_link:{...valid.archive_link,...patch}})}),{});
  }
  for (const [url,source] of [
    [archiveUrl.replace('www.aig.com.hk','evil.example'),archivePage],
    [archiveUrl,archivePage.replace('www.aig.com.hk','evil.example')],
    [archiveUrl+'?v=1',archivePage], [archiveUrl,archivePage+'?v=1'],
    [archiveUrl.replace('/documents/','/other/'),archivePage],
    [archiveUrl.replace('travelwise.pdf','%2Ftravelwise.pdf'),archivePage],
    [archiveUrl,archiveUrl],
  ]) {
    const v=archive({document_url:url,source_url:source,archive_link:{url,sha256:a,checked_at:'2026-12-27',source}});
    assert.deepEqual(buildIndex({[path]:a},{[path]:v}),{});
  }
  assert.deepEqual(buildIndex({[path]:a},{[path]:archive({archive_link:null})}),{});
  assert.deepEqual(buildIndex({[path]:a},{[path]:archive({status:'superseded-edition'})}),{});
});

test('historical links never propagate to aliases or accept current hash fallback and reject URL conflicts', () => {
  const alias='/docs/brochures/alias.pdf',old='/docs/brochures/old.pdf';
  assert.deepEqual(buildIndex({[path]:a,[alias]:a},{[path]:archive()}),{[path]:{url:archiveUrl,sourcePageOnly:false,historical:true}});
  const current=make();
  const mixed=buildIndex({[path]:a,[old]:a,[alias]:a},{[path]:current,[old]:archive()});
  assert.equal(mixed[alias],undefined);
  assert.equal(mixed[old].historical,true);
  assert.equal(buildIndex({[path]:a,[old]:a},{[path]:current,[old]:archive({archive_link:null})})[old],undefined);
  assert.throws(()=>buildIndex({[path]:a,[old]:b},{[path]:archive(),[old]:make({sha256:b,document_url:archiveUrl})}),/Conflicting/);
  assert.throws(()=>buildIndex({[path]:a,[old]:a},{[path]:archive(),[old]:make({document_url:archiveUrl})}),/Conflicting/);
});
