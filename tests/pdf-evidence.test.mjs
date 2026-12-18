import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sourceTarget, sourceHref, findQuote, findQuoteHighlights, isScanRegion, evidenceEntries, evidenceHref, resolveEvidence } from '../src/lib/pdf-evidence.ts';
import { findCoverageHeading } from '../src/lib/pdf-coverage-heading.ts';

test('document addresses reject script URLs, protocol-relative paths and traversal', () => {
  for (const value of ['javascript:alert(1)', '//evil.test/a.pdf', '/docs/brochures/../secret.pdf', '/docs/brochures/%2e%2e/secret.pdf', '/docs/brochures/a%2fb.pdf', '/docs/brochures/a\\b.pdf']) assert.equal(sourceTarget(value), null);
  assert.deepEqual(sourceTarget('/docs/brochures/a.pdf#page=4', 7), { url: '/docs/brochures/a.pdf', page: 7, local: true });
  assert.equal(sourceTarget('/docs/brochures/a.pdf#page=0').page, 1);
  assert.equal(sourceTarget('https://example.com/policy').local, false);
});
test('outside PDF links retain their proven page and other source fragments', () => {
  assert.equal(sourceHref('https://insurer.example/plan.pdf#page=48', 48), 'https://insurer.example/plan.pdf#page=48');
  assert.equal(sourceHref('https://insurer.example/pdf?product=plan#page=62', 62), 'https://insurer.example/pdf?product=plan#page=62');
  assert.equal(sourceHref('https://insurer.example/product#coverage', 2), 'https://insurer.example/product#coverage');
});
test('only a unique normalized literal quotation is highlighted across text runs', () => {
  assert.equal(findQuote(['海外醫療', '費用最高', ' HK$1,000,000'], '海外醫療費用最高 HK$1,000,000').status, 'matched');
  assert.equal(findQuote(['Total indemnity HK$5,000'], 'Maximum HK$5,000').status, 'not-found');
  assert.equal(findQuote(['long quotationlong quotation'], 'long quotation').status, 'ambiguous');
  assert.equal(findQuote([''], 'long quotation').status, 'no-text');
  assert.equal(findQuote(['some words'], '').status, 'no-quote');
});

const textRun = (str, x, y, width = str.length * 9) =>
  ({ str, dir: 'ltr', transform: [9, 0, 0, 9, x, y], width, height: 9 });
const viewport = { scale: 1, userUnit: 1, convertToViewportPoint: (x, y) => [x, y] };

test('coverage labels follow the visible numbered cell without selecting interleaved amounts or descriptions', () => {
  const quote = '賠償在旅程中受保人攜帶及屬於受保人的物品';
  const items = [
    textRun('10.', 50, 594, 12),
    textRun('20,000', 186, 594),
    textRun('行李保障', 68, 594.4),
    textRun(quote, 339, 594.4),
    textRun('9. 行李延誤保障', 50, 565),
  ];
  const anchor = findQuote(items.map(item => item.str), quote);
  assert.equal(anchor.status, 'matched');
  assert.deepEqual(findCoverageHeading({ items }, viewport, anchor, { label: '行李保障（包括手提電話）' }), [
    { start: { run: 0, offset: 0 }, end: { run: 0, offset: 3 } },
    { start: { run: 2, offset: 0 }, end: { run: 2, offset: 4 } },
  ]);
  items[0] = textRun('10.2', 50, 594, 16);
  assert.equal(findCoverageHeading({ items }, viewport, anchor, { label: '行李保障' })[0].end.offset, 4);
  items[0] = textRun('10.', 50, 594, 12);
  items.push(textRun('20. 行李保障', 50, 628));
  assert.equal(findCoverageHeading({ items }, viewport, anchor, { label: '行李保障' }), undefined);
  assert.equal(findCoverageHeading({ items }, viewport, anchor, { label: '行李保障', reviewedText: '10. 行李保障' }).length, 2);
  items.push(textRun('10. 行李保障', 50, 655));
  assert.equal(findCoverageHeading({ items }, viewport, anchor, { label: '行李保障', reviewedText: '10. 行李保障' }), undefined);
});

