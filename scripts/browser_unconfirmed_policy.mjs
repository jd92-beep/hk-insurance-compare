// Unknown policy identities can still be opened from old bookmarks. No other
// product's price, link or excerpt may be substituted, even via an obsolete ref.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const base = new URL(process.env.REVIEW_URL || "http://127.0.0.1:4173").origin;
const data = JSON.parse(readFileSync("public/data/insurance-data.json", "utf8"));
const requested = new Set(process.argv.slice(2));
const products = data.products.filter(p => p.identity_unconfirmed && p.record_status === "unverified" &&
  !p.source_urls.length && (!requested.size || requested.has(p.id)));
if (requested.size) assert.equal(products.length, requested.size, "Expected only unconfirmed, unsourced records");

const browser = await chromium.launch();
try {
  for (const width of [390, 838, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 946 }, reducedMotion: "reduce" });
    await page.route("**/*", route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    const main = page.getByRole("main");
    for (const { id, product_name_zh: name } of products) {
      for (const path of ["/product/" + id, "/compare?ids=" + id, "/documents?product=" + id,
        "/documents?product=" + id + "&kind=coverage&entry=0&ref=0000000000000000"]) {
        const label = width + " " + path;
        const response = await page.goto(base + path, { waitUntil: "domcontentloaded" });
        assert.equal(response.status(), 200, label);
        await main.getByText(name, { exact: false }).first().waitFor({ state: "attached" });
        if (path.startsWith("/documents")) {
          await main.locator("[data-unconfirmed-policy]").waitFor();
          assert.doesNotMatch(await main.innerText(), /自動選中唯一產品|僅有此綜合計劃|引用內容已經改變/, label);
        }
        if (path.startsWith("/compare") && width === 390) {
          await main.getByRole("link", { name: "查看待核原因" }).waitFor();
          assert.doesNotMatch(await main.innerText(), /新投保費保費|核對完整條款及來源/, label);
        }
        assert.match(await main.innerText(), /待核/, label);
        const wrongTargets = main.locator('a[href^="https:"], a[href*="&ref="], [data-pdf-highlight], [data-plan-schedule]');
        assert.equal(await wrongTargets.count(), 0, label);
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), label);
      }
    }
    assert.deepEqual(errors, []);
    console.log(width, products.length, "unconfirmed records checked");
    await page.close();
  }
} finally {
  await browser.close();
}
