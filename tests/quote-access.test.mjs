import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { quoteAccessLabel } from '../src/lib/quote-access.ts';
import { quoteDestination } from '../src/lib/quote-destination.ts';
import { quotePathway } from '../src/lib/quote-pathway.ts';

// Evidence and dates: ../reports/2026-12-19-audit/legacy67-release/actions-a.md.
// Add only an exact reviewed product/destination and its evidence; never infer
// an access state for a different URL, and never equate a failure with停售.
const rows = [
  ['life-blue', 'https://www.blue.com.hk/en/wecare-term-life-protection-plan-3', '官方產品頁（曾受存取限制）'],
  ['critical-illness-blue', 'https://www.blue.com.hk/en/wecare-109-refundable-critical-illness-insurance-plan', '官方產品頁（曾受存取限制）'],
  ['accident-blue', 'https://www.blue.com.hk/online/publish/hk/product/f2376f77e8814838a607aad403d8b465.html', '官方產品頁（曾受存取限制）'],
  ['domestic-helper-cntaiping', 'https://www.hk.cntaiping.com/product/110856.html', '官方產品頁（曾受存取限制）'],
  ['motor-china-taiping', 'https://www.hk.cntaiping.com/product/110763.html', '官方產品頁（曾受存取限制）'],
  ['medical-china-taiping', 'https://www.hk.cntaiping.com/', '保險公司首頁（非產品報價頁）'],
  ['travel-allianz', 'https://www.personal.allianz.com.hk/tc/travel-insurance-quote', '官方報價入口（試算曾未成功）'],
];
const catalogue = JSON.parse(readFileSync(new URL('../public/data/insurance-data.json', import.meta.url), 'utf8'));

test('the exact seven reviewed product/URL pairs carry the same factual label on both pathway surfaces', () => {
  for (const [id, url, label] of rows) {
    const p = catalogue.products.find(item => item.id === id);
    assert.ok(p, id); assert.equal(p.official_buy_url, url, id);
    assert.equal(quoteAccessLabel(id, url), label);
    const shown = p.record_status === 'archived' ? {...p, record_status: 'active'} : p;
    if (p.record_status === 'archived') {
      assert.equal(quotePathway(p).buyUrl, undefined);
      assert.equal(quoteDestination(p).url, undefined);
    }
    assert.equal(quotePathway(shown).buyUrl, url);
    assert.equal(quotePathway(shown).buyLabel, label);
    assert.deepEqual(quoteDestination(shown), {url, label});
    assert.doesNotMatch(label, /停售|即時|保證/);
  }
});

test('changed URL, query, fragment or product never inherit another specific caveat', () => {
  for (const [id, url] of rows) {
    for (const changed of [url + '?new=1', url + '#changed', 'https://example.test/product']) {
      assert.equal(quoteAccessLabel(id, changed), undefined);
      const p = {...catalogue.products.find(item => item.id === id), record_status: 'active', official_buy_url: changed, premium_sample: undefined, premium_trials: undefined};
      assert.doesNotMatch(quotePathway(p).buyLabel, /曾受存取限制|非產品報價頁|試算曾未成功/);
      assert.equal(quoteDestination(p).label, '前往相關渠道頁面');
    }
    assert.equal(quoteAccessLabel('another-product', url), undefined);
    const other = rows.find(row => row[0] !== id);
    assert.equal(quoteAccessLabel(other[0], url), undefined);
  }
});

test('archived, service-only, unconfirmed identity and unsafe URL cannot create a sales destination', () => {
  for (const [id] of rows) {
    const p = catalogue.products.find(item => item.id === id);
    for (const patch of [{record_status:'archived'}, {service_only:true}, {identity_unconfirmed:true}, {official_buy_url:'http://example.test'}]) {
      const q = {...p, ...patch, promo:undefined};
      assert.equal(quotePathway(q).buyUrl, undefined);
      assert.equal(quoteDestination(q).url, undefined);
    }
  }
});
