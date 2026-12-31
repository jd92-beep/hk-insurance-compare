import test from 'node:test';
import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';
const base = process.env.PDF_OFFICIAL_UI_BASE;
const driver = process.env.PDF_UI_PLAYWRIGHT;
const skip = !base || !driver;

test('mirror offline: product and category links preserve source pages without invented fragments', { skip }, async () => {
  const { chromium } = await import(driver);
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  const unexpected = [];
  await page.route('**/*', route => {
    const url = route.request().url();
    if (new URL(url).pathname.startsWith('/policy-mirror/')) return route.abort();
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
    const archive = 'https://www.aig.com.hk/content/dam/aig/apac/hong-kong/documents/brochure/20250604_travelwise_brochure_co-price_tc-v8.pdf#page=2';
    assert.equal(await historic.locator('..').getByRole('link', { name: /官方歷史原檔/ }).getAttribute('href'), archive);
    await historic.click();
    const oldDrawer = page.getByRole('dialog');
    await oldDrawer.locator('[data-local-pdf-excerpt]').waitFor();
    assert.equal(await oldDrawer.getByRole('link', { name: '開啟官方歷史原檔' }).getAttribute('href'), archive);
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
    if (u.pathname.startsWith('/policy-mirror/')) return route.abort();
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

test('historical TravelWise sources keep distinct same-value rows and the scanned policy location', { skip }, async () => {
  const { readFileSync } = await import('node:fs');
  const { evidenceEntries, evidenceHref } = await import('../src/lib/pdf-evidence.ts');
  const { chromium } = await import(driver);
  const p = JSON.parse(readFileSync('public/data/insurance-data.json')).products.find(x => x.id === 'travel-aig');
  const entries = evidenceEntries(p).filter(e => e.kind === 'citation');
  const targets = [
    ...['取消旅程', '旅程中斷'].map(row => entries.find(e => e.page === 2 && e.review?.highlight_segments?.[0]?.row === row)),
    entries.find(e => e.page === 1 && e.review?.scan_regions?.length),
  ];
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1400, height: 960 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
  const forbidden = [];
  await page.route('**/*', route => {
    const req = route.request(), u = new URL(req.url());
    // Exercise the manual fallback even on a build with a separate mirror.
    if (req.method() === 'GET' && /^\/policy-mirror\/v1\/[a-f0-9]{64}\.bin$/.test(u.pathname)) return route.abort();
    // Block the site's fixed stylesheet without treating it as PDF traffic.
    if (req.method() === 'GET' && req.resourceType() === 'stylesheet' &&
        u.href === 'https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;500;600;700;800;900&display=swap') return route.abort();
    if (!['GET', 'HEAD'].includes(req.method()) || u.pathname.startsWith('/docs/brochures/') || u.origin !== base) {
      forbidden.push(req.method() + ' ' + u.pathname);
      return route.abort();
    }
    return route.continue();
  });
  try {
    let lastY;
    for (const entry of targets) {
      assert.ok(entry);
      await page.goto(base + evidenceHref(p.id, entry));
      const viewer = page.getByLabel('原文查閱', { exact: true });
      const official = viewer.getByRole('link', { name: /官方歷史原檔/ });
      await official.waitFor();
      assert.equal(await official.getAttribute('href'), entry.review.source + '#page=' + entry.page);
      const file = 'public' + entry.url.split('#')[0];
      if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(base) || !existsSync(file)) continue;
      await viewer.locator('input[type=file]').setInputFiles(file);
      await viewer.locator('[data-pdf-highlight]').first().waitFor();
      const marks = await viewer.evaluate(v => {
        const c = v.querySelector('canvas').getBoundingClientRect();
        const spans = [...v.querySelectorAll('.textLayer span')];
        return [...v.querySelectorAll('[data-pdf-highlight]')].map(mark => {
          const a = mark.getBoundingClientRect();
          const text = spans.filter(span => {
            const b = span.getBoundingClientRect();
            return Math.min(a.right, b.right) - Math.max(a.left, b.left) > .5 &&
              Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > .5;
          }).map(s => s.textContent).join('').replace(/\s+/g, '');
          return { x: (a.x - c.x) / c.width, y: (a.y - c.y) / c.height,
            width: a.width / c.width, height: a.height / c.height, text };
        });
      });
      if (entry.review.scan_regions) {
        assert.match(await viewer.locator('[data-pdf-match-status]').innerText(), /人手核對.*掃描/);
        assert.equal(marks.length, entry.review.scan_regions.length);
        for (const [i, r] of entry.review.scan_regions.entries()) {
          for (const k of ['x', 'y', 'width', 'height']) assert.ok(Math.abs(marks[i][k] - r[k]) < .002);
        }
      } else {
        const { row, values } = entry.review.highlight_segments[0];
        assert.deepEqual(marks.map(m => m.text), [row, ...values]);
        assert.ok(marks.every(m => Math.abs(m.y - marks[0].y) < .002));
        if (lastY !== undefined) assert.ok(marks[0].y > lastY + .005);
        lastY = marks[0].y;
      }
    }
    assert.deepEqual(forbidden, []);
  } finally { await browser.close(); }
});
