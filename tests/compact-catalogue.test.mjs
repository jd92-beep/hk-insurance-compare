import assert from 'node:assert/strict';
import test from 'node:test';
import { compactCatalogue } from '../scripts/compact_catalogue.mjs';

test('build compaction preserves evidence strings, escapes, literal precision and key order', () => {
  const source = '  { "10" : "  層 級　A\\n \\\" " ,\n"2": ["a\\\\", " ", 12.00, 9007199254740993, 1e-7] }\n';
  const expected = '{"10":"  層 級　A\\n \\\" ","2":["a\\\\"," ",12.00,9007199254740993,1e-7]}';
  assert.equal(compactCatalogue(source), expected);
  assert.equal(compactCatalogue(expected), expected);
  assert.throws(() => compactCatalogue('[4 5]'), SyntaxError);
});
