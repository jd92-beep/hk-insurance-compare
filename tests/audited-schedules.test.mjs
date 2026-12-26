import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evidenceEntries } from '../src/lib/pdf-evidence.ts';
import { promoDisplay } from '../src/lib/premium-display.ts';
import { deriveCompactPremium } from '../src/lib/product-card-data.ts';
import { extractItemPrice, flattenProductsForPriceSort } from '../src/lib/price-sorting.ts';
import { quotePathway } from '../src/lib/quote-pathway.ts';
import { annualRangeFromText } from '../src/lib/premium-spectrum.ts';
import { comparableTiers, scopePlanText } from '../src/lib/plan-scope.ts';

const data = JSON.parse(readFileSync('public/data/insurance-data.json', 'utf8'));
const byId = id => data.products.find(p => p.id === id);

test('AIA On Your Side: distinct illustrations, variants, eligibility and limits resolve to their own documents', () => {
  const p = byId('critical-illness-aia');
  const tiers = comparableTiers(p);
  assert.equal(tiers.length, 2);
  const scope = (i, value, field) => scopePlanText(value, tiers[i], tiers, field)?.text ?? '';
  const prices = tiers.map((_, i) => scope(i, p.premium_range, 'premium'));
  assert.match(prices[0], /2,883.*20,367.*23,250/);
  assert.match(prices[0], /4,650.*不可相加/);
  assert.doesNotMatch(prices[0], /1,778/);
  assert.match(prices[1], /28週.*150,000.*1,778/);
  assert.doesNotMatch(prices[1], /4,650|20,367/);
  assert.equal(4650 * 18 - (2883 * 18 + 20367), 11439);
  assert.equal(annualRangeFromText(p.premium_range), null);
  assert.equal(deriveCompactPremium(p).text, p.premium_range);
  const terms = tiers.map((_, i) => p.key_terms.map(t => scope(i, t, 'term')).join(' '));
  assert.match(terms[0], /10年.*65歲.*18年.*62歲.*25年.*55歲/);
  assert.match(terms[1], /18至45歲.*22週/);
  for (const text of terms) {
    assert.match(text, /免找數.*不適用/);
    assert.doesNotMatch(text, /365日/);
  }
  const entries = evidenceEntries(p).filter(e => e.kind !== 'source');
  const rows = entries.filter(e => e.kind === 'coverage');
  assert.equal(rows.length, p.coverage.length);
  assert.equal(new Set(rows.map(e => e.quote)).size, rows.length);
  for (const e of entries) assert.ok(e.review, e.item);
  const newborn = rows.find(e => e.item.startsWith('初生子女'));
  assert.equal(scope(0, newborn.limit, 'coverage'), '');
  assert.match(scope(1, newborn.limit, 'coverage'), /90日.*20%/);
  assert.match(rows.find(e => e.item.startsWith('10X')).limit, /生存超過15日.*各最多2次.*合共最多3次/);
});

test('foreign face amounts, lump sums and premiums do not become HKD annual minima', () => {
  const range = '原有保額 US$150,000、25年繳付期、年繳保費 US$1,778';
  const example = { category: 'critical-illness', premium_available: true, premium_range: range };
  assert.equal(deriveCompactPremium(example).text, range);
  assert.equal(annualRangeFromText(range), null);
  assert.equal(annualRangeFromText('年繳 US$4,650；額外一次繳付 US$20,367'), null);
  assert.deepEqual(annualRangeFromText('年繳 US$4,650；另一版本年繳 HK$1,500'),
    { min: 1500, max: 1500, monthly: false });
});

test('EasyGuard uses the correct rate column and does not turn a sample into a starting price', () => {
  const p = byId('life-aia');
  const prices = flattenProductsForPriceSort([p]);
  assert.equal(prices.length, 1);
  assert.equal(prices[0].numericPrice, 0.92 * 1000000 / 1000);
  assert.match(prices[0].priceBasis, /30歲非吸煙男性、保額100萬港元/);
  assert.equal(extractItemPrice({ ...p, premium_range: '保額 HK$1,000,000' }).numericPrice, null);
  const compact = deriveCompactPremium(p);
  assert.doesNotMatch(compact.text, /起|最低/);
  assert.match(compact.text, /首年年繳 HK\$920/);
  assert.doesNotMatch(quotePathway(p).buyLabel, /即時/);
  const entries = evidenceEntries(p).filter(e => e.kind !== 'source');
  for (const e of entries) assert.ok(e.review, e.item);
  for (const rate of ['30 0.92 1.30 0.91 1.20', '50 3.10 5.90 2.36 4.45']) {
    assert.ok(entries.some(e => e.page === 4 && e.quote === rate));
  }
  assert.ok(!p.coverage.some(c => c.item === '末期疾病保障'));
  assert.match(p.coverage.find(c => c.item === '保障期').limit, /85歲生日後首個保單週年日/);
});

test('EasyGuard Q4 credits are conditional, not a discount from its standard premium', () => {
  const p = byId('life-aia');
  const offer = promoDisplay(p, new Date('2026-12-31T15:59:59Z'));
  assert.equal(offer.present, true);
  assert.match(offer.note, /2027年2月28日/);
  assert.match(offer.note, /不可提現/);
  assert.equal(promoDisplay(p, new Date('2026-12-31T16:00:00Z')).present, false);
  assert.ok(evidenceEntries(p).some(e => e.kind === 'citation' && p.citations[e.index].claim_field === 'promo'
    && e.review?.source === offer.sourceUrl.split('#')[0] && e.quote.includes('守康易')));
});
