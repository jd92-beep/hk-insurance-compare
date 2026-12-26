import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const base = process.env.AUDIT_BASE_URL || "http://127.0.0.1:4173";
const topics = ["外地病咗，要睇醫生", "班機延誤，打亂行程", "寄艙行李唔見咗", "出發前要取消行程", "滑雪受傷，要人救援", "租車撞花，要畀自負額"];
const browser = await chromium.launch();
try {
  for (const width of [1440, 390]) {
    const context = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 }, reducedMotion: "reduce", hasTouch: width < 500 });
    try {
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      const checkbox = name => page.getByRole("checkbox", { name, exact: true });
      const button = name => page.getByRole("button", { name, exact: true });
      await page.goto(base + "/");
      await page.getByRole("link", { name: "我就快去旅行", exact: true }).click();
      await checkbox(topics[0]).focus();
      await page.keyboard.press("Space");
      assert(await checkbox(topics[0]).isChecked());
      for (const name of topics.slice(1)) await checkbox(name).check();
      await checkbox("海外醫療一定要有").check();
      await checkbox("滑雪一定要有").check();
      await button("比較呢 6 項保障").click();
      const shortlist = page.getByRole("region", { name: "值得比較嘅旅保計劃" });
      const topic = shortlist.getByRole("combobox", { name: "切換比較項目" });
      assert.equal(await topic.inputValue(), "medical");
      await topic.selectOption("delay");
      const firstSummary = shortlist.locator("article p").first();
      await firstSummary.waitFor();
      assert(await firstSummary.evaluate(el => el.getBoundingClientRect().top >= 0 && el.getBoundingClientRect().bottom <= innerHeight));
      assert(await shortlist.getByText("要核對：", { exact: true }).isVisible());
      assert.equal(await shortlist.locator("article").count(), 2);
      const row = page.locator('dl[aria-label="關心嘅保障"]').first();
      await row.waitFor();
      assert.equal(await row.locator("dt").count(), 6);
      assert.equal(new URL(page.url()).searchParams.get("must"), "medical,ski");
      await page.goBack();
      await button("比較呢 6 項保障").waitFor();
      assert(await checkbox("滑雪一定要有").isChecked());
      await checkbox(topics[4]).uncheck();
      assert.equal(await checkbox("滑雪一定要有").count(), 0);
      await page.getByText("旅程類型、地區及保費排序（選填）", { exact: true }).click();
      await checkbox("先睇較低參考保費").check();
      await button("比較呢 5 項保障").click();
      await button("單次旅程").click();
      // The current tariff is seven days. Do not mix in the separately scoped Asia-only basis.
      const asiaOnly = page.getByRole("region", { name: "單次7日亞洲個人參考保費", exact: true });
      const week = page.getByRole("region", { name: "7 日旅程參考保費", exact: true });
      await asiaOnly.locator('article a[href^="/product/travel-msig?"]').first().waitFor();
      await week.locator('article a[href^="/product/travel-zurich?"]').first().waitFor();
      assert.equal(await week.locator('article a[href^="/product/travel-msig?"]').count(), 0);
      assert.equal(await asiaOnly.locator('article a[href^="/product/travel-zurich?"]').count(), 0);
      assert.equal(new URL(page.url()).searchParams.get("trip"), "single");
      await page.reload();
      // Each card is a tier, but the comparison tray must receive two distinct products.
      const expected = ["travel-asia-insurance", "travel-blue-cross"];
      for (const id of expected) {
        const cards = week.locator("article").filter({ has: page.locator(`a[href^="/product/${id}?"]`) });
        await cards.first().getByRole("button", { name: "比較整款產品", exact: true }).click();
        assert.equal(await cards.getByRole("button", { name: "已加入整款產品", exact: true }).count(), await cards.count());
        assert.equal(await asiaOnly.locator(`a[href^="/product/${id}?"]`).count(), 0);
      }
      await page.getByRole("button", { name: /開始比較（2\// }).click();
      const compare = page.getByRole("region", { name: "優先比較嘅旅保項目" });
      await compare.waitFor();
      assert.equal(await compare.getByRole("heading", { level: 3 }).count(), 5);
      await page.waitForURL(url => url.searchParams.get("ids")?.split(",").length === 2);
      assert.deepEqual(new URL(page.url()).searchParams.get("ids").split(",").sort(), expected);
      assert.equal(new URL(page.url()).searchParams.get("must"), "medical");
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      assert.deepEqual(errors, []);
      console.log(width, "travel multi-select, keyboard, history, same-basis prices and comparison passed");
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
