import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { comparableTiers, scopePlanText } from '../src/lib/plan-scope.ts';

const p = JSON.parse(readFileSync('public/data/insurance-data.json')).products.find(p => p.id === 'accident-prudential');
const tiers = comparableTiers(p);
const scoped = name => tiers.map(t => scopePlanText(p.coverage.find(c => c.item === name).limit, t, tiers).text);
test('PRUCare riders: medical and temporary benefits stay attached to eligible plans', () => {
  assert.deepEqual(tiers.map(t => t.name), ['意外首護保','意外加護保','意外全護保']);
  assert.ok(scoped('保障年期').every(s => /不能獨立投保.*80歲.*較早/.test(s)));
  const medical = scoped('意外醫療費用保障');
  assert.equal(medical[0], '不適用');
  assert.match(medical[1], /5%.*80,000.*16,000.*合併/);
  assert.match(medical[2], /5%.*80,000.*合併/);
  assert.ok(!medical[2].includes('16,000'));
  for (const type of ['局部','完全']) {
    const amounts = scoped(type + '暫時性傷殘保障');
    assert.deepEqual(amounts.slice(0,2), ['不適用','不適用']);
    assert.ok(amounts[2].includes(type === '局部' ? '1,250' : '5,000'));
  }
  assert.equal(p.quote_method, 'adviser');
  assert.equal(p.premium_available, false);
});
test('PRUCare: injury amounts are graduated, disability has age and duration gates', () => {
  assert.match(scoped('意外斷肢：肢體、手及足')[0], /四指40%.*一節15%/);
  assert.match(scoped('完全永久傷殘保障')[0], /已滿18歲.*90日.*12個月.*13個月.*18個月.*30個月.*82%/);
  assert.ok(p.key_terms.some(s => s.includes('提前30日') && s.includes('保誠亦保留')));
  assert.ok(p.key_terms.some(s => s.includes('90天內遞交') && s.includes('不等於保誠已收')));
  assert.ok(!p.coverage.some(c => /脫臼專項津貼|住院每日現金津貼/.test(c.item)));
  assert.ok(p.exclusions.some(s => s.includes('不適用於恩恤身故保障')));
});
