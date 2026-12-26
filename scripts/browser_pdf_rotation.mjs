// Usage follows browser_pdf_review.mjs: set PLAYWRIGHT_MODULE and AUDIT_BASE_URL.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const base = process.env.AUDIT_BASE_URL || 'http://127.0.0.1:4173';
const browser = await chromium.launch();

// The registry sheet has a 90-degree rotation and counter-rotated type.
// A successful literal text match alone does not prove correct placement.
async function checkRow(page) {
  await page.waitForFunction(() => {
    const label = document.querySelector('[data-pdf-match-status]')?.textContent;
    return label && !label.startsWith('正在') && document.querySelector('[data-pdf-highlight]');
  }, undefined, { timeout: 15000 });
  const result = await page.evaluate(() => {
    const layer = document.querySelector('.textLayer');
    const company = [...layer.querySelectorAll('span')].find(
      s => s.textContent.normalize('NFKC').includes('豐亞保險(香港)有限公司')
    )?.getBoundingClientRect();
    const mark = document.querySelector('[data-pdf-highlight]').getBoundingClientRect();
    if (!company?.width || !company.height) return {};
    const overlap = (a, b, c, d) => Math.max(0, Math.min(b, d) - Math.max(a, c));
    return {
      rotation: layer.dataset.mainRotation,
      status: document.querySelector('[data-pdf-match-status]').textContent,
      width: overlap(company.left, company.right, mark.left, mark.right) / company.width,
      height: overlap(company.top, company.bottom, mark.top, mark.bottom) / company.height,
      aspect: mark.width / mark.height,
    };
  });
  assert.equal(result.rotation, '90');
  assert.equal(result.status, '已定位保障項目標題');
  assert.ok(result.width > 0.95 && result.height > 0.8 && result.aspect > 3, JSON.stringify(result));
}

try {
  for (const width of [390, 1440]) {
    for (const reducedMotion of ['reduce', 'no-preference']) {
      const page = await browser.newPage({ viewport: { width, height: 960 }, reducedMotion });
      try {
        await page.goto(base + '/product/motor-directasia');
        await page.locator('#pd-coverage button[title*="香港歷史承保人"]').click();
        await checkRow(page);
        await page.getByRole('button', { name: '放大 PDF' }).click();
        await page.getByText('125%', { exact: true }).waitFor();
        await checkRow(page);
        console.log('Rotated PDF: heading aligned at 100% and 125%', width, reducedMotion);
      } finally {
        await page.close();
      }
    }
  }
} finally {
  await browser.close();
}
