#!/usr/bin/env node
// Explicit public-only wrapper; the private checker continues to require PDF bytes.
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {checkRepository} from './check_vhis_baseline.mjs';
try {
  const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
  const result = checkRepository(root, {metadataOnly: true});
  console.log('VHIS metadata baseline only (PDF bytes NOT checked)', JSON.stringify(result));
} catch (error) {
  console.error('VHIS public metadata baseline FAILED:', error.message);
  process.exitCode = 1;
}
