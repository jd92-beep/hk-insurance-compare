import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sourceHostLabel } from '../src/lib/source-display.ts';
import { auditStatusLabel, hasRecordedScan } from '../src/lib/data-audit-display.ts';

test('source labels describe hosts without claiming links verify content', () => {
  assert.equal(sourceHostLabel('https://www.sunflowervip.com/insurer.pdf'), '第三方發布／託管');
  assert.equal(sourceHostLabel('https://www.nova-insure.com/document.pdf'), '第三方發布／託管');
  assert.equal(sourceHostLabel('https://www.vhis.gov.hk/plan.pdf'), '香港政府網站');
  assert.equal(sourceHostLabel('https://www.ia.org.hk/'), '保險業監管局網站');
  assert.equal(sourceHostLabel('https://www.example.com/vhis.gov.hk.pdf'), '來源網站／發布者');
  assert.equal(sourceHostLabel('https://gov.hk.example.com/'), '來源網站／發布者');
  assert.equal(sourceHostLabel('/docs/brochures/test.pdf'), '本站文件鏡像');
  assert.equal(sourceHostLabel('https://odhk.blob.core.windows.net/test.pdf'), '文件託管平台');
});

test('audit differentiates mechanical miss from a matching recorded scan', () => {
  const row = { kind: 'coverage', index: 3, item: '項目', source: '/docs/brochures/a.pdf', page: 2, status: 'no-text' };
  const evidence = { kind: row.kind, index: row.index, item: row.item, url: row.source, page: row.page, review: { scan_regions: [{ x: 0, y: 0, width: 1, height: 1 }] } };
  assert.equal(hasRecordedScan(row, evidence), true);
  assert.equal(hasRecordedScan({...row, status:'not-found'}, evidence), true);
  assert.equal(hasRecordedScan({...row, status:'literal-match'}, evidence), false);
  assert.equal(hasRecordedScan({...row, page:3}, evidence), false);
  assert.equal(hasRecordedScan({...row, source:'/docs/brochures/b.pdf'}, evidence), false);
  assert.equal(hasRecordedScan(row, {...evidence, review:{scan_regions:[]}}), false);
  assert.equal(hasRecordedScan(row, {...evidence, review:{scan_regions:[{x:2, y:0, width:1, height:1}]}}), false);
  assert.equal(hasRecordedScan(row), false);
  assert.match(auditStatusLabel('visual-row-match'), /表格行文字吻合/);
  assert.match(auditStatusLabel('missing-source'), /待核實/);
});

test('product source navigation and related links use neutral labels', () => {
  for (const path of ['src/components/product/AnchorNav.tsx', 'src/components/product/RelatedProducts.tsx', 'src/components/product/SourcesSection.tsx']) {
    const text = readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
    assert.ok(text.includes('資料來源'), path);
    assert.ok(!text.includes('官方來源'), path);
  }
});
