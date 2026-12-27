import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evidenceEntries } from '../src/lib/pdf-evidence.ts';
import { promoDisplay } from '../src/lib/premium-display.ts';
import { premiumLines, illustrationParts } from '../src/lib/premium-lines.ts';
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
  assert.match(prices[0], /已繳定期保費US\$2,883.*已繳一次性額外保費US\$20,367/);
  assert.doesNotMatch(p.premium_range + p.premium_notes, /23,?250|首期定期|4,650作比較/);
  assert.match(prices[0], /未列個人首期報價/);
  assert.match(prices[0], /4,650.*不可相加/);
  assert.doesNotMatch(prices[0], /1,778/);
  assert.match(prices[1], /28週.*150,000.*1,778/);
  assert.doesNotMatch(prices[1], /4,650|20,367/);
  // The graph labels three amounts, not a first instalment due from this customer.
  const notes = tiers.map((_, i) => scope(i, p.premium_notes, 'premium-note'));
  assert.match(notes[0], /無索償.*無提取.*無貸款.*無減保額.*按期繳清.*11,439.*並非保證.*不能撤銷/);
  assert.match(notes[1], /首年須年繳.*轉為子女後.*不按已屆年齡調整/);
  assert.doesNotMatch(notes[1], /Bob|11,439/);
  assert.equal(extractItemPrice(p).numericPrice, null);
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
  assert.match(scope(1, newborn.limit, 'coverage'), /首90日.*包括適用的升級保障.*20%.*5,000.*2,500.*90日後.*100%.*處理子女索償前/);
  assert.doesNotMatch(JSON.stringify(p.coverage), /限出生轉保後|須按註11擇一/);
  assert.match(rows.find(e => e.item === '深切治療保障').limit, /級別一較高.*只付級別一.*須手術的腦動脈瘤則只付級別二/);
  assert.match(rows.find(e => e.item === '持續癌症現金選項').limit, /不含激素治療.*500%.*600%/);
  assert.match(rows.find(e => e.item === '退保發還總額').limit, /非保證.*扣除欠款.*大幅少於/);
  assert.match(rows.find(e => e.item === '額外保費保障').limit, /100%、80%、60%、40%、20%.*並非保證/);
  assert.ok(p.exclusions.some(e => /嚴重疾病、10X.*T1N0M0.*RAI III.*原位癌/.test(e)));
  assert.match(rows.find(e => e.item.startsWith('10X')).limit, /生存超過15日.*各最多2次.*合共最多3次/);
});

test('premium rows preserve all characters and only signed illustration amounts link to matching PDF labels', () => {
  for (const p of data.products) {
    for (const text of [p.premium_range, p.premium_notes].filter(Boolean)) {
      assert.equal(premiumLines(p, text).flatMap(line => illustrationParts(p, line)).map(part => part.text).join(''), text, p.id);
    }
  }
  const p = byId('critical-illness-aia');
  const tiers = comparableTiers(p);
  const links = (product, line) => illustrationParts(product, line).filter(x => x.href).map(x =>
    [x.text, Number(new URL(x.href, 'https://site.invalid').searchParams.get('entry'))]);
  for (const [text, field, expected] of [
    [p.premium_range, 'premium', [[['US$2,883', 28], ['US$20,367', 29], ['US$4,650', 27]], [['US$1,778', 32]]]],
    [p.premium_notes, 'premium-note', [[['US$11,439', 30]], []]],
  ]) {
    const rows = premiumLines(p, text);
    assert.equal(rows.length, 2);
    for (const [i, tier] of tiers.entries()) {
      assert.deepEqual(links(p, rows[i]), expected[i]);
      assert.deepEqual(links(p, scopePlanText(text, tier, tiers, field).text), expected[i]);
      assert.deepEqual(links({ ...p, source_document_version: 'different version' }, rows[i]), []);
    }
  }
  const first = premiumLines(p, p.premium_range)[0];
  assert.deepEqual(links(p, first.replace('Bob', 'May')), []);
  assert.deepEqual(links(p, first.replace('2,883', '2,883.90')), [['US$20,367', 29], ['US$4,650', 27]]);
  assert.deepEqual(links(p, first.replace('2,883', '20,367').replace('20,367，另列', '2,883，另列')), [['US$4,650', 27]]);
});

test('AIA On Your Side: Q4 band thresholds, optional top-up, payment timing and expiry have distinct evidence', () => {
  const p = byId('critical-illness-aia');
  const offer = promoDisplay(p, new Date('2026-12-31T15:59:59Z'));
  assert.match(offer.note, /10年.*8,000及16,000.*18年.*5,000及10,000.*25年.*4,000及8,000/);
  assert.match(offer.note, /4、4\.5、5.*最多10個月.*9、9\.5、10.*最多22個月.*額外保費本身不計入/);
  assert.match(offer.note, /一次性額外保費本身不計入.*包括核保加費.*不計其他基本計劃、附加契約及保費徵費/);
  assert.match(offer.note, /2個月.*最多3個月.*6個月.*最多7個月.*第三年.*不可提現/);
  assert.equal(promoDisplay(p, new Date('2026-12-31T16:00:00Z')).present, false);
  const proofs = evidenceEntries(p).filter(e => e.kind === 'citation' && p.citations[e.index].claim_field === 'promo');
  assert.ok(proofs.every(e => e.review?.source === offer.sourceUrl.split('#')[0]));
  assert.deepEqual([...new Set(proofs.map(e => e.page))].sort((a,b) => a-b), [3, 9, 13]);
  for (const [term, lo, hi] of [[10,'8,000','16,000'], [18,'5,000','10,000'], [25,'4,000','8,000']]) {
    const entry = proofs.find(e => e.page === 3 && e.item.includes(term + '年期'));
    assert.ok(entry.quote.includes(lo) && entry.quote.includes(hi));
  }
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
