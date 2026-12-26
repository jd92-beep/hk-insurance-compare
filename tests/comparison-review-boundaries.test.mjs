import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { extractItemPrice, extractTravelAnnualPrice, extractTravelSinglePrice, flattenProductsForPriceSort } from '../src/lib/price-sorting.ts';
import { evidenceScore, presetsFor } from '../src/lib/compare-presets.ts';
import { sourceHref } from '../src/lib/pdf-evidence.ts';

const products = JSON.parse(readFileSync('public/data/insurance-data.json', 'utf8')).products;

test('a premium not marked available cannot become a sortable price', () => {
  const home = { ...products.find(p => p.id === 'home-prudential'), premium_example_basis: undefined, premium_available: false, premium_range: '基本保障每年 HK$680–2,780', premium_notes: '' };
  assert.equal(extractItemPrice(home).numericPrice, null);
  assert.equal(flattenProductsForPriceSort([home])[0].numericPrice, null);
  // Unverified record-level freshness cannot be used for a numeric ordering.
  assert.equal(extractItemPrice({ ...home, record_status: 'unverified', premium_available: true }).numericPrice, null);
  const travel = { ...products.find(p => p.id === 'travel-blue-cross'), premium_available: false, premium_range: '單次7日旅程參考保費：尊尚 HK$502；全年：尊尚 HK$1,000' };
  assert.equal(extractTravelSinglePrice(travel).numericPrice, null);
  assert.equal(extractTravelAnnualPrice(travel).numericPrice, null);
  assert.ok(flattenProductsForPriceSort([travel], { categoryId: 'travel', trip: 'single' }).every(row => row.numericPrice === null));
  assert.equal(extractTravelSinglePrice({ ...travel, premium_available: true }).numericPrice, 502);
});

test('unverified placeholder rows do not improve a comparison preset evidence score', () => {
  const p = { ...products[0], premium_available: false, coverage: [], citations: [], documents_found: [] };
  assert.equal(evidenceScore({ ...p, coverage: [{ item: '醫療', limit: '未核實：請參閱保單' }] }), evidenceScore(p));
  assert.equal(evidenceScore({ ...p, coverage: [{ item: '醫療', limit: 'HK$100,000' }] }), evidenceScore(p));
  assert.ok(evidenceScore({ ...p, coverage: [{ item: '醫療', limit: 'HK$100,000', source_url: 'https://insurer.example/terms' }] }) > evidenceScore(p));
  const candidates = [p, { ...p, id: 'other', insurer: 'other' }].map(item => ({ ...item, category: 'synthetic', coverage: [{ item: '醫療', limit: '未核實', source_url: 'https://insurer.example/terms' }] }));
  assert.deepEqual(presetsFor('synthetic', candidates), []);
});

test('source links preserve external PDF page references and web anchors', () => {
  assert.equal(sourceHref('https://insurer.example/terms.pdf#page=9'), 'https://insurer.example/terms.pdf#page=9');
  assert.equal(sourceHref('https://insurer.example/terms.pdf#page=9', 4), 'https://insurer.example/terms.pdf#page=4');
  assert.equal(sourceHref('https://insurer.example/terms.pdf', 4), 'https://insurer.example/terms.pdf#page=4');
  assert.equal(sourceHref('https://insurer.example/plan#exclusions'), 'https://insurer.example/plan#exclusions');
  assert.equal(sourceHref('/docs/brochures/a.pdf', 3), '/docs/brochures/a.pdf#page=3');
  assert.equal(sourceHref('javascript:alert(1)'), null);
});
