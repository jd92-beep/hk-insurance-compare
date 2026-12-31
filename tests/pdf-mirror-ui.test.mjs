import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { mirrorPdfUrl } from '../src/lib/pdf-integrity.ts';
import { requiresPrivatePdf } from './helpers/pdf-test-scope.mjs';

const base = process.env.PDF_OFFICIAL_UI_BASE;
const driver = process.env.PDF_UI_PLAYWRIGHT;
const name = 'vhis-s00012-01-000-03-zh.pdf';
const path = '/docs/brochures/'+name;

// Real files stay inside this isolated localhost browser. No issuer, proxy
// or local /docs requests are forwarded by this test.
test('public drawer: mirror PDF, changed edition, denied read, opt-in reuse and forgetting', {
  skip: requiresPrivatePdf || !driver || !/^http:\/\/127\.0\.0\.1:\d+$/.test(base || '') || !existsSync('public'+path)
}, async () => {
  const {chromium}=await import(driver);
  const browser=await chromium.launch({headless:true});
  const source=new URL(mirrorPdfUrl(path),process.env.PDF_TEST_MIRROR_ORIGIN||base).href;
  try {
    for (const width of [390,1440]) {
      const page=await browser.newPage({viewport:{width,height:960},serviceWorkers:'block',reducedMotion:'reduce'});
      const invalid=[];
      let mode='read', reads=0, held;
      await page.route('**/*',async route=>{
        const q=route.request(), url=new URL(q.url());
        if(q.method()!=='GET'||url.pathname.startsWith('/docs/brochures/')||url.pathname.startsWith('/api/vhis-premium/')){
          invalid.push(q.method()+' '+url.pathname);
          return route.abort();
        }
        if(q.url()!==source){
          if(url.pathname.includes('/policy-mirror/')||q.resourceType()==='fetch'&&url.origin!==base)invalid.push(q.url());
          return url.origin===base ? route.continue() : route.abort();
        }
        reads++;
        if(q.headers().referer||q.headers().cookie)invalid.push('referrer or cookie');
        if(mode==='slow'){held=route;return;}
        if(mode==='deny')return route.abort();
        return route.fulfill({headers:{'Access-Control-Allow-Origin':base},contentType:'application/pdf',
          body:mode==='changed'?Buffer.from('%PDF-1.7\nother edition'):readFileSync('public'+path)});
      });
      await page.goto(base+'/product/medical-bolttech');
      const button=page.locator('button[title*="點擊於內置抽屜"]').filter({hasText:'每年保障限額'}).filter({visible:true}).first();
      const drawer=page.getByRole('dialog');
      const close=async()=>{await page.keyboard.press('Escape');await drawer.waitFor({state:'hidden'});};
      const mark=async()=>{
        await drawer.locator('canvas[aria-label="PDF 第 31 頁"]').waitFor();
        await drawer.locator('[data-pdf-highlight]').first().waitFor();
        const text=await drawer.evaluate(el=>{
          const bars=[...el.querySelectorAll('[data-pdf-highlight]')].map(b=>b.getBoundingClientRect());
          return [...el.querySelectorAll('.textLayer span')].filter(s=>{
            const r=s.getBoundingClientRect();
            return bars.some(b=>Math.min(b.right,r.right)-Math.max(b.left,r.left)>.5 && Math.min(b.bottom,r.bottom)-Math.max(b.top,r.top)>.5);
          }).map(s=>s.textContent).join('').replace(/\s/g,'');
        });
        assert.match(text,/每年保障限額/);
        assert.doesNotMatch(text,/其他限額/);
      };
      // Closing the drawer must detach the previous reference, even if its
      // request settles after another clause in the same PDF is displayed.
      mode='slow';
      const pending=page.waitForRequest(source);
      await page.locator('button[title*="點擊於內置抽屜"]').filter({hasText:'病房及膳食'}).filter({visible:true}).first().click();
      await pending;
      await drawer.getByRole('status').filter({hasText:'正在核對 PDF 鏡像'}).waitFor();
      assert.ok(held);
      await close();
      mode='read';
      await button.click();
      await mark();
      await held.fulfill({headers:{'Access-Control-Allow-Origin':base},body:'%PDF-1.7\nprevious edition'}).catch(()=>{ /* request already aborted */ });
      await mark();
      assert.equal(await drawer.locator('[role=alert]').count(),0);
      await close();
      mode='changed';
      await button.click();
      await drawer.getByRole('alert').filter({hasText:'版本不符'}).waitFor();
      assert.equal(await drawer.locator('canvas').count(),0);
      await close();
      mode='deny';
      await button.click();
      await drawer.getByRole('alert').filter({hasText:'暫時載入唔到本站 PDF 鏡像'}).waitFor();
      await drawer.getByRole('checkbox',{name:/今個分頁記住/}).check();
      await drawer.locator('input[type=file]').setInputFiles('public'+path);
      await mark();
      await close();
      const count=reads;
      assert.ok(count>=3);
      await button.click();
      await mark();
      assert.equal(reads,count);
      await drawer.getByRole('button',{name:'清除本機檔案記憶'}).click();
      await drawer.getByRole('alert').waitFor();
      assert.ok(reads>count);
      assert.equal(await drawer.locator('canvas').count(),0);
      assert.deepEqual(invalid,[]);
      await page.close();
    }
  }finally{await browser.close()}
});

