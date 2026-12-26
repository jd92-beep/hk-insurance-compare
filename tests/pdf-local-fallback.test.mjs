import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadVerifiedLocalPdf, MAX_PDF_BYTES } from '../src/lib/pdf-integrity.ts';
import { officialPdfHref } from '../src/lib/local-pdf-source.ts';
import { PDF_DOCUMENT_HASHES } from '../src/lib/generated/pdf-manifest.ts';

const path = Object.keys(PDF_DOCUMENT_HASHES)[0];

test('only the exact reviewed local bytes pass and are not fetched', { skip: process.env.PDF_TEST_SCOPE === 'public' }, async () => {
  const bytes = await readFile(`public${path}`);
  const fetchBefore = globalThis.fetch;
  globalThis.fetch = () => { throw Error('unexpected fetch'); };
  try {
    const actual = await loadVerifiedLocalPdf(new Blob([bytes]), path, new AbortController().signal);
    assert.deepEqual(Buffer.from(actual), bytes);
    await assert.rejects(loadVerifiedLocalPdf(new Blob([bytes, 'x']), path, new AbortController().signal), /版本不符/);
    await assert.rejects(loadVerifiedLocalPdf(new Blob(['<html>']), path, new AbortController().signal), /並非 PDF/);
    await assert.rejects(loadVerifiedLocalPdf(new Blob([bytes]), '/docs/brochures/unknown.pdf', new AbortController().signal), /版本清單/);
  } finally { globalThis.fetch = fetchBefore; }
});

test('reject oversized files before reading and respect cancellation', async () => {
  let read = false;
  const huge = { size: MAX_PDF_BYTES + 1, arrayBuffer() { read = true; throw Error('must not read'); } };
  await assert.rejects(loadVerifiedLocalPdf(huge, path, new AbortController().signal), /超出/);
  assert.equal(read, false);
  const controller = new AbortController(); controller.abort();
  await assert.rejects(loadVerifiedLocalPdf(new Blob(['%PDF-1.7']), path, controller.signal), { name: 'AbortError' });
  const short = { size: 10, async arrayBuffer() { return new ArrayBuffer(3); } };
  await assert.rejects(loadVerifiedLocalPdf(short, path, new AbortController().signal), /讀取不完整/);
});

test('links only add verified PDF page anchors; source pages stay unmodified', () => {
  assert.equal(officialPdfHref('https://example.org/wording.pdf?rev=1', 9), 'https://example.org/wording.pdf?rev=1#page=9');
  assert.equal(officialPdfHref('https://example.org/wording.pdf#page=9', 4, true), 'https://example.org/wording.pdf');
  assert.equal(officialPdfHref('https://example.org/overview#page=9', 4), 'https://example.org/overview');
  assert.equal(officialPdfHref('https://example.org/wording.pdf#page=9', 0), 'https://example.org/wording.pdf');
  assert.equal(officialPdfHref('javascript:alert(1)', 4), null);
  assert.equal(officialPdfHref('https://user:pass@example.org/file.pdf', 4), null);
  assert.equal(officialPdfHref('/docs/brochures/x.pdf', 4), null);
});
