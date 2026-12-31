// Build separate static storage, not an app release. No uploads, credentials
// or network. Select only reviewed hashes; aliases share the same bytes.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, realpathSync, lstatSync } from 'node:fs';
import { dirname, join, resolve, basename, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDF_DOCUMENT_HASHES } from '../src/lib/generated/pdf-manifest.ts';
import { MAX_PDF_BYTES } from '../src/lib/pdf-integrity.ts';

const root = realpathSync(fileURLToPath(new URL('..', import.meta.url)));
const cap = 24 * 1024 * 1024;
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

export function stageMirror(output, allowed) {
  const dir = join(realpathSync(dirname(resolve(output))), basename(resolve(output)));
  if (dir === root || dir.startsWith(root + sep)) throw new Error('Stage outside the checkout');
  const wanted = new Set(allowed);
  const registered = new Set(Object.values(PDF_DOCUMENT_HASHES));
  if (!wanted.size || [...wanted].some(h => !registered.has(h))) throw new Error('Empty or unknown hash list');
  // Never mix in files from a previous (possibly broader) selection.
  mkdirSync(dir, {mode: 0o700});
  mkdirSync(join(dir, 'policy-mirror/v1'), {recursive:true});
  let headers = `/policy-mirror/v1/*
  Access-Control-Allow-Origin: *
  Access-Control-Expose-Headers: X-PDF-Parts
  X-Content-Type-Options: nosniff
  X-Robots-Tag: noindex, noarchive
  Cache-Control: public, max-age=3600
  Content-Type: application/octet-stream
`;
  let bytes = 0, split = 0, files = 0;
  for (const [path, hash] of Object.entries(PDF_DOCUMENT_HASHES)) {
    if (!wanted.has(hash)) continue;
    if (!path.startsWith('/docs/brochures/') || basename(path) !== path.slice('/docs/brochures/'.length))
      throw new Error('Invalid catalogue path');
    const file = join(root,'public',path);
    if (realpathSync(file) !== file || !lstatSync(file).isFile()) throw new Error('Invalid original: '+path);
    const pdf = readFileSync(file);
    if (!pdf.subarray(0,5).equals(Buffer.from('%PDF-')) || pdf.length > MAX_PDF_BYTES || digest(pdf) !== hash)
      throw new Error('Unexpected original: '+path);
    const key = '/policy-mirror/v1/'+hash+'.bin';
    const first = join(dir,key);
    writeFileSync(first, pdf.subarray(0,cap), {flag:'wx'});
    if (pdf.length > cap) {
      headers += key+'\n  X-PDF-Parts: 2\n';
      writeFileSync(first+'.tail', pdf.subarray(cap), {flag:'wx'});
      split++;
    }
    const stored = pdf.length > cap ? Buffer.concat([readFileSync(first),readFileSync(first+'.tail')]) : readFileSync(first);
    if (digest(stored) !== hash) throw new Error('Staged file differs: '+path);
    wanted.delete(hash);
    files++;
    bytes += pdf.length;
  }
  if (wanted.size) throw new Error('Incomplete mirror');
  writeFileSync(join(dir,'_headers'),headers);
  writeFileSync(join(dir,'404.html'),'Not found');
  writeFileSync(join(dir,'robots.txt'),'User-agent: *\nDisallow: /\n');
  return {files,bytes,split};
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [, , output, scope] = process.argv;
  if (!output || !scope || process.argv.length !== 4)
    throw new Error('Usage: node --experimental-strip-types scripts/stage_pdf_mirror.mjs NEW_EXTERNAL_DIR HASH_LIST.json|--all-local');
  const hashes = scope === '--all-local' ? Object.values(PDF_DOCUMENT_HASHES) : JSON.parse(readFileSync(scope,'utf8'));
  if (!Array.isArray(hashes)) throw new Error('Expected a JSON array of SHA-256 hashes');
  console.log(stageMirror(output, hashes));
}
