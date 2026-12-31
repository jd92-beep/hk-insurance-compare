import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { requiresPrivatePdf } from './helpers/pdf-test-scope.mjs';
import { mirrorPdfUrl, loadMirrorPdf, MAX_PDF_BYTES } from '../src/lib/pdf-integrity.ts';
import { PDF_DOCUMENT_HASHES } from '../src/lib/generated/pdf-manifest.ts';
import { officialPdfSource } from '../src/lib/pdf-sources.ts';

const key = '/docs/brochures/vhis-s00012-01-000-03-zh.pdf';
const url = '/policy-mirror/v1/'+PDF_DOCUMENT_HASHES[key]+'.bin';
const signal = new AbortController().signal;

test('only registered hashes resolve, even if the original issuer only has a landing page', async t => {
  assert.equal(mirrorPdfUrl(key+'#page=31'), url);
  const landing = Object.keys(PDF_DOCUMENT_HASHES).find(k=>officialPdfSource(k)?.sourcePageOnly);
  assert.ok(landing);
  assert.equal(mirrorPdfUrl(landing),'/policy-mirror/v1/'+PDF_DOCUMENT_HASHES[landing]+'.bin');
  const fetch = t.mock.method(globalThis,'fetch',async()=>new Response());
  for(const k of [url, 'https://example.org/test.pdf', key+'?url=x', '/docs/brochures/unknown.pdf',officialPdfSource(landing).url]) {
    assert.equal(mirrorPdfUrl(k),null);
    await assert.rejects(loadMirrorPdf(k,signal));
  }
  await assert.rejects(loadMirrorPdf(key, AbortSignal.abort()));
  assert.equal(fetch.mock.callCount(),0);
});

test('automatic display rejects changed editions, HTML and oversized responses before rendering',async t=>{
  const replies=[new Response('%PDF-1.7\nother edition'),new Response('<html>not the policy</html>'),
    new Response('%PDF-', {headers:{'content-length':String(MAX_PDF_BYTES+1)}})];
  const fetch=t.mock.method(globalThis,'fetch',async (source,opts)=>{
    assert.equal(source,url);
    assert.equal(opts.credentials,'omit');
    assert.equal(opts.referrerPolicy,'no-referrer');
    assert.equal(opts.redirect,'error');
    assert.equal(opts.mode,'cors');
    assert.equal(opts.signal,signal);
    return replies.shift();
  });
  for(const error of [/版本不符/,/並非 PDF/,/超出/]) await assert.rejects(loadMirrorPdf(key,signal),error);
  assert.equal(fetch.mock.callCount(),3);
});

test('render input is the exact pinned insurer document, not a second request',{skip:requiresPrivatePdf},async t=>{
  const bytes=readFileSync('public'+key);
  const fetch=t.mock.method(globalThis,'fetch',async()=>new Response(bytes));
  assert.deepEqual(Buffer.from(await loadMirrorPdf(key,signal)),bytes);
  assert.equal(fetch.mock.callCount(),1);
});

test('large mirror uses only the matching tail and validates the complete original',{skip:requiresPrivatePdf},async t=>{
  const bytes=readFileSync('public'+key);
  const replies=[new Response(bytes.subarray(0,120),{headers:{'X-PDF-Parts':'2'}}),new Response(bytes.subarray(120))];
  const fetch=t.mock.method(globalThis,'fetch',async()=>replies.shift());
  assert.deepEqual(Buffer.from(await loadMirrorPdf(key,signal)),bytes);
  assert.deepEqual(fetch.mock.calls.map(c=>c.arguments[0]),[url,url+'.tail']);
  replies.push(new Response(bytes.subarray(0,120),{headers:{'X-PDF-Parts':'2'}}),new Response('wrong'));
  await assert.rejects(loadMirrorPdf(key,signal),/版本不符/);
});

test('staging rejects unknown hashes, repository output and stale destinations',async t=>{
  const {stageMirror}=await import('../scripts/stage_pdf_mirror.mjs');
  const {mkdtempSync,rmSync}=await import('node:fs');
  const {tmpdir}=await import('node:os');
  const {join}=await import('node:path');
  const fresh=mkdtempSync(join(tmpdir(),'mirror-staging-'));
  t.after(()=>rmSync(fresh,{recursive:true,force:true}));
  const known=[PDF_DOCUMENT_HASHES[key]];
  assert.throws(()=>stageMirror('dist',known),/outside the checkout/);
  assert.throws(()=>stageMirror(fresh,['unknown']),/unknown hash/);
  assert.throws(()=>stageMirror(fresh,known),/EEXIST/);
  if(!requiresPrivatePdf){
    const out=join(fresh,'sample');
    const original=readFileSync('public'+key);
    assert.deepEqual(stageMirror(out,[...known,...known]),{files:1,bytes:original.length,split:0});
    assert.deepEqual(readFileSync(join(out,url)),original);
  }
});
