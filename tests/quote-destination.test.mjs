import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quoteDestination } from '../src/lib/quote-destination.ts';
const url='https://insurer.example/plan';
const sample={method:'official-calculator',checked:'2026-12-20',source:url,scenario:'30歲',conditions:'指定計劃',currency:'HKD',rows:[{plan:'甲',age30:100}]};
const product=(extra={})=>({id:'x',record_status:'active',official_buy_url:url,source_urls:[url],...extra});
test('exact dated calculator trial identifies past evidence without promising a present quote',()=>{
  assert.deepEqual(quoteDestination(product({premium_sample:sample})),{url,label:'前往渠道頁面（2026-12-20 曾有網上試算）'});
});
test('different link, table, adviser and unverified records remain neutral',()=>{
  assert.equal(quoteDestination(product({premium_sample:sample,official_buy_url:url+'-other'})).label,'前往相關渠道頁面');
  assert.equal(quoteDestination(product({premium_sample:{...sample,method:'published-table'}})).label,'前往相關渠道頁面');
  assert.equal(quoteDestination(product({premium_sample:sample,quote_method:'adviser'})).label,'前往相關渠道頁面');
  assert.equal(quoteDestination(product({premium_sample:sample,record_status:'unverified'})).label,'前往相關渠道頁面');
});
test('no viable or archived destination does not imply that a premium is unavailable',()=>{
  assert.deepEqual(quoteDestination(product({official_buy_url:'http://example.com'})),{label:'未有可用渠道連結'});
  assert.deepEqual(quoteDestination(product({record_status:'archived'})),{label:'未有可用渠道連結'});
});
