import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { filterExactCertificate } from '../src/components/vhis/vhis-listing-sort.ts';

const registry = JSON.parse(readFileSync('public/data/vhis-plans.json', 'utf8'));

test('every exact flexible certificate selects only its own level', () => {
  for (const plan of registry.flexi_products) {
    for (const level of plan.levels) {
      assert.deepEqual(filterExactCertificate(plan.levels, ` ${level.cert_no.toLowerCase()} `).map(item => item.cert_no), [level.cert_no]);
    }
    assert.equal(filterExactCertificate(plan.levels, plan.cert_base), plan.levels);
    assert.equal(filterExactCertificate(plan.levels, plan.name_zh), plan.levels);
  }
});

test('a full code from another plan cannot select an adjacent level', () => {
  const plan = registry.flexi_products.find(item => item.cert_base === 'F00057');
  assert.deepEqual(filterExactCertificate(plan.levels, 'F00057-99-999-99'), []);
  assert.equal(filterExactCertificate(plan.levels, 'F00057-04').length, plan.levels.length);
});
