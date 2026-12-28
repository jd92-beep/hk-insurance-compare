import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { comparableTiers, scopePlanText } from '../src/lib/plan-scope.ts';

const p = JSON.parse(readFileSync('public/data/insurance-data.json')).products.find(p => p.id === 'high-end-prudential-apex');
const levels = comparableTiers(p);
const row = item => levels.map(level => scopePlanText(p.coverage.find(c => c.item === item).limit, level, levels).text);
test('PremierFlex: hospital and regional eligibility are different axes', () => {
  assert.equal(levels.length, 4);
  assert.match(row('計劃保障地區')[0], /港澳台僅限為受保癌症/);
  assert.match(row('受保醫院類別')[0], /內地只限公立醫院/);
  assert.ok(row('每保單年度自付額').every(txt => txt.includes('同時扣減')));
  assert.ok(row('每保單年度自付額').slice(1).every(txt => txt.includes('兩地同為零')));
  assert.deepEqual(row('每年最高保障限額').map(s => s.split(' ')[0]), ['HK$5,000,000', 'HK$8,000,000', 'HK$20,000,000', 'HK$30,000,000']);
  assert.deepEqual(row('兒童發展障礙治療').map(s => s.match(/每年(\d+)次/)[1]), ['12','12','18','24']);
  assert.ok(row('兒童發展障礙治療').every(s => s.includes('共同保險20%')));
  assert.ok(row('門診寶（自選）門診診治').every(s => s.includes('只限另購') && s.includes('30%共同保險')));
  assert.ok(p.key_terms.some(t => t.includes('自願') && t.includes('25%') && t.includes('50%')));
  const usa = p.key_terms.filter(t => t.includes('183日'));
  assert.equal(usa.length, 2);
  for (const t of usa) assert.deepEqual(levels.map(l => !!scopePlanText(t, l, levels, 'term')), [false,false,false,true]);
  assert.equal(p.premium_available, false);
  assert.equal(p.quote_method, 'adviser');
});

test('PremierFlex: the claim window is not the number of covered days', () => {
  for (const text of row('手術後每日家中看護')) {
    assert.match(text, /60日內.*註冊護士.*每保單年度最多30日.*書面建議/);
    assert.doesNotMatch(text, /120日/);
  }
  assert.ok(row('健康保障').every(s => s.includes('第3、5、7等保單年度') && s.includes('選1項1次')));
  const notes = p.citations.filter(c => c.quote.startsWith('11.我們有權') && c.page === 28);
  for (const i of [9, 10, 12, 22, 24, 26, 27]) assert.ok(notes.some(c => c.claim_field === 'coverage[' + i + ']'));
  assert.ok(row('出院或日間手術後跟進門診').every(t => t.includes('除註冊脊椎治療師外')));
  for (const i of [8, 14]) assert.match(p.exclusions[i], /首5年.*首次感染或出現.*6個月內.*意外須於30日內.*72小時內/);
  assert.match(p.exclusions[14], /門診寶生效日/);
});

test('PremierFlex: special maturity and annualised premium rebates do not create an unconditional price', () => {
  assert.match(p.key_terms[15], /50%.*延期年金.*20%.*2027年2月28日.*不作即減/);
  assert.match(p.key_terms[16], /特選客戶.*2026年1至4月.*2027年6月30日.*額外4%.*不可.*併用/);
  const proof = p.citations.filter(c => c.claim_field === 'key_terms[16]');
  assert.ok(proof.every(c => c.url.endsWith('prudential-maturity-program-2026-r3.pdf#page=' + c.page)));
  assert.deepEqual([...new Set(proof.map(c => c.page))], [1, 2, 3]);
  assert.equal(p.premium_sample == null, true);
});
