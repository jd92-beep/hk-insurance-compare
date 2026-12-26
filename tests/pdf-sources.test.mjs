import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { buildIndex, renderIndex } from '../scripts/build_pdf_sources.mjs';
import { officialPdfSource } from '../src/lib/pdf-sources.ts';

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
