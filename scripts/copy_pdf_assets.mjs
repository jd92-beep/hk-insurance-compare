import { execFileSync } from "node:child_process";
import { cp, mkdir } from 'node:fs/promises';
if (process.argv.length === 2) {
  execFileSync(process.execPath, ["scripts/build_pdf_manifest.mjs", "--check"], { stdio: "inherit" });
} else if (process.argv.length !== 3 || process.argv[2] !== '--public') {
  throw new Error('Usage: node scripts/copy_pdf_assets.mjs [--public]');
}
// PDF.js CMaps/fonts/WASM are same-origin build assets, never a runtime CDN dependency.
await mkdir('public/pdfjs', { recursive: true });
for (const name of ['cmaps', 'standard_fonts', 'wasm']) {
  await cp(`node_modules/pdfjs-dist/${name}`, `public/pdfjs/${name}`, { recursive: true });
}
