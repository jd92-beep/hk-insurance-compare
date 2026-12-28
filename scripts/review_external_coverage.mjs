// Input: manually checked { productId: { coverageIndex: [citationIndex, ...] } }.
// For a new HTML primary use { citations: [...], contentType: 'text/html' };
// the reviewer must have checked the response MIME and all passages manually.
// For separately reviewed same-origin pages, additionally pass relatedHtmlPages:
// the exact ordered URLs [primary, ...citations] (including repeats), all text/html.
// Do not infer relationships from URLs, page numbers or product names.
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { evidenceEntries } from '../src/lib/pdf-evidence.ts';
import { externalCoverageGroup } from '../src/lib/external-coverage.ts';

const path = new URL('../src/lib/generated/external-coverage-links.json', import.meta.url);
const products = JSON.parse(readFileSync(new URL('../public/data/insurance-data.json', import.meta.url))).products;
const [mode, file] = process.argv.slice(2);
assert.ok(['--record', '--dry-run'].includes(mode) && file, 'Use --record or --dry-run <reviewed-index-file.json> after checking each association');
const input = JSON.parse(readFileSync(file));
const output = JSON.parse(readFileSync(path));
let total = 0;
for (const [id, rows] of Object.entries(input)) {
  const p = products.find(product => product.id === id);
  assert.ok(p?.source_document_version?.trim() && Array.isArray(p.plan_tiers), id);
  const entries = evidenceEntries(p);
  const groups = {};
  for (const [index, targets] of Object.entries(rows)) {
    assert.match(index, /^(0|[1-9]\d*)$/, 'Invalid coverage index');
    const primary = entries.find(e => e.kind === 'coverage' && String(e.index) === index);
    const field = 'coverage[' + index + ']';
    const related = targets?.relatedHtmlPages;
    const group = primary && externalCoverageGroup(p, primary, entries, related !== undefined);
    assert.ok(group, id + ' ' + field + ': missing or invalid primary/reference');
    const isHtml = group.stamps[0].startsWith('html:');
    assert.ok(!isHtml || (targets && !Array.isArray(targets) && targets.contentType === 'text/html'),
      'HTML primary requires a manually checked text/html contentType attestation');
    if (isHtml && p.record_status === 'archived') {
      assert.ok(targets.archiveOnly === true, 'An archived index is not proof of current sale or wording');
    }
    if (related !== undefined) {
      assert.deepEqual(related, [primary.url, ...group.references.map(e => e.url)],
        'Confirm the ordered set of manually reviewed HTML pages');
    }
    const indices = isHtml ? targets.citations : targets;
    assert.ok(Array.isArray(indices), 'Expected an ordered list of citation indices');
    assert.deepEqual(group.references.map(e => e.index), indices, 'Check the complete set for ' + id + ':' + field);
    groups[index] = group.stamps;
    total += group.references.length;
  }
  if (Object.keys(groups).length) output[id] = { version: p.source_document_version, tiers: p.plan_tiers, groups };
  else delete output[id];
}
if (mode === '--record') writeFileSync(path, JSON.stringify(Object.fromEntries(Object.entries(output).sort(([a], [b]) => a.localeCompare(b))), null, 2) + '\n');
console.log(`${mode === '--dry-run' ? 'Would bind' : 'Bound'} ${total} external references. These are not local PDF highlights.`);
