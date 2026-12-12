import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { ACTIVITIES } from "../src/lib/landing-photos.ts";

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const base = process.env.REVIEW_URL || "http://127.0.0.1:5192";
const out = process.env.REVIEW_OUT_DIR || "artifacts/review-20261002/interactions";
await mkdir(out, { recursive: true });
const results = [];
const browser = await chromium.launch();
const categoryPaths = ACTIVITIES.map(a => "/category/" + a.category).sort();

// Measure rendered translations, not just changes to the input CSS variables.
async function positions(scene) {
  return scene.evaluate(async el => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return ["sky", "main", "near"].map(name => {
      const layer = el.querySelector(".postcard-" + name);
      const transform = getComputedStyle(layer).transform;
      const { m41, m42 } = new DOMMatrixReadOnly(transform === "none" ? undefined : transform);
      return [m41, m42];
    });
  });
}

function assertDepth(before, after) {
  const deltas = after.map(([x, y], i) => [x - before[i][0], y - before[i][1]]);
  assert(deltas.every(([x, y]) => Math.hypot(x, y) > 1), "All three layers should move");
  assert(deltas.every(([x, y], i) => deltas.slice(0, i).every(([u, v]) => Math.hypot(x - u, y - v) > 1)),
    "Layers must move independently");
  return deltas;
}

async function checkMotion(page, width, mobile) {
  const stage = page.locator(".harbour-cover .harbour-scene");
  const scene = stage.locator('.postcard[data-current="true"]');
  await scene.waitFor();
  assert.equal(await stage.getAttribute("aria-hidden"), "true");
  await scene.locator("img").evaluateAll(images => Promise.all(images.map(image => image.decode())));
  await page.waitForFunction(() => document.querySelector(".harbour-cover .harbour-scene").style.getPropertyValue("--pass"));
  await page.screenshot({ path: out + "/" + width + "-hero.png" });
  const start = await positions(scene);
  await page.mouse.move(width * 0.84, 280);
  const pointed = await positions(scene);
  const pointer = mobile ? "ignored on touch" : assertDepth(start, pointed);
  if (mobile) assert.deepEqual(pointed, start);
  await page.evaluate(() => window.scrollTo({ top: 160, behavior: "instant" }));
  const scroll = assertDepth(pointed, await positions(scene));
  await page.screenshot({ path: out + "/" + width + "-motion.png" });

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForFunction(() => !document.querySelector(".harbour-cover .harbour-scene").style.getPropertyValue("--pass"));
  const frozen = await positions(scene);
  assert.deepEqual(frozen, [[0, 0], [0, 0], [0, 0]]);
  await page.mouse.move(width * 0.12, 210);
  await page.evaluate(() => window.scrollTo({ top: 280, behavior: "instant" }));
  assert.deepEqual(await positions(scene), frozen);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  return { pointer, scroll, reducedMotion: "frozen" };
}

async function checkCategories(page, width, mobile) {
  const menu = page.getByRole("button", { name: mobile ? "開啟選單" : "展開保險類別" });
  await menu.click();
  const panel = page.getByRole("dialog");
  await panel.locator('a[href^="/category/"]').first().waitFor();
  assert.deepEqual(await panel.locator('a[href^="/category/"]').evaluateAll(links => links.map(a => a.pathname).sort()), categoryPaths);
  await page.keyboard.press("Escape");
  await panel.waitFor({ state: "hidden" });

  const categories = page.locator("#categories-grid");
  const rail = categories.locator(".category-rail");
  await categories.scrollIntoViewIfNeeded();
  const links = rail.getByRole("link");
  assert.equal(await links.count(), 11);
  assert.equal(new Set(categoryPaths).size, 11);
  assert.deepEqual(await links.evaluateAll(items => items.map(a => a.pathname).sort()), categoryPaths);
  const prev = categories.getByRole("button", { name: "上一個類別" });
  const next = categories.getByRole("button", { name: "下一個類別" });
  assert(await prev.isDisabled());
  await next.click();
  await categories.locator('[aria-label="上一個類別"]:enabled').waitFor();
  await prev.click();
  await categories.locator('[aria-label="上一個類別"]:disabled').waitFor();
  await categories.screenshot({ path: out + "/" + width + "-categories.png" });
  for (const { category, alt, photo } of ACTIVITIES) {
    const link = rail.locator('a[href="/category/' + category + '"]');
    await link.scrollIntoViewIfNeeded();
    assert((await link.getByRole("heading").innerText()).trim());
    const image = link.getByAltText(alt, { exact: true });
    assert.equal(await image.getAttribute("src"), photo);
    await image.evaluate(img => img.decode());
  }
  await categories.locator('[aria-label="下一個類別"]:disabled').waitFor();
  await rail.locator('a[href="/category/travel"]').click();
  await page.waitForURL("**/category/travel");
}

