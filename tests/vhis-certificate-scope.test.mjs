import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { comparableTiers, scopePlanText } from '../src/lib/plan-scope.ts';

const { products } = JSON.parse(readFileSync(new URL('../public/data/insurance-data.json', import.meta.url)));
const compact = s => s.normalize('NFKC').replace(/[\s。、.,;:/·()–\-~]/gu, '');

test('VHIS: selecting a named certificate preserves its full benefit, terms and exclusions', () => {
  let checked = 0;
  const missing = [];
  for (const product of products.filter(p => p.category === 'medical')) {
    const tiers = comparableTiers(product);
    for (const [key, kind] of [['coverage', 'coverage'], ['key_terms', 'term'], ['exclusions', 'term']]) {
      for (const [i, row] of product[key].entries()) {
        const text = typeof row === 'string' ? row : row.limit;
        const match = text.match(/^[^：]*?([SF]\d{5})：(.+)$/u);
        if (!match) continue;
        const tier = tiers.find(t => t.code === match[1]);
        assert.ok(tier, product.id + ' ' + match[1]);
        const selected = scopePlanText(text, tier, tiers, kind)?.text || '';
        if (!compact(selected).includes(compact(match[2]))) {
          missing.push([product.id, match[1], key, i, match[2].slice(-34), selected.slice(-34)]);
        }
        checked++;
      }
    }
  }
  assert.deepEqual(missing, []);
  assert.ok(checked > 14000, 'expected certificate-specific clauses: ' + checked);
});
