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
