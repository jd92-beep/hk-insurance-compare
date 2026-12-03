import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sourceTarget, sourceHref, findQuote, isScanRegion, evidenceEntries, evidenceHref, resolveEvidence } from '../src/lib/pdf-evidence.ts';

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
