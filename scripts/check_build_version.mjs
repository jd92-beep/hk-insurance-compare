import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { calendarDate } from '../src/lib/calendar-date.ts';
import { APP_VERSION, BUILD_DATE, BUILD_NUMBER } from '../src/lib/version.ts';

const root = new URL('../', import.meta.url);
const readJson = path => JSON.parse(readFileSync(new URL(path, root), 'utf8'));
const buildPattern = /^(\d{8})\.(\d+)$/;

function fail(message) {
  console.error(message);
  process.exit(1);
}

const manifest = readJson('package.json');
const lock = readJson('package-lock.json');
if (APP_VERSION !== manifest.version || APP_VERSION !== lock.version || APP_VERSION !== lock.packages?.['']?.version) {
  fail('APP_VERSION, package.json, and both package-lock.json version fields must agree.');
}

const build = buildPattern.exec(BUILD_NUMBER);
if (!build || !calendarDate(BUILD_DATE) || build[1] !== BUILD_DATE.replaceAll('-', '')) {
  fail('Use a real BUILD_DATE (YYYY-MM-DD) and a matching BUILD_NUMBER (YYYYMMDD.sequence).');
}

const baseRef = process.argv[2];
if (baseRef) {
  const base = execFileSync('git', ['rev-parse', '--verify', '--end-of-options', `${baseRef}^{commit}`], { cwd: root, encoding: 'utf8' }).trim();
  const diff = spawnSync('git', ['diff', '--quiet', base, '--'], { cwd: root, stdio: 'inherit' });
  if (diff.error || (diff.status !== 0 && diff.status !== 1)) fail('Could not compare this tree to the base commit.');
  if (diff.status === 1) {
    const source = execFileSync('git', ['show', `${base}:src/lib/version.ts`], { cwd: root, encoding: 'utf8' });
    const previous = buildPattern.exec(source.match(/\bBUILD_NUMBER\s*=\s*["']([^"']+)["']/)?.[1] ?? '');
    if (!previous) fail('Could not read the base BUILD_NUMBER.');
    if (build[1] < previous[1] || (build[1] === previous[1] && BigInt(build[2]) <= BigInt(previous[2]))) {
      fail(`BUILD_NUMBER must advance from ${previous[0]} for the changed tree.`);
    }
  }
}

console.log(`Package and build versions agree (v${APP_VERSION}, build ${BUILD_NUMBER}).`);
