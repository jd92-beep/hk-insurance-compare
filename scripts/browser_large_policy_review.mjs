/** Regression: cold documents loads, large certificate lists and linked qualifications.
 * Run against a local build with PLAYWRIGHT_MODULE and AUDIT_BASE_URL. */
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const base = process.env.AUDIT_BASE_URL || "http://127.0.0.1:4173";
const out = process.env.AUDIT_DIR || "browser-evidence";
await mkdir(out, { recursive: true });
const data = JSON.parse(await readFile("public/data/insurance-data.json", "utf8"));
const p = data.products.find(item => item.id === "medical-fwd");
const level = "F00067-02-000-03";
const second = "F00067-08-000-03";
const target = p.citations.find(c => c.claim_summary.includes(level) && c.claim_summary.endsWith("首90日限制"));
const count = p.coverage.filter(c => c.item.includes(level)).length;
const browser = await chromium.launch();
const checks = [];
try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: {width, height: 920}, reducedMotion: "reduce" });
    const errors = [];
    const result = {width, errors};
    checks.push(result);
    page.on("pageerror", error => errors.push(error.message));
    const fit = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    try {
      await page.goto(base + "/product/" + p.id);
      const benefits = page.locator("#pd-coverage");
      const search = benefits.getByPlaceholder("保障項目、金額或認可編號");
      const items = benefits.locator("button[title*='內置抽屜']");
      await search.waitFor();
      assert.ok(await items.count() < p.coverage.length);
      await search.fill(level.toLowerCase());
      assert.equal(await items.count(), count);
      await search.fill("不存在的項目 xyz");
      await benefits.getByText("搵唔到相符項目", {exact:false}).waitFor();
      await search.fill("每年保障限額");
      const select = benefits.locator("select");
      await select.selectOption(level);
      assert.equal(await items.count(), 1);
      assert.match(await benefits.locator("li").innerText(), /18,000,000/);
      assert.doesNotMatch(await benefits.locator("li").innerText(), /45,000,000/);
      await select.selectOption(second);
      assert.match(await benefits.locator("li").innerText(), /45,000,000/);
      await select.selectOption(level);
      await search.fill("指定危疾豁免自付費");
      assert.equal(await items.count(), 1);
      await fit();
      await items.first().click();
      const drawer = page.getByRole("dialog");
      await drawer.locator("[data-pdf-highlight]").first().waitFor();
      assert.match(await drawer.innerText(), /已察覺或理應察覺/);
      const inline = benefits.locator("a").filter({hasText:"首90日限制"});
      const link = await inline.getAttribute("href");
      assert.equal(await drawer.locator("a").filter({hasText:"首90日限制"}).getAttribute("href"), link);
      await page.keyboard.press("Escape");
      await drawer.waitFor({ state:"hidden" });
      await inline.click();
      await page.waitForURL(base + link);
      const viewer = page.locator('[aria-label="原文查閱"]');
      const matches = viewer.locator("[data-pdf-highlight]");
      await matches.first().waitFor();
      assert.equal(await viewer.locator("h2").textContent(), target.claim_summary);
      assert.ok(await viewer.locator('canvas[aria-label="PDF 第 ' + target.page + ' 頁"]').count());
      await fit();
      result.link = link;
      // Do not allow the full catalogue to arrive until the route is rendering.
      let release;
      const gate = new Promise(resolve => { release = resolve; });
      await page.route("**/data/insurance-data.json", async route => {await gate; await route.continue();});
      try {
        await page.reload({ waitUntil: "domcontentloaded" });
        await page.getByText("正在載入文件目錄…").waitFor();
      } finally { release(); }
      await matches.first().waitFor();
      assert.equal(await viewer.locator("h2").textContent(), target.claim_summary);
      const current = page.locator('[data-tour="entries"] [aria-current="true"]');
      assert.equal(await current.getAttribute("value"), new URL(link, base).searchParams.get("ref"));
      result.coldLoadMarks = await matches.count();
      await page.waitForFunction(() => {
        const b = document.querySelector("[data-pdf-highlight]")?.getBoundingClientRect();
        return b && b.bottom > 62 && b.top < innerHeight;
      });
      await page.screenshot({ path:out + "/" + width + "-large-policy.png" });
      await viewer.locator("details summary").first().click();
      assert.match((await viewer.locator("blockquote").innerText()).normalize("NFKC"), /九十\(90\)日內/);
      await viewer.locator("details summary").first().click();
      const query = page.getByRole("searchbox", {name:"搜尋此產品的原文"});
      await query.fill("找不到的文字 xyz");
      await page.getByText("搵唔到相符項目", {exact:false}).waitFor();
      await query.fill(level);
      assert.equal(await current.count(), 1);
      await query.fill("");
      assert.equal(await current.count(), 1);
      await fit();
      await page.unroute("**/data/insurance-data.json");
      const stale = new URL(link, base);
      stale.searchParams.set("ref", "changed");
      await page.goto(stale.href);
      await viewer.getByRole("alert").filter({hasText:"引用內容已經改變"}).waitFor();
      assert.equal(await matches.count(), 0);
      await page.goto(base + "/documents?product=not-a-real-policy");
      await viewer.getByRole("alert").filter({hasText:"搵唔到連結指定嘅產品"}).waitFor();
      assert.equal(await viewer.locator("canvas").count(), 0);
      assert.equal(await page.locator("#document-insurer").inputValue(), "");
      assert.equal(await page.locator("[data-tour=entries] button").count(), 0);
      await page.goto(base + "/product/" + p.id);
      const citations = page.locator("#pd-citations");
      await citations.getByRole("button",{name:/顯示全部.*條出處/}).click();
      await citations.getByRole("searchbox").fill(target.claim_summary);
      const foot = citations.locator("article a");
      assert.equal(await foot.count(), 1);
      assert.equal(await foot.getAttribute("href"), link);
      await fit();
      assert.deepEqual(errors, []);
      result.ok = true;
    } catch (e) {
      await page.screenshot({ path:out + "/" + width + "-large-policy-failed.png" });
      errors.push(String(e));
      throw e;
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
  await writeFile(out + "/large-policy.json", JSON.stringify(checks,null,2) + "\n");
  console.log(checks);
}
