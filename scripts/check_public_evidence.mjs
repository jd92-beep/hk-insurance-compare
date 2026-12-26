#!/usr/bin/env node
// Explicit public-only gate. The no-argument private gates remain unchanged.
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
const args = process.argv.slice(2);
if (args.length && !(args.length === 2 && args[0] === '--base' && args[1])) {
  console.error('Usage: node --experimental-strip-types scripts/check_public_evidence.mjs [--base GIT_COMMIT]');
  process.exit(2);
}
const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
const steps = [
  ['version', ['scripts/check_build_version.mjs', ...(args.length ? [args[1]] : [])]],
  ['catalogue identity and maintenance', ['scripts/validate_maintenance.mjs']],
  ['citation shape', ['scripts/validate_citation_shapes.mjs']],
  ['catalogue / ledger / manifest / version metadata', ['scripts/check_public_metadata.mjs']],
  ['VHIS baseline metadata', ['scripts/check_public_vhis.mjs']],
  ['excerpt and ledger metadata', ['scripts/check_pdf_excerpts.mjs', '--metadata-only']],
];
console.log('PUBLIC METADATA ONLY: no PDF bytes, page text or physical layouts will be verified.');
if (!args.length) console.log('No base supplied: version advancement against a base commit is NOT checked.');
for (const [label, command] of steps) {
  console.log(`\n[public] ${label}`);
  const result = spawnSync(process.execPath, ['--experimental-strip-types', ...command], {cwd:root,stdio:'inherit'});
  if (result.error || result.status !== 0) {
    console.error(`PUBLIC METADATA FAILED at ${label}; later checks not run.`);
    process.exit(result.status || 1);
  }
}
console.log('PUBLIC METADATA PASSED. Private original-PDF gates remain required and have NOT run.');
