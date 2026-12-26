import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { comparableTiers, scopePlanText } from '../src/lib/plan-scope.ts';
import { pendingPremium, purchaseUrl } from '../src/lib/product-availability.ts';

const p = JSON.parse(readFileSync('public/data/insurance-data.json')).products.find(p => p.id === 'topup-prudential-mediextra');
const rooms = comparableTiers(p);
const row = item => rooms.map(level => scopePlanText(p.coverage.find(c => c.item === item).limit, level, rooms).text);
test('MediExtra: basic and optional annual ceilings have different scopes', () => {
  assert.deepEqual(rooms.map(r => r.name), ['大房病床','半私家病房','私家病房']);
  assert.deepEqual(row('基本住院附加醫療每年最高保障額').map(s => s.match(/HK\$[\d,]+/)[0]), ['HK$180,000','HK$380,000','HK$660,000']);
  const optional = row('自選65歲起年度總保障額');
  assert.deepEqual(optional.map(s => s.match(/HK\$[\d,]+/)[0]), ['HK$150,000','HK$315,000','HK$700,000']);
  assert.ok(optional.every(s => s.includes('僅自選') && s.includes('已滿65歲')));
  assert.ok(row('基本每傷病墊底費').every(s => s.includes('基本墊底費不適用')));
  assert.ok(p.key_terms.some(s => s.includes('出院') && s.includes('支付費用') && s.includes('90日')));
  assert.ok(p.key_terms.some(s => s.includes('僱主提供團保') && s.includes('個人醫保')));
});
test('MediExtra: keep the historic age, deductible and billing period paired, never offer the old fee as a live quote', () => {
  assert.ok(pendingPremium(p));
  assert.equal(purchaseUrl(p), undefined);
  const notes = rooms.map(level => scopePlanText(p.premium_notes, level, rooms, 'premium-note').text);
  assert.ok(notes.every(s => (s.match(/非現價/g) || []).length === 4));
  assert.match(notes[0], /30至34歲 基本.*HK\$838\/HK\$77；.*60歲 基本.*HK\$1,882\/HK\$173/);
  assert.match(notes[1], /HK\$75,000 → HK\$1,462\/HK\$134/);
  assert.match(notes[2], /HK\$50,000 → HK\$9,379\/HK\$860/);
  assert.match(notes[2], /60歲 自選.*HK\$17,833\/HK\$1,635/);
});
