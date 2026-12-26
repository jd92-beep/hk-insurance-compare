import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, openSync, closeSync, truncateSync, symlinkSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { checkPagesFiles, PAGES_FILE_LIMIT, PAGES_FILE_WARNING } from '../scripts/check_pages_files.mjs';

const script = fileURLToPath(new URL('../scripts/check_pages_files.mjs', import.meta.url));
function sparse(path, size) { closeSync(openSync(path, 'w')); truncateSync(path, size); }

test('regular file size boundaries warn at 24 MiB and fail only above 25 MiB', t => {
  const dir = mkdtempSync(join(tmpdir(), 'pages-files-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, 'assets'));
  sparse(join(dir, 'assets', 'safe.bin'), PAGES_FILE_WARNING - 1);
  sparse(join(dir, 'assets', 'warning.bin'), PAGES_FILE_WARNING);
  sparse(join(dir, 'assets', 'under.bin'), PAGES_FILE_LIMIT - 1);
  sparse(join(dir, 'assets', 'exact.bin'), PAGES_FILE_LIMIT);
  sparse(join(dir, 'assets', 'over.bin'), PAGES_FILE_LIMIT + 1);
  symlinkSync('over.bin', join(dir, 'assets', 'alias.bin'));
  const result = checkPagesFiles(dir);
  assert.equal(result.count, 5);
  assert.deepEqual(result.warnings.map(x => x.path), ['assets/exact.bin', 'assets/under.bin', 'assets/warning.bin']);
  assert.deepEqual(result.oversized, [{ path: 'assets/over.bin', size: PAGES_FILE_LIMIT + 1 }]);
  const run = spawnSync(process.execPath, [script, relative(process.cwd(), dir)], { encoding: 'utf8' });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /ERROR "assets\/over\.bin": 26214401 bytes exceeds 25 MiB/);
  assert.doesNotMatch(run.stderr, /alias|safe\.bin/);
  assert.equal(run.stderr.includes(dir), false);
});

test('exact limit succeeds, default relative dist is supported, and missing output fails closed', t => {
  const dir = mkdtempSync(join(tmpdir(), 'pages-files-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, 'dist'));
  sparse(join(dir, 'dist', 'boundary.bin'), PAGES_FILE_LIMIT);
  writeFileSync(join(dir, 'dist', 'small.txt'), 'ok');
  let run = spawnSync(process.execPath, [script], { cwd: dir, encoding: 'utf8' });
  assert.equal(run.status, 0);
  assert.match(run.stderr, /WARNING "boundary\.bin": 26214400 bytes/);
  assert.match(run.stdout, /Checked 2 regular files: 1 near limit, 0 oversized/);
  run = spawnSync(process.execPath, [script, 'missing'], { cwd: dir, encoding: 'utf8' });
  assert.equal(run.status, 1);
  assert.equal(run.stderr.trim(), 'Unable to inspect the build directory.');
  mkdirSync(join(dir, 'empty'));
  run = spawnSync(process.execPath, [script, 'empty'], { cwd: dir, encoding: 'utf8' });
  assert.equal(run.status, 1);
  assert.equal(run.stderr.trim(), 'Unable to inspect the build directory.');
});
