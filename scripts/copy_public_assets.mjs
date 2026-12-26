// Release builds are independent of a maintainer's private PDF collection.
import { closeSync, copyFileSync, lstatSync, mkdirSync, openSync, readdirSync, readSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const files = new Set([
  '_redirects', '_routes.json', '_headers', 'grain-texture.svg', 'guides-hero.svg',
  'logo-mark.svg', 'og-cover.svg', 'stamp-seal.svg',
  'data/evidence-audit.json', 'data/insurance-data.json', 'data/pdf-reviewed-excerpts.json',
  'data/vhis-flexi-premium-overrides.json', 'data/vhis-plans.json',
  'data/vhis-premium-overrides.json', 'data/vhis-premiums.json',
]);
function allowed(path) {
  return files.has(path) || /^cat-[a-z-]+\.svg$/.test(path) ||
    /^(?:brand|harbour|illustrations|textures)\/[\w./ -]+\.(?:svg|webp|png|jpg)$/i.test(path) ||
    /^pdfjs\/(?:cmaps|standard_fonts|wasm)\/(?:[\w.-]+\.(?:ttf|pfb|bcmap|js|wasm)|LICENSE[\w.-]*)$/.test(path);
}

function walk(root, visit, source = false) {
  function descend(dir) {
    if (!lstatSync(dir).isDirectory()) throw new Error('Expected a non-symlink directory.');
    for (const name of readdirSync(dir).sort()) {
      if (source && (name === '.DS_Store' || (dir === root && name === 'docs'))) continue;
      const item = join(dir, name);
      const path = relative(root, item).replaceAll('\\', '/');
      const info = lstatSync(item);
      if (info.isDirectory()) descend(item);
      else if (info.isFile()) visit(item, path);
      else throw new Error('Non-regular release file: ' + path);
    }
  }
  descend(root);
}

function rejectPdf(item, path) {
  if (path.startsWith('docs/') || /\.pdf$/i.test(basename(path))) throw new Error('Private document path: ' + path);
  const fd = openSync(item, 'r');
  try {
    const header = Buffer.alloc(1024);
    readSync(fd, header, 0, header.length, 0);
    if (header.includes('%PDF-')) throw new Error('PDF found in public assets: ' + path);
  } finally {
    closeSync(fd);
  }
}

export function checkPublicTree(directory) {
  walk(resolve(directory), rejectPdf);
}

export function copyPublicAssets(source, destination) {
  const root = resolve(destination);
  checkPublicTree(root);
  const queue = [];
  walk(resolve(source), (item, path) => {
    if (!allowed(path)) throw new Error('Unreviewed public asset: ' + path);
    rejectPdf(item, path);
    queue.push([item, join(root, path)]);
  }, true);
  for (const [from, to] of queue) {
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(from, to);
  }
  checkPublicTree(root);
  return queue.length;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log('Release assets (no policy PDFs):', copyPublicAssets('public', 'dist'));
}
