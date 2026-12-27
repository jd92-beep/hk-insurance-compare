import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { comparableTiers, scopePlanText } from '../src/lib/plan-scope.ts';
import { evidenceEntries, resolveEvidence } from '../src/lib/pdf-evidence.ts';
import { deriveCardSellingPoints, deriveCompactPremium } from '../src/lib/product-card-data.ts';
import { withPlanDestination, purchaseUrl } from '../src/lib/product-availability.ts';

const data = JSON.parse(readFileSync('public/data/insurance-data.json', 'utf8'));
const aia = data.products.find(p => p.id === 'medical-aia');
const tiers = comparableTiers(aia);

test('independent non-VHIS policies keep distinct claims, application routes and age limits', () => {
  const p = data.products.find(p => p.id === 'critical-illness-boc-life');
  const choices = comparableTiers(p);
  assert.equal(choices.length, 2);
  for (const tier of choices) {
    const ci188 = tier.name.startsWith('危疾188');
    const url = purchaseUrl(withPlanDestination(p, tier.fullName));
    assert.match(url, ci188 ? /bochk\.com\/.*\/CI188\.html$/ : /boclife\.com\.hk\/.*\/bestcare-pro-/);
    const summary = p.coverage.map(c => scopePlanText(c.limit, tier, choices)?.text).join(' ');
    assert.equal(summary.includes('120小時'), ci188);
    assert.equal(summary.includes('複雜手術'), ci188);
    assert.equal(summary.includes('180日'), !ci188);
    assert.equal(summary.includes('M6.w'), ci188);
    const terms = p.key_terms.map(t => scopePlanText(t, tier, choices, 'term')?.text).join(' ');
    assert.equal(terms.includes('提前30日書面通知'), ci188);
    assert.equal(terms.includes('終止摯危疾多重附加利益保障'), !ci188);
    assert.ok(terms.includes('退保日起6個月'));
    const deadline = /當日起(\d+)日內提出索償/.exec(terms);
    assert.equal(deadline?.[1], ci188 ? '30' : '90');
    assert.ok(terms.includes('接獲通知後6個月'));
    assert.equal(summary.includes('未支付的持續支援餘額'), ci188);
    const price = scopePlanText(p.premium_notes, tier, choices, 'premium-note')?.text ?? '';
    assert.equal(price.includes('80,000'), ci188);
    assert.equal(price.includes('78,000'), !ci188);
    assert.equal(price.includes('50歲'), ci188);
    assert.match(price, /不保證不變/);
    assert.match(price, /保費徵費另收/);
  }
  assert.equal(purchaseUrl(withPlanDestination(p, 'unknown')), undefined);
});

test('AIA: selected certificate cannot inherit another tier’s coverage, price or source', () => {
  for (const t of tiers) {
    for (const [field, rows] of [
      ['coverage', aia.coverage.map(c => c.limit)],
      ['term', [...aia.key_terms, ...aia.exclusions]],
      ['premium', [aia.premium_range, aia.premium_notes]],
    ]) {
      for (const text of rows) {
        const scoped = scopePlanText(text, t, tiers, field);
        if (!scoped) continue;
        assert.ok(text.includes(t.code), t.code + ' mismatch: ' + text);
        for (const other of tiers.filter(v => v.code !== t.code)) {
          assert.equal(scoped.text.includes(other.code), false, t.code + ' contains ' + other.code);
        }
      }
    }
  }
  assert.equal(tiers.find(t => t.code === 'S00013').roomType, undefined);
  assert.ok(aia.key_terms.some(term => term.includes('不設醫院病房級別選擇限制')));
  assert.equal(purchaseUrl(withPlanDestination(aia, 'S00013')), 'https://www.aia.com.hk/zh-hk/products/health/vhis-standard');
  assert.equal(purchaseUrl(withPlanDestination(aia, 'F00022')), 'https://www.aia.com.hk/zh-hk/products/health/vhis-flexi');
  assert.equal(purchaseUrl(withPlanDestination(aia, 'F99999')), undefined);
});

test('AIA: a price example is not a minimum, and the card opens its own reviewed entry', () => {
  const price = deriveCompactPremium(aia);
  assert.match(price.text, /30歲/);
  assert.doesNotMatch(price.text, /起$/);
  for (const point of deriveCardSellingPoints(aia)) {
    assert.ok(point.evidenceLink);
    const r = resolveEvidence(aia, new URL(point.evidenceLink, 'https://example.invalid').searchParams);
    assert.equal(r.status, 'matched');
    assert.equal(r.entry.url, point.source);
    assert.ok(r.entry.review);
  }
});

test('AIA: the documentary conflict is bound to the USD worldwide excluding US certificate', () => {
  const row = evidenceEntries(aia).find(e => e.kind === 'citation' && e.item.includes('F00074-15-000-01'));
  assert.equal(row.page, 44);
  assert.match(row.review.source, /F00074-15-000-01-PlanDoc-c\.pdf/);
  assert.match(row.quote, /美元\s*3,125/);
  assert.ok(aia.review_notes.some(note => note.includes('3,125') && note.includes('3,150')));
});