test('an otherwise exact label elsewhere on a page is not a coverage anchor', () => {
  const quote = '賠償在旅程中受保人攜帶及屬於受保人的物品';
  const items = [textRun('行李保障', 50, 200), textRun(quote, 339, 594)];
  const anchor = findQuote(items.map(item => item.str), quote);
  assert.equal(anchor.status, 'matched');
  assert.equal(findCoverageHeading({ items }, viewport, anchor, { label: '行李保障' }), undefined);
});
test('reviewed fragments stay inside the exact annual-limit row even if an amount repeats', () => {
  const { products } = JSON.parse(readFileSync(new URL('../public/data/insurance-data.json', import.meta.url)));
  const product = products.find(row => row.id === 'medical-bolttech');
  const entry = evidenceEntries(product).find(row => row.kind === 'coverage' && row.item === '每年保障限額');
  assert.equal(entry.page, 31);
  const runs = ['其他限額', '保障項目', '(a) – (l)', '的', '每年保障', '限', '額', '每保單年度', '$420,000',
    '保障項目(a) – (l) 的終身保障限額', '無', '每保單年度', '$420,000'];
  assert.deepEqual(findQuoteHighlights(runs, entry.quote, entry.review.highlight_segments), {
    status: 'matched',
    spans: [
      { start: { run: 1, offset: 0 }, end: { run: 6, offset: 1 } },
      { start: { run: 7, offset: 0 }, end: { run: 8, offset: 8 } },
    ],
  });
  assert.equal(findQuoteHighlights(runs, entry.quote, [runs[9]]).status, 'not-found');
});
test('reviewed scan regions must be finite, non-empty and inside the page', () => {
  const region = { x: 0.1, y: 0.5, width: 0.8, height: 0.03 };
  assert.equal(isScanRegion(region), true);
  for (const invalid of [null, {}, { ...region, x: -0.1 }, { ...region, x: 0.5 }, { ...region, y: Infinity }, { ...region, height: 0 }]) {
    assert.equal(isScanRegion(invalid), false);
  }
});
test('evidence deep links are bound to record content, not arbitrary query text', () => {
  const product = { id: 'test', coverage: [{ item: '醫療', limit: 'HK$1,000', source_url: '/docs/brochures/a.pdf', page: 2, quote: 'Medical expenses HK$1,000' }], citations: [] };
  const entry = evidenceEntries(product)[0];
  const query = new URL(evidenceHref(product.id, entry), 'https://example.test').searchParams;
  assert.equal(resolveEvidence(product, query).entry?.quote, entry.quote);
  product.coverage[0].limit = 'HK$2,000';
  assert.equal(resolveEvidence(product, query).status, 'changed');
  query.set('entry', '-1'); assert.equal(resolveEvidence(product, query).status, 'missing');
});
test('an approved excerpt stops qualifying if its claim, PDF bytes or plan scope change', () => {
  const { products } = JSON.parse(readFileSync(new URL('../public/data/insurance-data.json', import.meta.url)));
  const product = products.find(row => row.id === 'travel-fwd');
  const relevant = row => evidenceEntries(row).find(entry => entry.kind === 'coverage' && entry.index === 1);
  const entry = relevant(product);
  assert.ok(entry.review);
  assert.equal(evidenceEntries(product, { [entry.url.split('#')[0]]: 'a'.repeat(64) }).find(row => row.index === 1 && row.kind === 'coverage').review, undefined);
  assert.ok(!relevant({ ...product, plan_tiers: [...product.plan_tiers, '未核對級別'] }).review);
  const coverage = [...product.coverage];
  coverage[1] = { ...coverage[1], limit: '更新摘要後要再核對' };
  assert.ok(!relevant({ ...product, coverage }).review);
});
