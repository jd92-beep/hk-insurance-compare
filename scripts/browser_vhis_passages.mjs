/** Follow an AXA clause from a selected plan through to the same PDF passage.
 * Run with PLAYWRIGHT_MODULE and AUDIT_BASE_URL against a local public build. */
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { readFile } from "node:fs/promises";

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const base = process.env.AUDIT_BASE_URL || "http://127.0.0.1:4173";
const data = JSON.parse(await readFile("public/data/insurance-data.json", "utf8"));
const product = data.products.find(p => p.id === "medical-axa");
const browser = await chromium.launch({ headless: true });
try {
  for (const width of [390, 838, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(base + "/product/medical-axa?tier=f00034");
    const terms = page.locator("#pd-terms");
    await terms.locator("li > button").first().waitFor();
    const headings = await terms.locator("li > button").allTextContents();
    assert.equal(headings.filter(text => text.includes("55歲及其後每隔5歲")).length, 16);
    const claim = terms.locator("li").filter({ hasText: "搬到原非急症保障地域以外" }).first();
    const group = claim.getByRole("list", {name: "按完整認可編號核對補充原文"});
    await claim.locator("summary").click();
    await group.waitFor();
    assert.ok(await group.evaluate(el => {
      for (let node = el; node; node = node.parentElement) {
        if (getComputedStyle(node).opacity === "0") return false;
      }
      return el.scrollWidth <= el.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1;
    }));
    const links = group.getByRole("link");
    assert.equal(await links.count(), 53);
    assert.equal(await group.locator(":scope > li").count(), 18);
    const target = links.last();
    const url = new URL(await target.getAttribute("href"), base);
    const source = product.citations[Number(url.searchParams.get("entry"))];
    assert.match(source.document, /F00034-18-000-05/);
    assert.match(source.claim_summary, /搬到原非急症保障地域以外/);
    assert.ok((await target.getAttribute("aria-label")).includes(source.document + "，第" + source.page + "頁"));
    await target.click();
    await page.waitForURL(url.href);
    const excerpt = page.locator("[data-local-pdf-excerpt] mark");
    await excerpt.first().waitFor();
    const normalize = value => value.normalize("NFKC").replace(/[\s\u00ad]/gu, "");
    const passage = normalize((await excerpt.allTextContents()).join(""));
    assert.ok(passage && normalize(source.quote).includes(passage));
    const official = product.source_urls.find(u => u.includes("F00034-18-000-05-PlanDoc-c.pdf"));
    assert.ok(official);
    assert.ok(await page.locator("a[href]").evaluateAll((as, href) => as.some(a => a.href === href),
      official.split("#")[0] + "#page=" + source.page));
    assert.deepEqual(errors, []);
    console.log(width + "px: verified all 18 qualifying certificates, 53 supplements and the last passage");
    await page.close();
  }
} finally {
  await browser.close();
}
