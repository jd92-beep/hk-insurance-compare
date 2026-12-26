import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { premiumAnchor } from '../src/lib/vhis-premium-anchors.ts';
import { flattenProductsForPriceSort } from '../src/lib/price-sorting.ts';

const read = path => JSON.parse(readFileSync(path, 'utf8'));
const registry = read('public/data/vhis-plans.json');
const tariffs = read('public/data/vhis-premiums.json');
const catalogue = read('public/data/insurance-data.json');
const bases = ['F00014', 'F00025', 'F00053', 'F00054'];
const levels = registry.flexi_products.filter(p => bases.includes(p.cert_base)).flatMap(p => p.levels);
const proofs = Object.assign({}, ...bases.map(base => read(`src/lib/generated/vhis-anchors/${base}.json`)));
const number = value => Number(value.replace(/^(?:HK|US)\$/, '').replaceAll(',', ''));

test('verified renewal-only levels return their own annual 30 and 60 age rows', () => {
  assert.equal(levels.length, 19);
  for (const level of levels) {
    assert.equal(level.status, 'renewal-only', level.cert_no);
    const proof = proofs[level.cert_no];
    assert.equal(proof.renewalOnly, true, level.cert_no);
    assert.match(proof.scope, /只限續保/);
    for (const age of [30, 60]) {
      const anchor = premiumAnchor(proofs, level.cert_no, level.premium_doc_url, age);
      assert.ok(anchor?.renewalOnly && anchor.rates?.length, `${level.cert_no} age ${age}`);
      assert.equal(anchor.period, 'annual');
      assert.equal(anchor.page, 1);
      const values = anchor.rates.map(number);
      const official = tariffs.flexi[level.cert_no].annual[age];
      assert.deepEqual([Math.min(...values), Math.max(...values)],
        Array.isArray(official) ? official : [official, official], `${level.cert_no} age ${age}`);
    }
    assert.equal(premiumAnchor(proofs, level.cert_no, level.premium_doc_url + '?wrong', 30), null);
  }
});

test('closed Blue Cross tier stays out of new-business price sorting', () => {
  const p = catalogue.products.find(product => product.id === 'medical-blue-cross');
  const rows = flattenProductsForPriceSort([p]);
  const renewal = rows.find(row => row.numericPrice == null && /續保/.test(row.priceDisplay));
  assert.ok(renewal, 'renewal-only F00014 remains unsortable as a new application');
});
