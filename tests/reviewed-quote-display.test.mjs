import { requiresPrivatePdf } from './helpers/pdf-test-scope.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { reviewedQuoteDisplay } from '../src/lib/reviewed-quote-display.ts';
import { PDF_DOCUMENT_HASHES } from '../src/lib/generated/pdf-manifest.ts';

const products = JSON.parse(readFileSync(new URL('../public/data/insurance-data.json', import.meta.url))).products;
test('Avo home glyphs follow the specific printed character, without altering evidence matching', () => {
  const home = products.find(p => p.id === 'home-avo');
  const affected = home.citations.filter(c => c.quote.includes('閱') && c.url.includes('hom-o-policy-zh.pdf'));
  assert.equal(affected.length, 10);
  for (const { quote, url, page } of affected) {
    const value = reviewedQuoteDisplay(quote, url, page, quote);
    const glyph = quote.includes('閱漬') ? '污' : quote.includes('閱或以上') ? '歲' : '內';
    assert.equal(value, quote.replace('閱', glyph));
    assert.equal(quote.includes('閱'), true);
    assert.equal(reviewedQuoteDisplay(quote, url, page + 1, quote), quote);
    assert.equal(reviewedQuoteDisplay(quote, url + '0', page, quote), quote);
    assert.equal(reviewedQuoteDisplay(quote, url, page, quote + '其他'), quote);
    const i = quote.indexOf('閱');
    const fragment = quote.slice(i - 3, i + 3);
    assert.equal(reviewedQuoteDisplay(fragment, url, page, quote), fragment.replace('閱', glyph));
  }
});

const product = products.find(p => p.id === 'home-blue-cross');
const citation = product.citations[27];
const pdf = citation.url.split('#')[0];

test('only visually reviewed page 9 table converts 38 extracted ticks for display', () => {
  const before = citation.quote;
  const display = reviewedQuoteDisplay(before, citation.url, citation.page, before);
  assert.equal((before.match(/P/g) ?? []).length, 38);
  assert.equal((display.match(/✓/g) ?? []).length, 38);
  assert.equal(display.replaceAll('✓', 'P').replace(/\s/g, ''), before);
  assert.ok(display.includes('20,000,000' + ' 10,000,000'.repeat(5) + '\n1.業主責任'));
  assert.equal(display.split('\n').length, 9);
  assert.equal(citation.quote, before);
  assert.match(display, /佔用者責任(?: ✓ ){4}- -/);
});

test('other source, page, changed or partial quote are never rewritten', () => {
  const q = citation.quote;
  assert.equal(reviewedQuoteDisplay(q, '/docs/brochures/other.pdf#page=9', 9, q), q);
  assert.equal(reviewedQuoteDisplay(q, citation.url, 8, q), q);
  assert.equal(reviewedQuoteDisplay(q + 'P', citation.url, 9, q + 'P'), q + 'P');
  assert.equal(reviewedQuoteDisplay('PPPP', citation.url, 9, q), 'PPPP');
  assert.equal(reviewedQuoteDisplay('第2部分–公眾責任', citation.url, 9, q), '第2部分–公眾責任');
  assert.equal(reviewedQuoteDisplay(product.coverage[27].quote, product.coverage[27].source_url, 9, product.coverage[27].quote), product.coverage[27].quote);
});

test('reviewed quote source PDF matches its pinned bytes', { skip: requiresPrivatePdf }, () => {
  assert.equal(createHash('sha256').update(readFileSync(`public${pdf}`)).digest('hex'), PDF_DOCUMENT_HASHES[pdf]);
});

test("MaidSafe physical table: the Blue Diamond highlight does not include the Gold description inside the text stream", async () => {
  const { evidenceEntries, reviewedFragments } = await import("../src/lib/pdf-evidence.ts");
  const maid = products.find(p => p.id === "domestic-helper-blue-cross");
  const row = evidenceEntries(maid).find(e => e.kind === "coverage" && e.item.endsWith("藍鑽石"));
  assert.equal(row.page, 2);
  assert.match(row.quote, /藍鑽石.*千足金.*額外住院/);
  const parts = reviewedFragments(row.quote, row.review);
  assert.equal(parts.length, 2);
  assert.match(parts[0], /藍鑽石.*額外保障/);
  assert.match(parts[1], /額外住院及手術.*計劃 B.*20,000.*計劃 C.*25,000/);
  assert.doesNotMatch(parts.join(" "), /千足金/);
});
