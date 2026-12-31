import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evidenceEntries } from '../src/lib/pdf-evidence.ts';

test('Blue Cross baggage has the signed separate PDF heading', () => {
  const { products } = JSON.parse(readFileSync('public/data/insurance-data.json'));
  const entry = evidenceEntries(products.find(p => p.id === 'travel-blue-cross')).find(e => e.kind === 'coverage' && e.index === 1);
  assert.equal(entry.review?.coverage_heading, '10. 行李保障');
  assert.ok(!entry.quote.includes(entry.review.coverage_heading));
});

test('public drawer presents the reviewed heading as saved text when mirror is offline', { skip: !process.env.PDF_OFFICIAL_UI_BASE || !process.env.PDF_UI_PLAYWRIGHT }, async () => {
  const { chromium } = await import(process.env.PDF_UI_PLAYWRIGHT);
  const browser = await chromium.launch({ headless: true, args: ['--disable-gpu', '--disable-gpu-vsync', '--disable-frame-rate-limit', '--disable-backgrounding-occluded-windows'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 900 } });
  try {
    await page.route('**/*', route=>!route.request().url().includes('/policy-mirror/') && new URL(route.request().url()).origin===new URL(process.env.PDF_OFFICIAL_UI_BASE).origin
      ? route.continue() : route.abort());
    await page.goto(`${process.env.PDF_OFFICIAL_UI_BASE}/product/travel-blue-cross`);
    await page.getByRole('button', { name: '行李保障（包括手提電話、平板電腦、手提電腦）', exact: true }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByText('已收錄文件標題（並非 PDF 畫面）：10. 行李保障', { exact: true }).waitFor();
    assert.equal(await dialog.locator('canvas, [data-pdf-highlight]').count(), 0);
    assert.match(await dialog.locator('[data-local-pdf-excerpt]').innerText(), /並非 PDF 畫面高亮/);
  } finally { await browser.close(); }
});
