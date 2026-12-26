import { lstatSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PAGES_FILE_LIMIT = 25 * 1024 * 1024;
export const PAGES_FILE_WARNING = 24 * 1024 * 1024;

/** Inspect regular files only, without following symlinks or reading file contents. */
export function checkPagesFiles(directory = 'dist') {
  const root = resolve(directory);
  if (!statSync(root).isDirectory()) throw new Error('Build output is not a directory.');
  const files = [];
  const visit = directoryPath => {
    for (const name of readdirSync(directoryPath).sort()) {
      const path = join(directoryPath, name);
      const info = lstatSync(path);
      if (info.isDirectory()) visit(path);
      else if (info.isFile()) files.push({ path: relative(root, path), size: info.size });
    }
  };
  visit(root);
  if (files.length === 0) throw new Error('Build output contains no regular files.');
  return {
    count: files.length,
    warnings: files.filter(file => file.size >= PAGES_FILE_WARNING && file.size <= PAGES_FILE_LIMIT),
    oversized: files.filter(file => file.size > PAGES_FILE_LIMIT),
  };
}

function main() {
  if (process.argv.length > 3) {
    console.error('Usage: node scripts/check_pages_files.mjs [build-directory]');
    return 2;
  }
  let result;
  try { result = checkPagesFiles(process.argv[2] ?? 'dist'); }
  catch {
    // Avoid leaking absolute paths or environment details from filesystem errors.
    console.error('Unable to inspect the build directory.');
    return 1;
  }
  for (const file of result.warnings) console.warn(`WARNING ${JSON.stringify(file.path)}: ${file.size} bytes (25 MiB limit)`);
  for (const file of result.oversized) console.error(`ERROR ${JSON.stringify(file.path)}: ${file.size} bytes exceeds 25 MiB`);
  console.log(`Checked ${result.count} regular files: ${result.warnings.length} near limit, ${result.oversized.length} oversized.`);
  return result.oversized.length ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main();
