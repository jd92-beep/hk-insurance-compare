// Fault injection and isolated session storage. Only run against a built local
// preview, never against a live deployment or the user's own browser profile.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { compactCatalogue } from '../scripts/compact_catalogue.mjs';

const origin = process.env.INSURANCE_LOCAL_ORIGIN;
assert.match(origin ?? '', /^http:\/\/127\.0\.0\.1:\d+$/, 'Use a loopback production preview');
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const b = await chromium.launch({headless:true, args: [
  '--disable-gpu', '--disable-gpu-vsync', '--disable-frame-rate-limit', '--disable-backgrounding-occluded-windows'
]});
const problems = [];
async function check(label, work) {
  const c = await b.newContext({ viewport: {width: 1366, height: 880}, locale:'zh-HK', reducedMotion:'reduce' });
  const requests = [];
  const errors = [];
  try {
    await c.route('**/*', route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== origin || request.method() !== 'GET') return route.abort();
      requests.push(url.pathname);
      return route.continue();
    });
    const p = await c.newPage();
    p.setDefaultTimeout(18000);
    p.on('pageerror', e => errors.push(e.message));
    const open = async path => {
      const r = await p.goto(origin + path, {waitUntil:'domcontentloaded'});
      assert.equal(r.status(), 200);
      await p.locator('footer a[href="/about#disclosure"]').waitFor();
    };
    await work(p, open, requests);
    assert.deepEqual(errors, []);
    assert(!requests.includes('/data/insurance-data.json'), 'app must not fetch the legacy catalogue');
    assert(!requests.some(path => /\/docs\/brochures\/|\/api\/vhis-premium\//.test(path)));
    console.log('PASS', label);
  } catch (error) {
    problems.push(label);
    console.error('FAIL', label, String(error).slice(0, 390), errors.slice(0, 3));
  } finally { await c.close(); }
}
const packets = requests => requests.filter(p => p.startsWith('/data/catalogue/'));
try {
  const legacy = await b.newContext();
  try {
    const response = await legacy.request.get(origin + '/data/insurance-data.json', { maxRedirects: 0 });
    const hash = x => createHash('sha256').update(x).digest('hex');
    assert.equal(response.status(), 200);
    assert.equal(hash(await response.body()), hash(compactCatalogue(readFileSync('public/data/insurance-data.json','utf8'))));
    console.log('PASS legacy catalogue reassembled bytes');
  } finally { await legacy.close(); }

  await check('one homepage packet; stale marker offers refresh but never forces one', async (p, open, requests) => {
    await open('/');
    await p.locator('#example').waitFor();
    assert.equal(packets(requests).length, 1);
    await p.route('**/release.json', r => r.fulfill({json:{build:'20000101.01', catalogue:'0'.repeat(64)}}));
    await p.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', {persisted: true})));
    await p.getByText(/呢個分頁仍顯示之前嘅資料/).waitFor();
    assert.equal(requests.filter(path => path === '/').length, 1);
  });

  await check('a damaged file cannot silently fill a product; explicit retry recovers', async (p, open) => {
    await p.route('**/data/catalogue/*.json', route => route.fulfill({status: 200, json: { products:[] }}), {times:1});
    await open('/product/life-aia');
    const alert = p.getByRole('alert').filter({hasText:'資料版本唔一致'}).first();
    await alert.waitFor();
    assert.equal(await p.locator('main [data-local-pdf-excerpt],main a[href*="?kind="]').count(), 0);
    await p.getByRole('button', {name:'重試',exact:true}).first().click();
    await p.locator('main').getByText(/守康易/).first().waitFor();
    await alert.waitFor({state:'detached'});
  });

  await check('a stale rate file is not rendered as current', async (p, open) => {
    await p.route('**/data/vhis-premiums.json', route => route.fulfill({json:{standard:{},flexi:{}}}));
    await open('/vhis');
    await p.getByRole('alert').filter({hasText:'未能核對保費表版本'}).waitFor();
    await p.getByRole('searchbox', {name:'搜尋計劃名稱或認可編號'}).fill('S00012');
    await p.locator('#vhis-age').fill('30');
    await p.getByText(/顯示\s*1\s*\//).first().waitFor();
    assert.doesNotMatch(await p.locator('main').innerText(), /HK\$[0-9]/);
  });

  await check('wrong registry, audit and HTML fallback are not accepted as empty datasets', async (p, open) => {
    await p.route('**/data/vhis-plans.json', r => r.fulfill({contentType:'text/html',body:'<p>SPA</p>'}));
    await open('/vhis');
    await p.getByText('載入唔到認可產品名單').waitFor();
    await p.route('**/data/evidence-audit.json', r => r.fulfill({json:{summary:{},products:[]}}));
    await open('/data-quality');
    await p.getByRole('alert').filter({hasText:'未能載入審核清單'}).waitFor();
    assert.equal(await p.locator('main table').count(),0);
  });

  await check('audit is lazy and a link selects its own public excerpt without fetching PDF.js', async (p, open, requests) => {
    await open('/data-quality');
    const summary = p.locator('main summary').filter({hasText:'travel-blue-cross'}).first();
    await summary.waitFor();
    assert.equal(await p.locator('main tbody tr').count(), 0);
    assert.equal(packets(requests).length,0);
    await summary.click();
    const link = p.locator('main tbody tr a[href*="/documents?"]').first();
    await link.waitFor();
    assert.equal(packets(requests).length, 1);
    const href = await link.getAttribute('href');
    assert.match(href, /product=travel-blue-cross&kind=.*&entry=\d+&ref=[0-9a-f]+/);
    await link.click();
    await p.locator('[data-local-pdf-excerpt] blockquote').first().waitFor();
    assert.equal(new URL(p.url()).search, new URL(href,origin).search);
    assert(!requests.some(path => /\/assets\/pdfjs[-.]/.test(path)));
    assert.equal(packets(requests).length, 1);
  });

  await check('shared link never downloads a stale tray or silently fills a missing column', async (p, open, requests) => {
    await p.addInitScript(() => localStorage.setItem('ic-compare-tray', JSON.stringify(['travel-blue-cross'])));
    await open('/compare?ids=life-aia%2Cmissing-plan');
    await p.getByText(/連結內有產品唔喺現時目錄/).waitFor();
    await p.locator('main a[href="/product/life-aia"]').first().waitFor();
    assert.equal(await p.locator('main a[href="/product/travel-blue-cross"]').count(),0);
    assert.equal(packets(requests).length, 1);
    assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('ic-compare-tray'))), ['life-aia']);
    await open('/compare?ids=life-aia%2Ctravel-blue-cross%2Ctravel-msig%2Ctravel-axa');
    await p.getByText(/只顯示首 3 款可用產品/).waitFor();
    await p.locator('main a[href="/product/travel-msig"]').first().waitFor();
    assert.equal(await p.locator('main a[href="/product/travel-axa"]').count(),0);
    await open('/compare?ids=missing-plan');
    await p.getByRole('button',{name:'自己揀產品'}).waitFor();
    await p.getByText(/連結內有產品唔喺現時目錄/).waitFor();
    assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('ic-compare-tray'))), []);
    assert.equal(await p.locator('[data-compare-remove]').count(),0);
  });

  await check('AXA separates two direct preview schedules and both HKBN quote links', async (p, open) => {
    await open('/compare?ids=travel-axa');
    for (const width of [1366, 390]) {
      await p.setViewportSize({width, height:880});
      const schedule = p.locator('[data-plan-schedule="travel-axa"]:visible');
      await schedule.waitFor();
      const examples = schedule.locator('[data-premium-example]');
      assert.equal(await examples.count(), 2);
      assert.match(await examples.first().innerText(), /直銷單次[\s\S]*HK\$456[\s\S]*HK\$292[\s\S]*HK\$180/);
      assert.match(await examples.last().innerText(), /直銷全年[\s\S]*HK\$2,936[\s\S]*HK\$2,180[\s\S]*HK\$1,386/);
      const other = schedule.locator('[data-quote-channel="香港寬頻"]');
      assert.doesNotMatch(await other.innerText(), /HK\$/);
      const links = await other.getByRole('link').evaluateAll(els => els.map(a => [a.getAttribute('aria-label'),a.href]));
      assert.deepEqual(links, ['計劃1','計劃2'].map(t=>['香港寬頻 '+t+'：查詢渠道報價','https://www.hkbn.net/personal/travelinsurance/tc']));
    }
  });

  await check('picker cancel and a bad packet leave the existing comparison intact', async (p, open) => {
    await open('/compare?ids=travel-axa');
    const pick = p.getByRole('button',{name:'揀多份產品'});
    const dialog = p.getByRole('dialog');
    const choose = async () => {
      await pick.click();
      await dialog.getByRole('searchbox').fill('智在遊');
      await dialog.getByRole('button',{name:/智在遊/}).first().click();
    };
    await pick.waitFor();
    const pattern = '**/data/catalogue/*.json';
    let unblock;
    const gate = new Promise(resolve => { unblock = resolve; });
    await p.route(pattern, async route => {
      await gate;
      await route.fulfill({contentType:'application/json',body:'{}'});
    });
    await choose();
    await dialog.getByRole('status').filter({hasText:'正核對產品資料'}).waitFor();
    await p.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden'});
    unblock();
    await choose();
    await dialog.getByRole('alert').filter({hasText:'未加入產品'}).waitFor();
    assert.equal(new URL(p.url()).searchParams.get('ids'),'travel-axa');
    assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('ic-compare-tray'))), ['travel-axa']);
    await p.unroute(pattern);
    await dialog.getByRole('button',{name:'重試'}).click();
    await dialog.waitFor({state:'hidden'});
    await p.waitForURL(url => url.searchParams.get('ids') === 'travel-axa,travel-blue-cross');
    await p.locator('main a[href="/product/travel-blue-cross"]').first().waitFor();
  });

  await check('saved comparison validates only requested products and can restore after navigation', async (p, open, requests) => {
    await open('/compare?ids=travel-blue-cross%2Ctravel-axa%2Ctravel-msig');
    const saved = p.locator('[data-saved-comparisons]');
    await saved.locator('summary').click();
    await saved.getByLabel('組合名稱').fill('測試組合');
    await saved.getByRole('button', {name:/儲存目前 3/}).click();
    await saved.getByRole('heading', {name:'測試組合'}).waitFor();
    assert(packets(requests).length <= 4);
    await open('/compare?ids=life-aia');
    await p.getByText(/已揀 1 款產品/).waitFor();
    await saved.locator('summary').click();
    const restore = saved.getByRole('button', {name:'重新開啟比較'});
    await restore.waitFor();
    assert.doesNotMatch(await saved.innerText(), /目前缺少|資料或來源指紋已變動/);
    await restore.click();
    await p.getByText(/已揀 3 款產品/).waitFor();
    assert.equal(new URL(p.url()).searchParams.get('ids'), 'travel-blue-cross,travel-axa,travel-msig');
    await p.locator('main a[href="/product/travel-msig"]').first().waitFor();
  });

  await check('favourites keep known selections, never replace a missing policy', async (p, open, requests) => {
    await p.addInitScript(() => localStorage.setItem('hk_insure_favorites',JSON.stringify(['life-aia','test-missing','travel-blue-cross'])));
    await open('/favorites');
    for (const id of ['life-aia','travel-blue-cross']) await p.locator('main a[href="/product/'+id+'"]').first().waitFor();
    assert.equal(packets(requests).length, 2);
    assert.equal(await p.locator('main a[href="/product/test-missing"]').count(),0);
  });
} finally { await b.close(); }
assert.deepEqual(problems, []);
