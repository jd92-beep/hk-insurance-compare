import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recordStateLabel } from '../src/lib/record-state-label.ts';

const active = { id: 'synthetic', product_name_zh: '測試', record_status: 'active' };
test('active records do not add or change visible styling', () => assert.equal(recordStateLabel(active), null));
test('missing status is unverified, never a sale or withdrawal claim', () => assert.equal(recordStateLabel({ ...active, record_status: undefined }), '內容最新性：未核實'));
test('identity takes precedence even over service and discontinued', () => assert.equal(recordStateLabel({ ...active, identity_unconfirmed: true, service_only: true, record_status: 'discontinued' }), '產品身份待核（不代表停售）'));
test('legacy placeholder is identity pending', () => assert.match(recordStateLabel({ ...active, product_name_zh: '原產品名稱待核' }), /身份待核/));
test('only the explicit service flag creates service-only disclosure', () => {
  assert.equal(recordStateLabel({ ...active, service_only: true }), '僅核到保單服務；新投保待核');
  assert.equal(recordStateLabel({ ...active, review_notes: ['只證明理賠及保單服務'] }), null);
});
test('archival is not asserted as discontinued', () => assert.equal(recordStateLabel({ ...active, record_status: 'archived' }), '站內狀態：歸檔參考'));
test('other discontinued records remain qualified', () => assert.equal(recordStateLabel({ ...active, record_status: 'discontinued' }), '站內狀態：可能已停售（待覆核）'));
test('known specific lifecycle reason is preserved', () => assert.equal(recordStateLabel({ ...active, id: 'travel-aig', record_status: 'discontinued' }), '已停售、不可續保，只供查閱舊保單'));

test('identity and explicit service-only cannot display a new-business premium', async () => {
  const { hideUnavailablePremium } = await import('../src/lib/record-state-label.ts');
  assert.equal(hideUnavailablePremium({ ...active, identity_unconfirmed: true, premium_available: true }), true);
  assert.equal(hideUnavailablePremium({ ...active, service_only: true, premium_available: true }), true);
  assert.equal(hideUnavailablePremium({ ...active, premium_available: true }), false);
  assert.equal(hideUnavailablePremium({ ...active, record_status: 'archived' }), false);
});
