import test from 'node:test';
import assert from 'node:assert/strict';

const base = process.env.PDF_OFFICIAL_UI_BASE;
const driver = process.env.PDF_UI_PLAYWRIGHT;

test('mirror offline: desktop/mobile excerpts, tour focus and stale links without private PDF requests', {skip: !base || !driver}, async () => {
  const {chromium} = await import(driver);
  const browser = await chromium.launch({headless:true});
  try {
    for (const viewport of [{width:1440,height:960},{width:390,height:844}]) {
      const context=await browser.newContext({viewport});
      const page=await context.newPage(), unexpected=[], errors=[];
      page.on('pageerror',error=>errors.push(String(error)));
      await page.route('**/*',route=>{
        const url=route.request().url();
        if (new URL(url).pathname.startsWith('/policy-mirror/')) return route.abort();
        if (/\/docs\/brochures\/|\/api\/vhis-premium\//.test(url)) unexpected.push(url);
        return url.startsWith(`${base}/`) ? route.continue() : route.abort();
      });
      try {
        await page.goto(`${base}/documents?product=travel-fwd`,{waitUntil:'domcontentloaded'});
        const tour=page.getByRole('dialog',{name:'① 揀文件',exact:true});
        // A fresh context has no tour preference. The catalogue loads after
        // DOMContentLoaded, so an immediate isVisible() races the modal.
        await tour.waitFor({ state: 'visible' });
        for (let i=0;i<5;i++) {
          await page.keyboard.press('Tab');
          assert.ok(await tour.evaluate(el=>el.contains(document.activeElement)),'Tour focus escaped');
        }
        await tour.getByRole('button',{name:'略過',exact:true}).click();
        await tour.waitFor({state:'hidden'});
        await page.locator('[data-tour="entries"]').getByRole('button',{name:/回港後覆診/}).first().click();
        const viewer=page.locator('[data-tour="viewer"]');
        await viewer.getByRole('heading',{name:'回港後覆診',exact:true}).waitFor();
        await viewer.locator('[data-local-pdf-excerpt]').waitFor();
        if (viewport.width < 768) {
          await page.waitForFunction(()=>document.activeElement?.matches('[data-tour="viewer"]'));
          const {top,nav}=await viewer.evaluate(el=>({
            top:el.getBoundingClientRect().top,
            nav:document.querySelector('header').getBoundingClientRect().bottom
          }));
          assert.ok(top >= nav && top < viewport.height / 2, `Viewer at ${top}, navigation ends at ${nav}`);
        }
        assert.match(await viewer.locator('[data-local-pdf-excerpt]').innerText(),/並非 PDF 畫面高亮/);
        assert.equal(await viewer.locator('[data-pdf-highlight], canvas[aria-label^="PDF 第"]').count(),0);
        assert.ok(await viewer.getByText('選擇本機 PDF',{exact:true}).isVisible());
        await page.goto(`${base}/documents?product=travel-fwd&kind=coverage&entry=0&ref=changed`);
        await page.getByRole('alert').filter({hasText:'引用內容已經改變'}).waitFor();
        assert.equal(await page.locator('[data-pdf-highlight]').count(),0);
        assert.deepEqual(unexpected,[]);
        assert.deepEqual(errors,[]);
      } finally {await context.close();}
    }
  } finally {await browser.close();}
});
