import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { hongKongDate } from '../src/lib/calendar-date.ts';
import { BUILD_NUMBER } from '../src/lib/version.ts';

const root = new URL('../', import.meta.url);
const origin = file => new URL(file, root);
const dataset = readFileSync(origin('public/data/insurance-data.json'));
const { products } = JSON.parse(dataset);
const recordedVersions = JSON.parse(readFileSync(origin('docs/review/pdf-version-evidence.json'), 'utf8'));
const pdfs = readdirSync(origin('public/docs/brochures/'), { withFileTypes: true })
  .filter(entry => entry.isFile() && /\.pdf$/i.test(entry.name))
  .map(entry => `/docs/brochures/${entry.name}`).sort();

const result = {
  head: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(),
  working_tree_status: execFileSync('git', ['status', '--porcelain=v1'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean),
  build: BUILD_NUMBER,
  as_of_hong_kong: hongKongDate(),
  dataset_sha256: createHash('sha256').update(dataset).digest('hex'),
  products: products.map(product => ({
    id: product.id,
    category: product.category,
    insurer: product.insurer,
    name: product.product_name_zh,
    tiers: product.plan_tiers,
    record_status: product.record_status ?? 'unverified',
    document_version: product.source_document_version ?? null,
    source_urls: product.source_urls,
    review_notes: product.review_notes ?? [],
  })),
  pdfs: pdfs.map(path => ({ path, recorded_version_evidence: recordedVersions[path] ?? null })),
};

console.log(JSON.stringify(result, null, 2));
