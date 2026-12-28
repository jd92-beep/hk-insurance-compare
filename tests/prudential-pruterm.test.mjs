import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { comparableTiers, scopePlanText } from '../src/lib/plan-scope.ts';

const p = JSON.parse(readFileSync('public/data/insurance-data.json')).products.find(p => p.id === 'life-prudential');
const terms = comparableTiers(p);
const scoped = item => terms.map(t => scopePlanText(p.coverage.find(c => c.item === item).limit, t, terms).text);
test('PRUTerm HK: retain ANB issue ages, basic/rider differences and benefit offsets', () => {
  assert.deepEqual(terms.map(t => t.name), ['1年續保期','5年續保期','10年續保期','20年續保期']);
  scoped('投保年齡').forEach((s, i) => {
    assert.ok(s.includes(i < 2 ? '基本計劃19至75歲,附加保障1至75歲' : '基本計劃19至65歲,附加保障1至65歲'));
    assert.match(s, /下次生日年齡.*滿15日/);
  });
  assert.ok(scoped('末期疾病保障').every(s => s.includes('只限基本計劃') && s.includes('16,000,000')));
  assert.ok(scoped('身故賠償').every(s => s.includes('減已付及應付') && s.includes('扣減25%')));
  assert.ok(p.exclusions.some(s => s.includes('最後12個月') || s.includes('結束前12個月')));
  assert.ok(p.source_urls.every(s => !s.includes('/macau/')));
  assert.ok([...p.coverage, ...p.citations].every(c => !(c.document_name ?? c.document).includes('澳門')));
});
test('PRUTerm HK: no blanket rebate; HKD 4,100 is only the five-year illustration', () => {
  assert.deepEqual(terms.map(t => scopePlanText(p.premium_notes, t, terms, 'premium-note').text.includes('4,100')), [false,true,false,false]);
  assert.equal(p.premium_available, false);
  assert.equal(p.quote_method, 'adviser');
  assert.equal(p.promo, undefined);
});

test('PRUTerm HK: distinguish risk-class reviews from individual pricing and expose the discount example', () => {
  const i = p.key_terms.findIndex(s => s.includes('並非單獨檢討個別客戶'));
  assert.ok(p.citations.some(c => c.claim_field === 'key_terms[' + i + ']' && c.page === 9 && c.quote.includes('劃一調整')));
  const j = p.coverage.findIndex(c => c.item === '保費折扣');
  assert.ok(scoped('保費折扣').every(s => s.includes('不可按折前總保費直接乘')));
  assert.ok(p.citations.some(c => c.claim_field === 'coverage[' + j + ']' && c.page === 8 && c.claim_summary.startsWith('條款對照：') && c.quote.includes('1,000港元')));
});
