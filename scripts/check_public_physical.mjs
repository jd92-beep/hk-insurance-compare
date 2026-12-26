import assert from 'node:assert/strict';

// Shape validation only. Real PDF.js page coordinates remain a private gate.
export function validatePublicPhysicalRows(rows) {
  assert.ok(Array.isArray(rows) && rows.length > 0, 'physical rows must be a non-empty array');
  for (const row of rows) {
    assert.ok(row && typeof row === 'object' && !Array.isArray(row));
    assert.deepEqual(Object.keys(row).sort(), ['columns', 'row', 'values']);
    assert.ok(typeof row.row === 'string' && row.row.trim());
    for (const name of ['columns', 'values']) {
      assert.ok(Array.isArray(row[name]) && row[name].length === 2);
      assert.ok(row[name].every(v => typeof v === 'string' && v.trim()));
    }
  }
}
