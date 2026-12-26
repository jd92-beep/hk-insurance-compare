import assert from 'node:assert/strict';
import { lstatSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Only discard structural whitespace. Parsing and re-stringifying the file would also
// change number literals, escape sequences and the order of numeric property names.
export function compactCatalogue(text) {
  const data = JSON.parse(text);
  const compact = text.replace(/"(?:[^"\\]|\\.)*"|[\t\n\r ]+/g, token => token[0] === '"' ? token : '');
  assert.deepEqual(JSON.parse(compact), data);
  return compact;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = new URL('../', import.meta.url);
  const source = new URL('public/data/insurance-data.json', root);
  const copy = new URL('dist/data/insurance-data.json', root);
  const temporary = new URL('dist/data/insurance-data.json.tmp', root);
  assert.ok(lstatSync(copy).isFile());
  const original = readFileSync(source, 'utf8');
  assert.ok(readFileSync(copy, 'utf8') === original, 'Build output does not match the catalogue used for this build.');
  const compact = compactCatalogue(original);
  writeFileSync(temporary, compact, { flag: 'wx' });
  renameSync(temporary, copy);
  console.log('Catalogue (build copy only):', Buffer.byteLength(original), '->', Buffer.byteLength(compact), 'bytes');
}
