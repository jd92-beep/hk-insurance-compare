import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

test('the release gate checks version synchronization and advancement against the base tree', t => {
  const root = mkdtempSync(join(tmpdir(), 'insurance-build-version-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const write = (file, text) => writeFileSync(join(root, file), text);
  for (const file of ['scripts/check_build_version.mjs', 'src/lib/calendar-date.ts']) {
    mkdirSync(join(root, file.split('/').slice(0, -1).join('/')), { recursive: true });
    copyFileSync(new URL(`../${file}`, import.meta.url), join(root, file));
  }
  const version = (number, date = '2026-12-04') => write('src/lib/version.ts',
    `export const APP_VERSION = '1.2.3';\nexport const BUILD_NUMBER = '${number}';\nexport const BUILD_DATE = '${date}';\n`);
  const lock = (rootVersion = '1.2.3') => write('package-lock.json', JSON.stringify({
    version: '1.2.3', packages: { '': { version: rootVersion } },
  }));
  write('package.json', '{"version":"1.2.3"}');
  lock();
  version('20261204.9');
  write('tracked.txt', 'before');
  const env = { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null' };
  const git = (...args) => execFileSync('git', ['-c', 'core.hooksPath=/dev/null', ...args], { cwd: root, env, stdio: 'pipe' });
  git('init', '-q');
  git('add', '.');
  git('-c', 'user.name=Version test', '-c', 'user.email=fixture@example.test', 'commit', '-qm', 'base');
  const check = () => spawnSync(process.execPath, ['--experimental-strip-types', 'scripts/check_build_version.mjs', 'HEAD'],
    { cwd: root, env, encoding: 'utf8' });

  assert.equal(check().status, 0);
  write('tracked.txt', 'changed');
  assert.match(check().stderr, /BUILD_NUMBER must advance/);
  version('20261204.10');
  assert.equal(check().status, 0);
  lock('1.2.4');
  assert.match(check().stderr, /version fields must agree/);
  lock();
  version('20261232.1', '2026-12-32');
  assert.match(check().stderr, /real BUILD_DATE/);
});
