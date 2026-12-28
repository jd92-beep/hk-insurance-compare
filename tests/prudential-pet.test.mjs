import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { comparableTiers, scopePlanText } from '../src/lib/plan-scope.ts';
import { extractItemPrice } from '../src/lib/price-sorting.ts';

const p = JSON.parse(readFileSync('public/data/insurance-data.json')).products.find(p => p.id === 'pet-prudential');
const tiers = comparableTiers(p);
const scoped = name => tiers.map(t => scopePlanText(p.coverage.find(c => c.item === name).limit, t, tiers).text);
test('PRUChoice Furkid Care 2024: retain co-payment, excess, and the English daily boarding rate', () => {
  assert.deepEqual(tiers.map(t => t.name), ['計劃A', '計劃B']);
  for (const [i, amount] of ['35,000', '90,000'].entries()) {
    const medical = scoped('醫療費用年度總限額')[i];
    assert.ok(medical.includes(amount) && medical.includes('8歲或以下醫療自付30%'));
    assert.match(scoped('第三者法律責任')[i], /每宗索償自負HK\$3,000/);
    assert.match(scoped('住院費用')[i], /連續住院不少於12小時/);
    assert.match(scoped('緊急寵物託管')[i], i ? /每日HK\$500.*最多6天/ : /每日HK\$250.*最多6天/);
  }
  assert.ok(p.citations.some(c => c.page === 5 && c.quote.includes('250/day') && c.quote.includes('500/day')));
});
test('Furkid Care: no blanket lifetime renewal or HK$400 new business quote', () => {
  assert.equal(extractItemPrice(p).numericPrice, null);
  assert.ok(p.key_terms.some(t => t.includes('續保受核保條款約束') && t.includes('並非保證終身續保')));
  assert.ok(p.key_terms.some(t => t.includes('無晶片貓') && t.includes('證明')));
  assert.ok(p.exclusions.some(t => t.includes('合理應知徵狀')));
  assert.ok(p.key_terms.some(t => t.includes('事故後31天內')));
  assert.ok(p.key_terms.some(t => /30日.*180日.*7日.*至少一年/.test(t)));
});

test('Furkid: applicant ownership and an expired redemption must not imply unlimited renewal for everyone', () => {
  assert.ok(p.key_terms.some(s => /申請人.*主人.*同住/.test(s)));
  assert.ok(p.key_terms.some(s => /非現售優惠.*2025年7月1日.*2026年9月30日.*換領信/.test(s)));
  const term = p.key_terms.findIndex(s => /只限已成功換領.*未滿8歲.*35%.*不是整體保費增幅/.test(s));
  const links = p.citations.filter(c => c.claim_field === 'key_terms[' + term + ']');
  assert.ok(links.some(c => c.page === 8 && c.quote.replaceAll(/\s/g,'').includes('underage8')));
  assert.ok(links.some(c => c.page === 8 && c.quote.includes('附加保費')));
  assert.equal(extractItemPrice(p).numericPrice, null);
  assert.ok(!p.promo);
});
