#!/usr/bin/env node
// Offline, deterministic, whitespace-only display index. No source bytes are changed.
// node --experimental-strip-types scripts/build_pdf_display_spacing.mjs --out /tmp/index.json [--ids-file /tmp/product-ids.json]
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { visiblePdfText } from '../src/lib/pdf-visible-text.ts';
import { evidenceEntries } from '../src/lib/pdf-evidence.ts';
import { PDF_DOCUMENT_HASHES } from '../src/lib/generated/pdf-manifest.ts';
import { pdfDisplayFingerprint } from '../src/lib/pdf-fingerprint.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const prefilter = /%\d|(?:元|歲)\d|\d{1,3}[-–]\d{1,3}\d|\d{1,3}(?:,\d{3})+\d|\d(?:hk\$|us\$|\$|hkd|usd)|(?:below|above|more|less|ear|ears)\d/iu;
function normalized(text) {
  let value = '', offset = 0; const positions = [];
  for (const c of text) {
    const n = c.normalize('NFKC').toLowerCase().replace(/[\s\u00ad]/gu, '');
    for (let j = 0; j < n.length; j++) positions.push({ start: offset, end: offset + c.length });
    value += n; offset += c.length;
  }
  return { value, positions };
}
function gapBetween(a, b) {
  if (!a || !b || a === b || a.dir !== 'ltr' || b.dir !== 'ltr' || a.transform[0] <= 0 || b.transform[0] <= 0 ||
      a.transform[1] !== 0 || b.transform[1] !== 0 || a.transform[2] !== 0 || b.transform[2] !== 0 ||
      a.width <= 0 || b.width <= 0 || a.height <= 0 || b.height <= 0) return false;
  const ah = a.height, bh = b.height, high = Math.max(ah, bh);
  const dy = Math.abs(a.transform[5] - b.transform[5]);
  const gap = b.transform[4] - (a.transform[4] + a.width), xback = a.transform[4] - b.transform[4];
  const superscriptA = /^\s*\d{1,2}\s*$/.test(a.str) && ah <= bh * .75 && a.transform[5] > b.transform[5] + bh * .15;
  const superscriptB = /^\s*\d{1,2}\s*$/.test(b.str) && bh <= ah * .75 && b.transform[5] > a.transform[5] + ah * .15;
  if ((superscriptA || superscriptB) && gap >= -high * .3 && gap <= high * .5 && dy <= high * .75) return true;
  return dy > high * 1.2 || gap > Math.max(12, high * 1.5) || xback > Math.max(12, high * 1.5) || dy > high * .8;
}
// These reviewed bilingual schedules contain English words run together
// in older transcriptions. Only reinsert whitespace supported by the PDF
// text or a real line wrap. Never feed a display offset to the locator.
const proseSources = new Set([
  '/docs/brochures/bupaglobal-elite-hkx-20250616-membership-guide.pdf',
  '/docs/brochures/high-end-bupa-elite-app-hk.pdf',
  '/docs/brochures/topup-bupa-carepro-current-hk.pdf',
  '/docs/brochures/topup-bupa-carepro-wording-hk.pdf',
  '/docs/brochures/topup-bupa-vtop-application-0925.pdf',
  '/docs/brochures/topup-bupa-vtop-sob-2026.pdf',
  '/docs/brochures/topup-bupa-vtop-terms-dec2026.pdf',
  '/docs/brochures/avo-trs01-benefits-202608-en.pdf',
  '/docs/brochures/avo-trs01-winter-202608.pdf',
  '/docs/brochures/avo-trs01-water-202608.pdf',
  '/docs/brochures/avo-trs01-prewedding-202608.pdf',
  '/docs/brochures/avo-trs01-covid-202608.pdf',
  '/docs/brochures/avo-trs01-competition-202608.pdf',
  '/docs/brochures/avo-trs01-policy-202608-en.pdf',
]);
function printedSeparator(items, left, right) {
  const a = items[left.run], b = items[right.run];
  if (a.dir !== 'ltr' || b.dir !== 'ltr') return false;
  if (left.run === right.run) return /^\s+$/u.test(a.str.slice(left.end, right.start));
  const between = a.str.slice(left.end) +
    items.slice(left.run + 1, right.run).map(item => item.str).join('') + b.str.slice(0, right.start);
  if (between) return /^\s+$/u.test(between);
  // A run split within a word at the same baseline is not a space.
  const drop = a.transform[5] - b.transform[5], em = Math.max(a.height, b.height);
  const gap = b.transform[4] - (a.transform[4] + a.width);
  return gapBetween(a, b) && (drop > em * .75 && drop < em * 2.6 && gap < -em ||
    // A side-by-side label and heading (e.g. red/black alert percentage).
    gap > em * 2 && Math.abs(drop) < em * 1.5);
}
/** Unique literal quote only; indices are UTF-16 offsets into the unchanged quote. */
export function detectQuoteSpacing(quote, items, prose = false) {
  const q = normalized(quote); let page = ''; const positions = [];
  for (let run = 0; run < items.length; run++) {
    const n = normalized(items[run].str); page += n.value;
    for (const p of n.positions) positions.push({ run, ...p });
  }
  const start = page.indexOf(q.value);
  if (!q.value || start < 0 || page.indexOf(q.value, start + 1) >= 0) return null;
  const offsets = [];
  for (let i = 1; i < q.value.length; i++) {
    const a = q.value[i - 1], b = q.value[i];
    const numeric = /[\d%]/u.test(a) && /[\d$]/u.test(b) || /[a-z\p{Script=Han}]/u.test(a) && /\d/u.test(b) ||
        /\d/u.test(a) && /^(?:hkd|usd|hk\$|us\$)/u.test(q.value.slice(i));
    const word = prose && (/[a-z]/u.test(a) && /[a-z\d(“–]/u.test(b) ||
      /[.,:;)"”\d*%–-]/u.test(a) && /[a-z]/u.test(b) ||
      /[.:;]/u.test(a) && /^\d+\./u.test(q.value.slice(i)) ||
      /[a-z:]/u.test(a) && /[-%]/u.test(b) || /\d/u.test(a) && b === '–');
    if (!numeric && !word) continue;
    const qp = q.positions[i - 1], qn = q.positions[i];
    if (qp.end !== qn.start || qn.start <= 0 || qn.start >= quote.length ||
        (/[\uD800-\uDBFF]/u.test(quote[qn.start - 1]) && /[\uDC00-\uDFFF]/u.test(quote[qn.start]))) continue;
    const left = positions[start + i - 1], right = positions[start + i];
    if (word && printedSeparator(items, left, right)) {
      offsets.push(qn.start);
      continue;
    }
    if (!numeric || left.run === right.run || left.end !== items[left.run].str.length || right.start !== 0 || !gapBetween(items[left.run], items[right.run])) continue;
    offsets.push(qn.start);
  }
  return [...new Set(offsets)].sort((a, b) => a - b);
}
// In these signed ZA entries the bold title is a reviewed region and has
// no selectable glyphs. Use the visually checked title only on that edition,
// and require the complete rest of the sentence to match exactly once.
const scannedTitles = new Map([
  ['c1e12d25149489d8', '2.4原位癌或初期癌症保障'],
  ['8b925bcc5f77dbb6', '2.2恩恤身故賠償'],
]);
export function spacingAfterScannedTitle(entry, source, sha, items) {
  if (entry.kind !== 'coverage' || entry.review?.scan_regions?.length !== 1 ||
      source !== '/docs/brochures/za-hk-cancer-protection-policy-tc.pdf' ||
      sha !== 'd8a923b6834ae7f9e1be66c0f875a5f01a18a1c0bfb44c72ad0e5c82c8a58a41') return null;
  const title = scannedTitles.get(pdfDisplayFingerprint(source, sha, entry.page, entry.quote));
  if (!title || !entry.quote.startsWith(title)) return null;
  const body = entry.quote.slice(title.length);
  const offsets = detectQuoteSpacing(body, items);
  if (offsets === null) return null;
  const amount = body.indexOf('港元');
  const split = [3, title.length, ...offsets.map(offset => offset + title.length)];
  if (amount >= 0 && /^港元\d/u.test(body.slice(amount))) split.push(title.length + amount + 2);
  return [...new Set(split)].sort((a, b) => a - b);
}
export async function buildPdfDisplaySpacing({ products, ids }) {
  const docs = new Map(), stats = { unresolved: [], products: 0, signedEntries: 0, prefiltered: 0, files: 0, pages: 0, unmatched: 0, records: 0, boundaries: 0 };
  for (const product of products) {
    if (ids && !ids.has(product.id)) continue;
    stats.products++;
    for (const entry of evidenceEntries(product)) {
      if (!entry.review || !entry.page || !entry.url.startsWith('/docs/brochures/') || !entry.quote ||
          (entry.kind !== 'coverage' && entry.kind !== 'citation')) continue;
      stats.signedEntries++;
      const source = entry.url.split('#')[0];
      if (!prefilter.test(entry.quote) && !(proseSources.has(source) && /[a-z]{3}/iu.test(entry.quote))) continue;
      stats.prefiltered++;
      if (!docs.has(source)) docs.set(source, []);
      docs.get(source).push(entry);
    }
  }
  const index = {};
  for (const [source, entries] of [...docs].sort(([a], [b]) => a.localeCompare(b, 'en'))) {
    const expected = PDF_DOCUMENT_HASHES[source];
    if (!expected) throw Error(`Missing manifest hash: ${source}`);
    const bytes = readFileSync(resolve(root, 'public' + source));
    if (createHash('sha256').update(bytes).digest('hex') !== expected) throw Error(`PDF SHA mismatch: ${source}`);
    stats.files++;
    const asset = name => resolve(root, 'public/pdfjs', name) + '/';
    const task = getDocument({ data: new Uint8Array(bytes), cMapUrl: asset('cmaps'), cMapPacked: true,
      standardFontDataUrl: asset('standard_fonts'), wasmUrl: asset('wasm'), verbosity: 0 });
    try {
      const pdf = await task.promise;
      for (const [number, rows] of Map.groupBy(entries, e => e.page)) {
        const page = await pdf.getPage(number);
        const content = await visiblePdfText(pdf, page, expected);
        const items = content.items.filter(item => 'str' in item);
        stats.pages++;
        for (const entry of rows) {
          const offsets = detectQuoteSpacing(entry.quote, items, proseSources.has(source)) ??
            spacingAfterScannedTitle(entry, source, expected, items);
          if (offsets === null) {
            // Multiple hits or a non-literal text layer: keep the source as-is.
            stats.unmatched++;
            stats.unresolved.push({ source, page: number, kind: entry.kind, index: entry.index });
            continue;
          }
          if (!offsets.length) continue;
          const key = pdfDisplayFingerprint(source, expected, number, entry.quote);
          const record = { version: 1, source, sha256: expected, page: number, quote: entry.quote, offsets };
          const bucket = index[key] ??= [];
          const same = bucket.find(x => x.source === source && x.sha256 === expected && x.page === number && x.quote === entry.quote);
          if (same) {
            if (JSON.stringify(same.offsets) !== JSON.stringify(offsets)) throw Error(`Inconsistent physical offsets: ${source} p.${number}`);
          } else { bucket.push(record); stats.records++; stats.boundaries += offsets.length; }
        }
        page.cleanup();
      }
    } finally { await task.destroy(); }
  }
  return { index: Object.fromEntries(Object.entries(index).sort(([a], [b]) => a.localeCompare(b, 'en'))), stats };
}
async function main() {
  const args = process.argv.slice(2); let output, idsFile;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--out' && args[i + 1]) output = args[++i];
    else if (args[i] === '--ids-file' && args[i + 1]) idsFile = args[++i];
    else throw Error('Usage: --out PATH [--ids-file product-ids.json]');
  }
  if (!output) throw Error('--out is required; no generated file is overwritten implicitly');
  let ids;
  if (idsFile) {
    const list = JSON.parse(readFileSync(resolve(idsFile), 'utf8'));
    if (!Array.isArray(list) || !list.every(x => typeof x === 'string') || new Set(list).size !== list.length) throw Error('Invalid product ID list');
    ids = new Set(list);
  }
  const { products } = JSON.parse(readFileSync(resolve(root, 'public/data/insurance-data.json'), 'utf8'));
  if (ids && [...ids].some(id => !products.some(product => product.id === id))) throw Error('Unknown product ID');
  const { index, stats } = await buildPdfDisplaySpacing({ products, ids });
  const result = JSON.stringify(index) + '\n';
  writeFileSync(resolve(output), result);
  console.log(JSON.stringify({ ...stats, bytes: Buffer.byteLength(result), output: resolve(output) }));
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