async function checkProducts(page, width) {
  const axa = page.locator("article").filter({ has: page.locator('a[href="/product/travel-axa"]') }).first();
  const barColor = () => axa.locator(".depth-z-bar").evaluate(el => getComputedStyle(el).backgroundColor);
  assert.equal(await axa.evaluate(el => el.style.getPropertyValue("--accent")), "#003789");
  assert.equal(await barColor(), "rgb(0, 55, 137)");
  await axa.getByRole("button", { name: /加入我的最愛/ }).click();
  await axa.getByRole("button", { name: "加入比較", exact: true }).click();
  await axa.getByRole("button", { name: "已加入比較", pressed: true }).waitFor();
  await page.goto(base + "/favorites");
  assert.equal(await barColor(), "rgb(0, 55, 137)");
  await page.reload();
  await axa.getByRole("button", { name: /從我的最愛移除/ }).waitFor();
  await page.goto(base + "/compare?ids=travel-axa,travel-msig");
  await page.getByRole("button", { name: "清空全部", exact: true }).waitFor();
  for (const id of ["travel-axa", "travel-msig"]) {
    await page.locator('main a[href="/product/' + id + '"]').first().waitFor();
  }
  await page.screenshot({ path: out + "/" + width + "-compare.png" });
}

async function checkImageFailure(page, width) {
  const failed = new Set();
  await page.route(/\/harbour\/.*\.webp(?:\?.*)?$/, route => {
    failed.add(new URL(route.request().url()).pathname);
    return route.abort();
  });
  await page.goto(base);
  const hero = page.locator(".harbour-cover");
  await hero.getByRole("heading", { level: 1 }).waitFor();
  await page.waitForFunction(() => [...document.querySelectorAll(".harbour-cover img")].every(i => i.complete && !i.naturalWidth));
  assert(failed.size >= 3, "Expected the backdrop, activity and foreground images to fail");
  await page.screenshot({ path: out + "/" + width + "-fallback.png" });
  await hero.getByRole("button", { name: /搜尋/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("combobox").fill("旅遊");
  await dialog.getByRole("option", { name: /旅遊保險/ }).first().click();
  await page.waitForURL("**/category/travel");
  await dialog.waitFor({ state: "hidden" });
  await page.locator('article a[href="/product/travel-axa"]').first().waitFor();
}

try {
  for (const width of [1440, 390]) {
    const mobile = width === 390;
    const context = await browser.newContext({ viewport: { width, height: mobile ? 844 : 960 }, hasTouch: mobile, reducedMotion: "no-preference" });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    try {
      await page.goto(base);
      const motion = await checkMotion(page, width, mobile);
      await checkCategories(page, width, mobile);
      await checkProducts(page, width);
      await checkImageFailure(page, width);
      assert.deepEqual(errors, []);
      results.push({ width, ...motion, categories: 11, menu: "passed", favorites: "persisted", compare: "rendered", consistentCardColor: true, searchWithoutImages: "passed", pass: true });
    } catch (error) {
      console.error(width, error);
      results.push({ width, pass: false, error: error.stack, errors });
      await page.screenshot({ path: out + "/" + width + "-failed.png" });
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
  await writeFile(out + "/results.json", JSON.stringify(results, null, 2));
}
console.log(JSON.stringify(results, null, 2));
if (results.some(r => !r.pass)) process.exitCode = 1;
