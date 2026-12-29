// Local production preview only. Synthetic clock and isolated favourites never
// touch the user's profile; this test makes no off-site or non-GET requests.
import { strict as assert } from 'node:assert';
const origin = process.env.INSURANCE_LOCAL_ORIGIN;
assert.match(origin ?? '', /^http:\/\/127\.0\.0\.1:\d+$/);
const {chromium} = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const browser = await chromium.launch({headless:true, args:['--disable-gpu']});
const failures=[];
async function scenario(label, work, width=390) {
  const context = await browser.newContext({
    viewport:{width,height:width===390?844:1010}, reducedMotion:'reduce',
    // A reader outside HK should see exactly the same transition.
    timezoneId:'America/Los_Angeles', locale:'zh-HK', serviceWorkers:'block',
  });
  try {
    const invalid=[];
    await context.route('**/*',route=>{
      const req=route.request(), url=new URL(req.url());
      if(req.method()!=='GET'||url.pathname.startsWith('/docs/brochures/'))invalid.push(url.pathname);
      if(req.method()!=='GET'||url.origin!==origin||url.pathname.startsWith('/docs/brochures/'))return route.abort();
      return route.continue();
    });
    const p=await context.newPage();
    p.setDefaultTimeout(30000);
    p.on('pageerror',e=>invalid.push(e.message));
    const visit=async path=>{
      const res=await p.goto(origin+path,{waitUntil:'domcontentloaded'});
      assert.equal(res.status(),200);
      await p.locator('main h1').first().waitFor();
    };
    const time=async iso=>{
      await p.clock.setFixedTime(new Date(iso));
      await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
    };
    await work(p, visit, time);
    assert.deepEqual(invalid,[]);
    console.log('PASS',label);
  }catch(e) {
    failures.push(label);
    console.error('FAIL',label,e.stack?.slice(0,680));
  }finally{await context.close()}
}
try {
  await scenario('cold entry failure: one manual retry preserves exact comparison and fragment', async p=>{
    const url=origin+'/compare?ids=travel-blue-cross%2Ctravel-axa#brief';
    let blocked=0;
    await p.route('**/assets/*.js',route=>{
      if(!blocked && /\bindex-[^/]+\.js$/.test(new URL(route.request().url()).pathname)) {
        blocked++;return route.abort();
      }
      return route.fallback();
    });
    await p.goto(url,{waitUntil:'domcontentloaded'});
    await p.locator('.boot-notice[data-failed=true]').waitFor();
    assert.equal(blocked,1);
    await p.getByRole('button',{name:'重新載入網頁'}).click();
    await p.locator('main h1').waitFor();
    assert.equal(p.url(),url);
  });
  await scenario('TravelWell: no reload when four calculator tables expire',async(p,visit,time)=>{
    await time('2026-12-29T15:59:59Z');
    await visit('/product/travel-chubb');
    const sel='main [data-premium-example]';
    await p.locator(sel).nth(3).waitFor();
    assert.equal(await p.locator(sel).count(),4);
    await time('2026-12-29T16:00:00Z');
    await p.locator(sel).first().waitFor({state:'detached'});
    assert.doesNotMatch(await p.locator('main').innerText(),/HK\$(211\.20|275\.20|4,540\.50)/);
  });
  await scenario('bank travel tariffs: old trials never leak into comparison, live rollover keeps the base cells',async(p,visit,time)=>{
    await time('2026-12-31T15:59:59Z');
    await visit('/compare?ids=travel-hsbc,travel-hang-seng');
    const hsbc=p.locator('[data-plan-schedule=travel-hsbc]');
    const hs=p.locator('[data-plan-schedule=travel-hang-seng]');
    await hs.getByText(/75折表列/).first().waitFor({state:'attached'});
    assert.equal(await hs.locator('tbody tr').count(),16);
    assert.equal(await hsbc.locator('tbody tr').count(),14);
    assert.equal(await p.locator('[data-historical-premium-example]').count(),0);
    assert.doesNotMatch(await p.locator('main').innerText(),/980\.98/);
    await time('2026-12-31T16:00:00Z');
    await hs.getByText(/75折表列/).first().waitFor({state:'detached'});
    assert.equal(await hs.locator('tbody tr').count(),5);
    assert.match(await hs.innerText(),/HK\$154/);
    assert.doesNotMatch(await p.locator('main').innerText(),/HK\$190\.50/);
    await time('2027-02-15T16:00:00Z');
    await hsbc.locator('[data-premium-example=official-calculator]').waitFor({state:'detached'});
    assert.equal(await hsbc.locator('tbody tr').count(),7);
    assert.match(await hsbc.innerText(),/HK\$247/);
    await visit('/product/travel-hsbc');
    const history=p.locator('main [data-historical-premium-example]');
    await history.waitFor({state:'attached'});
    assert.equal(await history.isVisible(),false);
    await p.locator('main summary').filter({hasText:'查閱歷史試算'}).click();
    await history.waitFor();
    assert.equal(await history.locator('tbody tr').count(),7);
    assert.match(await history.innerText(),/980\.98/);
  },1440);
  await scenario('VTop: keep both editions but remove all six 2026 prices from ranking at HK New Year',async(p,visit,time)=>{
    await time('2026-12-31T15:59:59Z');
    await visit('/category/top-up-medical');
    await p.getByRole('button',{name:/展開篩選器/}).click();
    await p.locator('#catalogue-sort').selectOption('price-asc');
    const cards=p.locator('main article').filter({has:p.locator('a[href*="/product/topup-bupa-carepro"]')});
    await cards.nth(5).waitFor();
    assert.equal(await cards.count(),6);
    assert.match(await cards.first().innerText(),/2026版.*2,127/);
    assert.equal(await p.locator('section[aria-label$="參考保費"]').locator('article').filter({hasText:'保柏'}).count(),6);
    await time('2026-12-31T16:00:00Z');
    await cards.filter({hasText:'暫不作價格排序'}).nth(5).waitFor();
    assert.equal(await p.locator('section[aria-label$="參考保費"]').locator('article').filter({hasText:'保柏'}).count(),0);
    await visit('/product/topup-bupa-carepro');
    const rows=p.locator('main [data-premium-example] tbody tr');
    await rows.nth(23).waitFor({state:'attached'});
    assert.equal(await rows.filter({hasText:'2026 版'}).count(),12);
    assert.equal(await rows.filter({hasText:'2027 版'}).count(),12);
  },1440);
  await scenario('product tariffs: household, helper and accident dates leave independent base rates intact',async(p,visit,time)=>{
    const tables=p.locator('main section[data-premium-example]');
    const check=async(expected)=>{
      await tables.nth(expected.length-1).waitFor({state:'attached'});
      await tables.nth(expected.length).waitFor({state:'detached'});
      assert.deepEqual(await tables.evaluateAll(a=>a.map(t=>t.querySelectorAll('tbody tr').length)), expected);
    };
    for (const [id,changes] of [
      ['domestic-helper-hsbc',[['2026-12-31',[9,9,4],[9,4]],['2027-02-15',[9,4],[9]]]],
      ['home-hsbc',[['2027-02-15',[86,14,10],[86,10]]]],
      ['home-axa',[['2027-02-09',[4,4],[4]]]],
      ['accident-axa',[['2027-02-09',[1,2,1],[1]]]],
      ['home-onedegree',[['2026-12-31',[39,15,16,12,39,15,16,12],[39,15,16,12]]]],
      ['pet-fwd',[['2026-12-31',[24,9,3],[24,3]]]],
    ]) {
      await time(changes[0][0]+'T15:59:59Z');
      await visit('/product/'+id);
      for (const [date,before,after] of changes) {
        await time(date+'T15:59:59Z');
        await check(before);
        await time(date+'T16:00:00Z');
        await check(after);
      }
    }
  });
  await scenario('partial scores, separate pet and helper scenarios',async(p,visit)=>{
    await visit('/category/home');
    for (const name of ['自住業主','出租業主','養寵物','聘請家傭']) {
      await p.getByRole('button',{name:new RegExp(name)}).first().click();
      const rank=p.getByRole('region',{name:'家居情境排行方法'});
      await rank.waitFor();
      const label=await rank.innerText();
      assert.match(label,/款有可計分資料/);
      if(label.includes('款部分待核'))assert.match(label,/待核唔代表不保/);
    }
  },838);
  await scenario('favourite bulk action excludes unknown and duplicate records before taking first three',async(p,visit)=>{
    const questionable=['pet-allianz','topup-bowtie-combat'];
    const eligible=['travel-axa','travel-hsbc','travel-msig'];
    await p.addInitScript(ids=>localStorage.setItem('hk_insure_favorites',JSON.stringify(ids)),[...questionable,...eligible]);
    await visit('/favorites');
    for(const id of questionable) {
      const card=p.locator('article').filter({has:p.locator('a[href="/product/'+id+'"]')});
      await card.first().waitFor();
      assert.equal(await card.getByRole('button',{name:'加入比較',exact:true}).count(),0);
    }
    await p.getByRole('button',{name:/一鍵加入比較/}).click();
    const selected=await p.evaluate(()=>JSON.parse(localStorage.getItem('ic-compare-tray')));
    assert.deepEqual([...selected].sort(),[...eligible].sort());
    await visit('/compare?ids=pet-allianz,topup-bowtie-combat');
    await p.getByText(/身份待核或重複記錄，只供翻查舊資料/).first().waitFor();
  },1440);
  await scenario('agency links are not automatically called official citations',async(p,visit)=>{
    for(const id of ['domestic-helper-generali','travel-cntaiping','motor-china-taiping']) {
      await visit('/product/'+id);
      await p.locator('main [aria-label*="條資料出處"]').first().waitFor({state:'attached'});
      assert.equal(await p.locator('main [aria-label*="條官方出處"]').count(),0);
    }
  });
  await scenario('temporary research note is disclosed and gone after reload',async(p,visit)=>{
    await visit('/guides#family');
    const f=p.locator('#family');
    await f.getByText(/重新整理或離開就會清除/).waitFor();
    const note=f.locator('textarea').first();
    await note.fill('test-note-clear-r25');
    await p.reload();
    await note.waitFor();
    assert.equal(await note.inputValue(),'');
    assert.equal(await p.evaluate(()=>[localStorage,sessionStorage].some(s=>JSON.stringify(s).includes('test-note-clear-r25'))),false);
  });
}finally{await browser.close()}
assert.deepEqual(failures,[]);
