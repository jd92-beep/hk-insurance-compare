// Record a human-reviewed set, never infer that similarly worded passages belong together.
// node --experimental-strip-types scripts/review_clause_links.mjs [--record] <product-id> ...
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { evidenceEntries } from '../src/lib/pdf-evidence.ts';
import { clauseReferenceStamp } from '../src/components/product/citation/clause-source.ts';

const dataFile = new URL('../public/data/insurance-data.json', import.meta.url);
const register = new URL('../src/lib/generated/reviewed-clause-links.json', import.meta.url);
const { products } = JSON.parse(readFileSync(dataFile, 'utf8'));
const pins = JSON.parse(readFileSync(register, 'utf8'));
const args = process.argv.slice(2);
const record = args[0] === '--record';
if (record) args.shift();
assert.ok(args.length, 'Specify the reviewed product IDs');
const norm = str => str.normalize('NFKC').trim();
let total = 0;
for (const id of args) {
  const product = products.find(p => p.id === id);
  assert.ok(product, id);
  const citations = product.citations ?? [];
  const map = new Map(evidenceEntries(product).filter(e => e.kind === 'citation').map(e => [e.index, e]));
  const fields = {};
  const groups = new Map();
  for (const [index, { claim_field: field }] of citations.entries()) {
    if (!/^(key_terms|exclusions)\[\d+\]$/.test(field)) continue;
    const items = groups.get(field) ?? [];
    items.push(index);
    groups.set(field, items);
  }
  for (const [field, items] of groups) {
    const [, topic, pos] = /^(key_terms|exclusions)\[(\d+)\]$/.exec(field);
    const row = product[topic][Number(pos)];
    assert.ok(row, id + ' ' + field);
    const primary = items.find(i => norm(citations[i].claim_summary) === norm(row));
    if (items.length === 1 && primary !== undefined) continue;
    if (!record) {
      console.log(id, field, row, items.map(i => [i, citations[i].page, citations[i].claim_summary, citations[i].quote]));
      continue;
    }
    assert.ok(primary !== undefined, id + ' ' + field + ': no exact primary citation');
    const entries = [primary, ...items.filter(i => i !== primary)].map(i => map.get(i));
    fields[field] = entries.map(e => {
      const stamp = e && clauseReferenceStamp(e);
      assert.ok(stamp, id + ' ' + field + ': source not locatable or lacks local review ' + e?.index);
      return stamp;
    });
    total += entries.length;
  }
  if (Object.keys(fields).length) pins[id] = fields;
  else delete pins[id];
}
if (record) {
  const sorted = Object.fromEntries(Object.keys(pins).sort().map(id => [id, pins[id]]));
  writeFileSync(register, JSON.stringify(sorted, null, 2) + '\n');
  console.log('Checked ' + args.length + ' products; pinned ' + total + ' primary and related references.');
}
