import test from 'node:test';
import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';
const base = process.env.PDF_OFFICIAL_UI_BASE;
const driver = process.env.PDF_UI_PLAYWRIGHT;
const skip = !base || !driver;

test('official-only product and category links do not expose mirrors or invent page fragments', { skip }, async () => {
  const { chromium } = await import(driver);
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  const unexpected = [];
  await page.route('**/*', route => {
    const url = route.request().url();
    if (/\/docs\/brochures\/|\/api\/vhis-premium\//.test(url)) unexpected.push(url);
    return url.startsWith(`${base}/`) ? route.continue() : route.abort();
  });
  try {
    await page.goto(`${base}/product/travel-allianz`);
    const button = page.getByRole('button', { name: '海外醫療費用', exact: true }).first();
    const link = button.locator('..').getByRole('link', { name: /官方來源頁/ });
    assert.equal(await link.getAttribute('href'), 'https://www.allianz-travel.com.hk/zh_HK/products/single-trip.html');
    await button.click();
    const drawer = page.getByRole('dialog');
    await drawer.locator('[data-local-pdf-excerpt]').waitFor();
    assert.equal(await drawer.getByRole('link', { name: /鏡像/ }).count(), 0);
    assert.match(await drawer.locator('[data-local-pdf-excerpt]').innerText(), /並非 PDF 畫面高亮/);
    await page.goto(`${base}/category/travel`);
    await page.getByRole('button', { name: '表格', exact: true }).click();
    const row = page.locator('tr').filter({ hasText: '安聯香港旅遊保險（直銷）' }).first();
    const rowLink = row.getByRole('link', { name: /海外醫療費用.*官方來源頁/ });
    assert.equal(await rowLink.getAttribute('href'), 'https://www.allianz-travel.com.hk/zh_HK/products/single-trip.html');
    await page.locator('details').evaluateAll(elements => elements.forEach(element => { element.open = true; }));
    assert.equal(await page.locator('a[href^="/docs/brochures/"]').count(), 0, 'premium snapshots must use internal evidence in public mode');
    await page.goto(`${base}/product/travel-aig`);
    const historic = page.getByRole('button', { name: '緊急醫療費用', exact: true }).first();
    await historic.waitFor();
    assert.equal(await historic.locator('..').locator('a').count(), 0);
    await historic.click();
    await page.getByRole('dialog').locator('[data-local-pdf-excerpt]').waitFor();
    assert.deepEqual(unexpected, []);
  } finally { await browser.close(); }
});

// Public CI can exercise the route and source fallback without a private file.
// When available on a trusted localhost preview, also verify actual paint.
test('on a narrow screen zoom follows the selected tariff cell, not just the age', { skip }, async () => {
  const { chromium } = await import(driver);
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 320, height: 630 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
  const forbidden = [];
  await page.route('**/*', route => {
    const request = route.request();
    const u = new URL(request.url());
    if (!['GET', 'HEAD'].includes(request.method()) || u.pathname.startsWith('/docs/brochures/')) {
      forbidden.push(request.method() + ' ' + u.pathname);
      return route.abort();
    }
    return u.origin === base ? route.continue() : route.abort();
  });
  try {
    await page.goto(base + '/compare?ids=high-end-aia-ceo');
    const price = page.locator('section[data-premium-example] a:visible').filter({ hasText: /^HK\$11,328$/ }).first();
    await price.waitFor();
    assert.match(await price.getAttribute('aria-label'), /30 歲/);
    assert.match(await price.locator('xpath=ancestor::tr[1]/th').innerText(), /全球不含美國 · 墊底費 HK\$50,000/);
    await price.click();
    const center = page.getByLabel('原文查閱', { exact: true });
    await center.locator('input[type=file]').waitFor({ state: 'attached' });
    assert.match(await center.locator('blockquote').first().textContent(), /11,328/);
    assert.equal(await page.locator('[data-pdf-highlight]').count(), 0);
    const file = 'public/docs/brochures/high-end-aia-ceo-citi-202607-en.pdf';
    if (/^http:\/\/127\.0\.0\.1:\d+$/.test(base) && existsSync(file)) {
      await center.locator('input[type=file]').setInputFiles(file);
      await page.locator('canvas[aria-label="PDF 第 17 頁"]').waitFor();
      const verifyPaint = async () => {
        await page.waitForFunction(() => {
          const tools = document.querySelector('[aria-label="PDF 分頁"]')?.getBoundingClientRect();
          const box = document.querySelector('[data-pdf-match-status]')?.parentElement.getBoundingClientRect();
          const marks = [...document.querySelectorAll('[data-pdf-highlight]')];
          if (!tools || !box || marks.length !== 2) return false;
          const target = marks[1].getBoundingClientRect();
          const bottom = document.querySelector('[data-compare-tray]')?.getBoundingClientRect().top ?? innerHeight;
          return tools.top >= document.querySelector('header').getBoundingClientRect().bottom - 1
            && target.top >= tools.bottom - 1 && target.bottom <= bottom + 1
            && target.left >= box.left - 1 && target.right <= box.right + 1;
        });
        const text = await page.locator('[data-pdf-highlight]').evaluateAll(marks => marks.map(mark => {
          const a = mark.getBoundingClientRect();
          return [...document.querySelectorAll('.textLayer span')].filter(span => {
            const b = span.getBoundingClientRect();
            return Math.min(a.right, b.right) - Math.max(a.left, b.left) > .5 &&
              Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > .5;
          }).map(s => s.textContent.trim()).join('');
        }));
        assert.deepEqual(text, ['30', '11,328']);
        assert.equal(await page.locator('[data-pdf-highlight]').first().evaluate(m =>
          getComputedStyle(m.parentElement).mixBlendMode), 'multiply');
      };
      await verifyPaint();
      const zoom = page.getByRole('button', { name: '放大 PDF' });
      for (let i = 0; i < 4; i++) await zoom.click();
      assert.equal(await zoom.isDisabled(), true);
      await verifyPaint();
    }
    assert.deepEqual(forbidden, []);
  } finally { await browser.close(); }
});
