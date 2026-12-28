import { requiresPrivatePdf } from './helpers/pdf-test-scope.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { pdfTextHash, visiblePdfText } from '../src/lib/pdf-visible-text.ts';
import { evidenceEntries, findQuoteHighlights } from '../src/lib/pdf-evidence.ts';

const files = [
  ['public/docs/brochures/fwd-mytravel-tmt-c-2026-003-202610-zh.pdf', 'f1086931515765b3a8d62a91a7c28c365714f72ed681cd62bee9fd79ef1f9ebf'],
  ['public/docs/brochures/bolttech-mytravel-tmt-2026-003-en.pdf', 'e744c72bdf9aee2670f7ef836defd7a9837cc012a7cde94240dd57c20489fa86'],
];
test('exact editions suppress misleading copied text, preserving the English body and other versions', { skip: requiresPrivatePdf }, async () => {
  for (const [file, expected] of files) {
    const bytes = new Uint8Array(fs.readFileSync(file));
    const hash = await pdfTextHash(bytes);
    assert.equal(hash, expected);
    const task = getDocument({ data: bytes });
    try {
      const doc = await task.promise;
      for (let number = 1; number <= doc.numPages; number++) {
        const page = await doc.getPage(number);
        const original = await visiblePdfText(doc, page);
        const safe = await visiblePdfText(doc, page, hash);
        const other = await visiblePdfText(doc, page, '0'.repeat(64));
        assert.deepEqual(other.items, original.items, 'unrelated version unchanged');
        if (file.includes('-zh.pdf')) assert.equal(safe.items.length, 0, `TC p${number}`);
        else {
          const expectedItems = original.items.filter(item => !('str' in item) || !((item.transform[5] >= 42 && item.transform[5] < 70) || (item.transform[5] >= 36 && item.transform[5] < 37.5)));
          assert.deepEqual(safe.items, expectedItems, `EN p${number}: only reviewed footer removed`);
          assert.ok(!safe.items.some(item => 'str' in item && item.str.includes('308 Central Des Voeux')));
          assert.ok(safe.items.some(item => 'str' in item && item.transform[5] >= 70 && item.str.trim()), `EN p${number}: body remains`);
          if (number === 5) {
            const quote = 'For Part III – Benefits Section 12 - CANCELLATION OF JOURNEY, the Period of Insurance starts from the Policy issue date shown on the Certificate of Insurance, or thirty (30) days prior to the Departure Date, whichever is later.';
            const items = safe.items.filter(item => 'str' in item);
            assert.equal(findQuoteHighlights(items.map(item => item.str), quote, undefined, items).status, 'matched');
          }
        }
      }
    } finally { await task.destroy(); }
  }
});

// Exercise the same hash-filtered text used by the viewer, not an unfiltered extraction.
test('all signed FWD and Bolttech English excerpts still match with the guarded layer', { skip: requiresPrivatePdf }, async () => {
  const products = JSON.parse(fs.readFileSync('public/data/insurance-data.json', 'utf8')).products;
  const bytes = new Uint8Array(fs.readFileSync(files[1][0]));
  const hash = await pdfTextHash(bytes);
  assert.equal(hash, files[1][1]);
  const task = getDocument({data: bytes, verbosity: 0});
  try {
    const pdf = await task.promise;
    for (const id of ['travel-fwd', 'travel-bolttech']) {
      const product = products.find(p => p.id === id);
      assert.ok(product);
      const entries = evidenceEntries(product).filter(e => e.review && e.url?.split('#')[0] === '/' + files[1][0].replace(/^public\//, ''));
      assert.ok(entries.length > 0, `${id} has signed English excerpts`);
      const pages = new Map();
      for (const entry of entries) {
        if (!pages.has(entry.page)) pages.set(entry.page, await visiblePdfText(pdf, await pdf.getPage(entry.page), hash));
        const items = pages.get(entry.page).items.filter(item => 'str' in item);
        const match = findQuoteHighlights(items.map(item => item.str), entry.quote, entry.review.premium_cells ?? entry.review.highlight_segments, items);
        assert.equal(match.status, 'matched', `${id} ${entry.kind}[${entry.index}] p${entry.page}`);
      }
      console.log(`${id}: ${entries.length} signed English excerpts matched`);
    }
  } finally { await task.destroy(); }
});

test('EBoost: only the identified offer drops broken glyph runs, leaving usable text and existing highlights', { skip: requiresPrivatePdf }, async () => {
  const bytes = new Uint8Array(fs.readFileSync('public/docs/brochures/fwd-eboost-channel-offer-20261231.pdf'));
  const hash = await pdfTextHash(bytes);
  assert.equal(hash, 'd3f02c7cd4bc8a2e0d276d997fb59b7f557113407028503204ffd4faa8acc59e');
  const task = getDocument({ data: bytes });
  try {
    const pdf = await task.promise;
    assert.equal(pdf.numPages, 2);
    for (const [n, count] of [[1, 9], [2, 45]]) {
      const page = await pdf.getPage(n);
      const runs = data => data.items.map(x => x.str);
      const bad = s => /^([您請])\1+$/.test(s.trim());
      const raw = runs(await page.getTextContent());
      assert.equal(raw.filter(bad).length, count);
      assert.deepEqual(runs(await visiblePdfText(pdf, page, 'another edition')), raw);
      const readable = runs(await visiblePdfText(pdf, page, hash));
      assert.deepEqual(readable, raw.filter(s => !bad(s)));
      if (n === 2) assert.match(readable.join(''), /財務需要分析.*2027年2月28日/);
    }
  } finally {
    await task.destroy();
  }
});
