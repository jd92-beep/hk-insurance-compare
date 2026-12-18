import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const base = process.env.REVIEW_URL || "http://127.0.0.1:5127";
const browser = await chromium.launch();
const cases = [
  ["租客", 13], ["自住業主", 13], ["出租業主", 7],
  ["養寵物", 9], ["聘請家傭", 9], ["漏水／爆水管", 8],
];

try {
  for (const width of [2026, 838, 390]) {
    const page = await browser.newPage({viewport: {width, height: 1100}, reducedMotion: "reduce"});
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.setDefaultTimeout(15000);
    const button = name => page.getByRole("button",{name,exact:true});
    const go = async path => {
      await page.goto(base + path);
      await page.evaluate(() => document.fonts.ready);
    };
    const noOverflow = async () => assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, page.url());

    await go("/");
    const medical = page.locator('#example [data-benefit="medical"]');
    await medical.waitFor();
    await page.evaluate(() => document.fonts.ready);
    const tiers = await medical.locator("tr").evaluateAll(rows => rows.map(row =>
      [...row.querySelectorAll("[data-plan-limit] strong")].map(e => e.getBoundingClientRect().top)));
    assert.deepEqual(tiers.slice(1,4).map(t => t.length),[3,3,2]);
    for (const row of tiers.slice(1,4)) assert.ok(Math.max(...row) - Math.min(...row) < 1);
    const quoteLinks = await page.locator('#example a[aria-label*="官網報價"]').evaluateAll(links => links.map(a => a.hostname));
    assert.deepEqual(quoteLinks,["www.fwd.com.hk","www.bluecross.com.hk","www.hangseng.com"]);
    await noOverflow();

    await go("/category/home?scenario=pets-helpers");
    const summary = page.getByRole("region",{name:"家居情境排行方法"});
    await summary.waitFor();
    assert.equal(await button("養寵物").getAttribute("aria-pressed"),"true");
    const menu = page.getByRole("region",{name:"摘要檢索情境快捷鍵"});
    assert.equal(await menu.getByRole("button").count(),6);
    for (const [name,count] of cases) {
      await button(name).click();
      await summary.getByText(new RegExp("^"+count+" 款有可計分資料")).waitFor();
      assert.equal(await menu.locator('[aria-pressed="true"]').count(),1);
      const reasons = summary.locator("details").first();
      await reasons.locator("summary").press("Enter");
      await reasons.locator("li").first().waitFor();
      assert.equal(await reasons.locator("li").count(),15-count);
      await reasons.locator("summary").press("Enter");
    }
    await button("養寵物").click();
    await summary.getByText(/並列首位/).waitFor();
    const evidence = page.locator("details").filter({has:page.getByText("睇條款、分數同來源",{exact:true})}).first();
    await evidence.locator("summary").press("Enter");
    await evidence.locator("a").first().waitFor();
    await button("表格").click();
    await page.locator("table").getByText(/第 1 位/).first().waitFor();
    await noOverflow();

    await go("/category/travel");
    await button("項目排名").click();
    await page.getByText("摘要配對排名",{exact:true}).waitFor();
    await page.locator("summary").filter({hasText:"摘要符合"}).first().click();
    await page.getByText("未確認或有限制：",{exact:true}).first().waitFor();
    await button("項目排名").click();
    await page.getByText("摘要配對排名",{exact:true}).waitFor({state:"detached"});
    await noOverflow();

    await go("/compare?ids=travel-blue-cross%2Ctravel-axa%2Ctravel-msig");
    const schedule = page.locator("[data-plan-schedule]");
    await schedule.nth(2).waitFor();
    await page.evaluate(() => document.fonts.ready);
    assert.deepEqual(await schedule.locator("dd").allTextContents(),
      [462,248,580,456,292,180,411,308,237].map(n => "HK$"+n));
    assert.equal(await schedule.locator('a[aria-label*="官網報價"]').count(),3);
    assert.equal(await page.getByText("保障項目只睇文字差異").count(),0);
    const body = await page.locator("main").innerText();
    const positions = ["計劃級別及參考保費","海外醫療及門診費用","咩情況唔保","比較須知"].map(t => body.indexOf(t));
    assert.ok(positions.every((n,i) => n >= 0 && (!i || n>positions[i-1])), JSON.stringify(positions));
    assert.equal(await page.locator('main a[href*="kind=coverage"]').count() >= 75,true);
    if (width > 900) {
      const y = await schedule.evaluateAll(cols => cols.map(c => [...c.querySelectorAll("dd")].map(el => el.getBoundingClientRect().top)));
      for (const col of y) assert.ok(col.every((top,i) => Math.abs(top-y[0][i])<1));
    }
    if (width < 900) await page.locator("summary").filter({hasText:"縮短 / 提早結束旅程"}).click();
    const curtailment = page.locator('[data-benefit="curtailment"]');
    const rows = await curtailment.locator("[data-benefit-tier]").evaluateAll(nodes => nodes.map(el =>
      [el.querySelector("dt").textContent, el.querySelector("dd").textContent.trim(), el.getBoundingClientRect().y]));
    assert.equal(rows.length,9);
    const blue = rows.filter(row => ["尊尚","智選","郵輪"].includes(row[0]));
    assert.deepEqual(blue.map(row => row[1]),["HK$50,000","HK$30,000","HK$80,000"]);
    assert.ok(blue[0][2] < blue[1][2] && blue[1][2] < blue[2][2]);
    if (width > 900) {
      for (const [i, row] of rows.entries()) assert.ok(Math.abs(row[2] - blue[Math.floor(i/3)][2]) < 1);
      for (const key of ["medical","trip-delay","baggage","cancellation"]) {
        const y = await page.locator('tbody[data-benefit="' + key + '"] tr').evaluateAll(lines =>
          lines.slice(0,3).map(line => [...line.querySelectorAll("dl dd:first-of-type")].map(v => v.getBoundingClientRect().top)));
        for (const r of y) assert.ok(r.length === 3 && Math.max(...r)-Math.min(...r)<1, key+" "+JSON.stringify(y));
      }
    }
    assert.match((await curtailment.first().innerText()), /共同限額/);
    await noOverflow();

    await go("/documents?product=travel-blue-cross&kind=coverage&entry=1&ref=7afe119038eb0bd5");
    const status = page.locator("[data-pdf-match-status]").getByText("已定位保障項目標題",{exact:true});
    for (const zoom of [100,125]) {
      if (zoom === 125) await button("放大 PDF").click();
      await status.waitFor();
      const bounds = await page.locator("[data-pdf-highlight]").evaluateAll(boxes => boxes.map(e => {
        const width = e.parentElement.parentElement.querySelector("canvas").getBoundingClientRect().width;
        return [parseFloat(e.style.left)/width,(parseFloat(e.style.left)+parseFloat(e.style.width))/width];
      }));
      assert.equal(bounds.length,2);
      assert.ok(bounds.every(([x,right]) => x > 0.08 && right < 0.21));
    }
    assert.deepEqual(errors,[]);
    console.log("PASS", width, "aligned quotes, six rankings, source links, comparison order, PDF title");
    await page.close();
  }
} finally {
  await browser.close();
}
