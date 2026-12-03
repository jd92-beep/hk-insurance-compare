import { mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const base = process.env.AUDIT_BASE_URL || 'http://127.0.0.1:4173';
const out = 'browser-evidence'; await mkdir(out, { recursive: true });
const browser = await chromium.launch(); const results = [];

async function waitForVisibleHighlight(page) {
  await page.waitForFunction(() => {
    const mark = document.querySelector('[data-pdf-highlight]')?.getBoundingClientRect();
    const reader = document.querySelector('[data-pdf-match-status]')?.parentElement?.getBoundingClientRect();
    return mark && reader && mark.height > 0 && mark.width > 0 &&
      mark.top >= Math.max(0, reader.top) && mark.bottom <= Math.min(window.innerHeight, reader.bottom) &&
      mark.right > Math.max(0, reader.left) && mark.left < Math.min(window.innerWidth, reader.right);
  }, undefined, { timeout: 15000 });
}

try {
  for (const viewport of [{ width: 1440, height: 960 }, { width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport });
    const errors = []; page.on('pageerror', error => errors.push(String(error)));
    try {
      await page.goto(`${base}/documents?product=travel-fwd`, { waitUntil: 'domcontentloaded' });
      await page.locator('[data-pdf-highlight]').first().waitFor({ timeout: 45000 });
      const tour = page.getByRole('dialog', { name: '① 揀文件', exact: true });
      if (await tour.isVisible()) {
        for (let i = 0; i < 5; i++) {
          await page.keyboard.press('Tab');
          if (!await tour.evaluate(el => el.contains(document.activeElement))) throw new Error('Tour focus escaped');
        }
        await tour.getByRole('button', { name: '略過', exact: true }).focus();
        await page.keyboard.press('Enter');
        await tour.waitFor({ state: 'hidden' });
      }
      const followUp = page.locator('[data-tour="entries"]').getByRole('button', { name: /回港後90天覆診/ }).first();
      await followUp.click();
      await page.locator('[data-tour="viewer"]').getByRole('heading', { name: '回港後90天覆診', exact: true }).waitFor();
      await waitForVisibleHighlight(page);
      const initialMarks = await page.locator('[data-pdf-highlight]').count();
      await page.getByRole('button', { name: '放大 PDF', exact: true }).click();
      await page.locator('[data-pdf-highlight]').first().waitFor({ timeout: 15000 });
      await page.screenshot({ path: `${out}/${viewport.width}-pdf-highlight.png` });
      await page.getByRole('button', { name: '下一頁', exact: true }).click();
      await page.locator('[data-pdf-match-status]').filter({ hasText: '未有足夠長度' }).waitFor();
      if (await page.locator('[data-pdf-highlight]').count()) throw new Error('Unrelated page inherited highlight');
      await page.getByRole('button', { name: '返回引用頁', exact: true }).click();
      await waitForVisibleHighlight(page);
      await page.goto(`${base}/documents?product=travel-fwd&kind=coverage&entry=0&ref=changed`);
      await page.getByRole('alert').filter({ hasText: '引用內容已經改變' }).waitFor();
      if (await page.locator('[data-pdf-highlight]').count()) throw new Error('Stale claim was highlighted');
      results.push({ viewport, initialMarks, autoLocate: 'pass', navigation: 'pass', zoom: 'pass', staleLink: 'pass', errors });
    } catch (error) {
      results.push({ viewport, failed: true, errors: [...errors, String(error)] });
      await page.screenshot({ path: `${out}/${viewport.width}-pdf-failure.png` });
    } finally { await page.close(); }
  }
} finally {
  await browser.close(); await writeFile(`${out}/pdf-interactions.json`, JSON.stringify(results, null, 2));
}
console.log(JSON.stringify(results, null, 2));
if (results.some(r => r.failed || r.errors.length)) process.exitCode = 1;
