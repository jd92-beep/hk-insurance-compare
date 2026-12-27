import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const base = process.env.REVIEW_URL || "http://127.0.0.1:5127";
const browser = await chromium.launch();
const cases = [
  ["租客", 14], ["自住業主", 14], ["出租業主", 9],
  ["養寵物", 10], ["聘請家傭", 10], ["漏水／爆水管", 12],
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
    const quoteLinks = await page.locator('#example a[aria-label*="渠道頁面"]').evaluateAll(links => links.map(a => a.hostname));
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
      // Exclude the two archived records, as the default listing does.
      const unscored = 14 - count;
      const reasons = summary.locator("details").filter({hasText:/點解有 \d+ 款未計分/});
      assert.match(await summary.getByRole("status").innerText(), new RegExp(unscored + " 款未計分$"));
      assert.equal(await reasons.count(), unscored ? 1 : 0);
      if (!unscored) continue;
      await reasons.locator("summary").press("Enter");
      await reasons.locator("li").first().waitFor();
      assert.equal(await reasons.locator("li").count(),unscored);
      await reasons.locator("summary").press("Enter");
    }
    await button("聘請家傭").click();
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
    const schedule = page.locator("[data-plan-schedule]:visible");
    await schedule.nth(2).waitFor();
    await page.evaluate(() => document.fonts.ready);
    // Tariff, direct and annual examples now keep their distinct assumptions.
    const prices = async id => page.locator(`[data-plan-schedule="${id}"]:visible`).innerText();
    assert.match(await prices("travel-blue-cross"), /尊尚\s*HK\$462\s*智選\s*HK\$248\s*郵輪\s*HK\$580/);
    assert.match(await prices("travel-axa"), /直銷單次[\s\S]*HK\$456[\s\S]*HK\$292[\s\S]*HK\$180[\s\S]*直銷全年[\s\S]*HK\$2,936/);
    assert.match(await prices("travel-msig"), /單次7日亞洲個人[\s\S]*HK\$411[\s\S]*HK\$308[\s\S]*HK\$237[\s\S]*全年全球個人[\s\S]*HK\$2,426/);
    assert.equal(await schedule.locator('a[aria-label*="渠道頁面"]').count(),3);
    assert.equal(await page.getByText("保障項目只睇文字差異").count(),0);
    const body = await page.locator("main").innerText();
    const positions = ["計劃級別及參考保費","醫療相關摘要","咩情況唔保","比較須知"].map(t => body.indexOf(t));
    assert.ok(positions.every((n,i) => n >= 0 && (!i || n>positions[i-1])), JSON.stringify(positions));
    assert.equal(await page.locator('main a[href*="kind=coverage"]').count() >= 75,true);
    if (width > 900) {
      const positions = await schedule.evaluateAll(cols => cols.map(c => [...c.querySelectorAll("dl > div:has(dt):has(dd), tr:has(td)")].map(row =>
        [...row.querySelectorAll("dt,dd,th,td")].map(e=>{
          const {top, height} = e.getBoundingClientRect();
          return top + height/2;
        }))));
      for (const col of positions) {
        assert.ok(col.length >= 3);
        for (const line of col) assert.ok(line.length >= 2 && Math.max(...line)-Math.min(...line) < 3, JSON.stringify(line));
      }
    }
    if (width < 900) await page.locator("summary").filter({hasText:"縮短 / 提早結束旅程"}).click();
    const curtailment = page.locator('[data-benefit="curtailment"]');
    const rows = await curtailment.locator("[data-benefit-tier]").evaluateAll(nodes => nodes.map(el =>
      [el.querySelector("dt").textContent, el.querySelector("dd").textContent.trim(), el.getBoundingClientRect().y]));
    assert.equal(rows.length,14);
    assert.equal(rows.filter(row=>row[0].startsWith("香港寬頻 · ")).length,2);
    assert.equal(rows.filter(row=>row[0].startsWith("全年 · ")).length,3);
    const blue = rows.filter(row => ["尊尚","智選","郵輪"].includes(row[0]));
    assert.deepEqual(blue.map(row => row[1]),["HK$50,000","HK$30,000","HK$80,000"]);
    assert.ok(blue[0][2] < blue[1][2] && blue[1][2] < blue[2][2]);
    if (width > 900) {
      for (const [i, row] of rows.slice(0,9).entries()) assert.ok(Math.abs(row[2] - blue[Math.floor(i/3)][2]) < 1);
      for (const key of ["medical","trip-delay","baggage","cancellation"]) {
        const y = await page.locator('tbody[data-benefit="' + key + '"] tr').evaluateAll(lines =>
          lines.slice(0,3).map(line => [...line.querySelectorAll("dl dd:first-of-type")].map(v => v.getBoundingClientRect().top)));
        for (const r of y) assert.ok(r.length === 3 && Math.max(...r)-Math.min(...r)<1, key+" "+JSON.stringify(y));
      }
    }
    assert.match((await curtailment.first().innerText()), /共同限額/);
    await noOverflow();

    await go("/documents?product=travel-blue-cross&kind=coverage&entry=1&ref=7afe119038eb0bd5");
    await page.getByRole("status").filter({hasText:"舊連結嘅摘要已補回郵輪計劃"}).waitFor();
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
