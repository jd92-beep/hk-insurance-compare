import test from 'node:test';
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