// End-to-end with a separate local mirror. No response interception or
// dependency on issuer availability. Includes an edition above the asset cap.
const mirror = process.env.PDF_TEST_MIRROR_ORIGIN;
test('separate mirror: reviewed baggage heading, VHIS table, comparison tariff and split original', {
  skip: requiresPrivatePdf || !driver || ![base,mirror].every(s=>/^http:\/\/127\.0\.0\.1:\d+$/.test(s||''))
}, async () => {
  const { chromium } = await import(driver);
  const browser = await chromium.launch();
  try {
    for (const [url,selector,expected,parts] of [
      ['/product/travel-blue-cross','行李保障（包括',8,1],
      ['/vhis?cert=S00012','官方表',null,1],
      ['/compare?ids=high-end-aia-ceo','HK$11,328',17,1],
      ['/documents?product=travel-aig&kind=citation&entry=47&ref=dd9cd9ff0b8d268f',null,11,2],
    ]) {
      const page = await browser.newPage({ viewport:{width:1366,height:960}, serviceWorkers:'block', reducedMotion:'reduce' });
      const requests=[], unexpected=[];
      await page.route('**/*',route=>{
        const req=route.request(), target=new URL(req.url());
        if (req.method()==='GET' && target.origin===mirror && /^\/policy-mirror\/v1\/[a-f0-9]{64}\.bin(\.tail)?$/.test(target.pathname)) {
          requests.push(target.pathname);
          return route.continue();
        }
        if (req.method()==='GET' && target.origin===base && !/^\/(docs\/brochures|api\/vhis-premium|policy-mirror)\//.test(target.pathname)) return route.continue();
        if (req.resourceType()!=='stylesheet') unexpected.push(req.url());
        return route.abort();
      });
      try {
        await page.goto(base+url);
        if (selector) {
          const what=selector==='HK$11,328'?'section[data-premium-example] a:visible':'button:visible';
          await page.locator(what).filter({hasText:selector}).first().click();
        }
        await page.locator('[data-pdf-highlight]').first().waitFor({timeout:15000});
        const canvas=page.locator('canvas[aria-label^="PDF 第"]').first();
        if (expected) assert.equal(await canvas.getAttribute('aria-label'),'PDF 第 '+expected+' 頁');
        const highlighted=await page.locator('[data-pdf-highlight]').evaluateAll(marks=>marks.map(mark=>{
          const a=mark.getBoundingClientRect();
          return [...document.querySelectorAll('.textLayer span')].filter(span=>{
            const b=span.getBoundingClientRect();
            return Math.min(a.right,b.right)-Math.max(a.left,b.left)>.5 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>.5;
          }).map(s=>s.textContent).join('').replace(/\s/g,'');
        }).join(''));
        if (expected===8) assert.match(highlighted,/10\.行李保障/);
        if (expected===17) assert.match(highlighted,/11,328/);
        if (!expected) assert.match(highlighted,/30/);
        assert.equal(requests.length,parts,url);
        if(parts===2)assert.equal(requests[1],requests[0]+'.tail');
        assert.deepEqual(unexpected,[]);
      } finally { await page.close(); }
    }
  } finally { await browser.close(); }
});
