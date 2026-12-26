import { readFile, writeFile, mkdir, unlink, rename, lstat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MAX_FILE = 25 * 1024 * 1024;
const SPLIT_AT = 24 * 1024 * 1024;
const MAX_PART = 8 * 1024 * 1024;
const CANONICAL = '/data/insurance-data.json';
const PARTS = '/data/legacy-catalogue-parts/';
const MANIFEST = 'legacy-catalogue-manifest.json';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const matches = (glob, target) => new RegExp('^' + glob.split('*').map(part => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$').test(target);

/** Work on the already compacted build copy, never the source catalogue. */
export async function splitCatalogue(dist, { threshold = SPLIT_AT, partSize = MAX_PART } = {}) {
  if (!Number.isSafeInteger(threshold) || threshold < 1 || !Number.isSafeInteger(partSize) || partSize < 1 || partSize > MAX_PART) throw Error('Invalid split limits');
  const data = path.join(dist, 'data');
  const canonical = path.join(data, 'insurance-data.json');
  const routesPath = path.join(dist, '_routes.json');
  const bytes = await readFile(canonical);
  JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  const routes = JSON.parse(await readFile(routesPath, 'utf8'));
  if (routes.version !== 1 || !Array.isArray(routes.include) || !Array.isArray(routes.exclude) ||
      [...routes.include, ...routes.exclude].some(x => typeof x !== 'string') ||
      routes.exclude.some(x => matches(x, CANONICAL))) throw Error('Unsafe Pages routes');
  for (const stale of [path.join(data, MANIFEST), path.join(data, 'legacy-catalogue-parts')]) {
    try { await lstat(stale); throw Error('Stale split output'); }
    catch (e) { if (e.code !== 'ENOENT') throw e; }
  }
  // On an unchanged template, this path must not already be intercepted.
  if (routes.include.some(x => matches(x, CANONICAL))) throw Error('Stale or overly broad catalogue route');
  if (bytes.length < threshold) {
    if (bytes.length > MAX_FILE) throw Error('Oversize static file');
    return { split: false, size: bytes.length, sha256: hash(bytes) };
  }
  if (Math.ceil(bytes.length / partSize) > 32) throw Error('Too many shards');
  const dir = path.join(data, 'legacy-catalogue-parts');
  await mkdir(dir); // New dist only; never mix old and new shards.
  const parts = [];
  for (let offset = 0; offset < bytes.length; offset += partSize) {
    const part = bytes.subarray(offset, offset + partSize), sha256 = hash(part), name = sha256 + '.bin';
    try { await writeFile(path.join(dir, name), part, { flag: 'wx' }); }
    catch (e) { if (e.code !== 'EEXIST' || !part.equals(await readFile(path.join(dir, name)))) throw e; }
    parts.push({ path: PARTS + name, size: part.length, sha256 });
  }
  const manifest = { version: 1, size: bytes.length, sha256: hash(bytes), parts };
  const rebuilt = Buffer.concat(await Promise.all(parts.map(part => readFile(path.join(dir, path.basename(part.path))))));
  if (!bytes.equals(rebuilt)) throw Error('Shard reconstruction failed');
  await writeFile(path.join(data, MANIFEST), JSON.stringify(manifest), { flag: 'wx' });
  // Modify only the generated dist route, preserving the template and all entries.
  routes.include.push(CANONICAL);
  await writeFile(routesPath + '.tmp', JSON.stringify(routes), { flag: 'wx' });
  await rename(routesPath + '.tmp', routesPath);
  await unlink(canonical); // Last step. Failed build output must never be deployed.
  return { split: true, ...manifest };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(JSON.stringify(await splitCatalogue(path.resolve(process.argv[2] || 'dist'))));
}
