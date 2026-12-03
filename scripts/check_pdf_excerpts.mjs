import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { evidenceEntries, findQuote, sourceTarget } from '../src/lib/pdf-evidence.ts';

const read = path => readFileSync(new URL(path, import.meta.url));
const catalogue = read('../public/data/insurance-data.json');
const { products } = JSON.parse(catalogue);
const entries = new Map(products.map(product => [product.id, evidenceEntries(product)]));

if (process.argv[2] === '--ref') {
  const [, , , id, kind, index] = process.argv;
  const entry = entries.get(id)?.find(row => row.kind === kind && row.index === Number(index));
  assert.ok(entry?.reviewKey, '需要有明確 PDF 頁碼、逐字摘錄及鏡像指紋');
  console.log(JSON.stringify(entry, null, 2));
} else {
  const reviews = JSON.parse(read('../public/data/pdf-reviewed-excerpts.json'));
  const audit = JSON.parse(read('../public/data/evidence-audit.json'));
  assert.equal(audit.source_dataset_sha256, createHash('sha256').update(catalogue).digest('hex'),
    '請先用當前 catalogue 重建證據審核表');
  const productsById = new Map(audit.products.map(product => [product.id, product.entries]));
  let total = 0;
  for (const [id, refs] of Object.entries(reviews)) {
    for (const [key, review] of Object.entries(refs)) {
      const entry = entries.get(id)?.find(row => row.reviewKey === key);
      assert.ok(entry, `${id} ${key} 嘅文件、摘要或範圍有改動，請重核`);
      assert.ok(review.scope?.trim() && /^\d{4}-\d{2}-\d{2}$/.test(review.checked_at), `${id} 要有核查範圍及日期`);
      assert.equal(sourceTarget(review.source)?.local, false, `${id} 要有 HTTPS 官方來源`);
      const result = productsById.get(id)?.find(row => row.kind === entry.kind && row.index === entry.index);
      assert.equal(result?.status, 'literal-match', `${id} ${entry.kind}[${entry.index}] 嘅原文要喺指定頁出現一次`);
      if (review.highlight_segments !== undefined) {
        assert.ok(Array.isArray(review.highlight_segments) && review.highlight_segments.length > 0);
        assert.equal(new Set(review.highlight_segments).size, review.highlight_segments.length);
        for (const segment of review.highlight_segments) {
          assert.equal(findQuote([entry.quote], segment).status, 'matched', `${id} 嘅高亮片段要喺已核對摘錄內唯一出現`);
        }
      }
      total++;
    }
  }
  console.log(`PDF excerpt approvals checked: ${total}`);
}
