import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const base = process.env.REVIEW_URL || "http://127.0.0.1:5127";
const themes = ["harbour", "street", "neon", "lantau"];
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, reducedMotion: "no-preference" });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const now = Date.now();
  await page.clock.install({ time: now });
  await page.clock.pauseAt(now + 1000);
  await page.goto(base);
  const hero = page.locator(".harbour-cover");
  const active = hero.locator('.postcard[data-current="true"]');
  const toggle = hero.locator("[data-theme-toggle]");
  const choice = name => hero.locator('[data-theme-choice="' + name + '"]');
  // Advance through the lazy route’s Suspense fallback without losing the autoplay boundary.
  const playing = page.locator('.harbour-cover[data-playing="true"]');
  for (let n = 0; n < 200 && !(await playing.isVisible()); n++) await page.clock.runFor(50);
  assert(await playing.isVisible(), "Hero did not start playing");
  await page.evaluate(() => document.fonts.ready);
  const layout = () => hero.locator("h1, .harbour-search").evaluateAll(nodes => nodes.map(el => {
    const { x, y, width, height } = el.getBoundingClientRect();
    return [x, y, width, height];
  }));
  const initialLayout = await layout();
  assert.equal(initialLayout.length, 2);
  async function check(name) {
    await hero.locator('.postcard[data-place="' + name + '"][data-current="true"]').waitFor({ timeout: 5000 });
    assert.equal(await hero.getAttribute("data-theme"), name);
    assert.equal(await choice(name).getAttribute("aria-pressed"), "true");
    assert.deepEqual(await layout(), initialLayout, "Title or search shifted on " + name);
  }
  async function advance(from, to, duration) {
    await page.clock.fastForward(duration - 100);
    await check(from);
    await page.clock.fastForward(100);
    await check(to);
  }

  await check("harbour");
  await advance("harbour", "street", 20_000);
  await advance("street", "neon", 10_000);
  await advance("neon", "lantau", 10_000);
  await advance("lantau", "harbour", 10_000);
  await page.clock.fastForward(8500);
  await page.keyboard.press("Shift");
  await advance("harbour", "street", 20_000);
  await toggle.click();
  await page.locator('.harbour-cover[data-playing="false"]').waitFor();
  await page.clock.fastForward(35_000);
  await check("street");
  await choice("lantau").click();
  await page.clock.fastForward(25_000);
  await check("lantau");
  await toggle.click();
  await playing.waitFor();
  await advance("lantau", "harbour", 10_000);

  // Let real frames and CSS transitions finish before measuring the visible artwork.
  await page.clock.resume();
  async function positions(x) {
    await page.mouse.move(x, 380);
    return active.evaluate(async card => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return [".postcard-sky", ".postcard-main"].map(selector => {
        const plane = card.querySelector(selector);
        if (!plane.naturalWidth) throw Error("Missing image: " + selector);
        const { left, right, top, bottom } = plane.getBoundingClientRect();
        if (right <= 0 || bottom <= 0 || top >= innerHeight || left >= innerWidth) throw Error("Offscreen: " + selector);
        return left;
      });
    });
  }
  for (const theme of themes) {
    await choice(theme).click();
    await check(theme);
    await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('.harbour-cover .postcard[data-current="true"]')).opacity) > 0.98);
    const before = await positions(150);
    const after = await positions(1290);
    const dx = after.map((x, i) => x - before[i]);
    assert(dx.every(x => Math.abs(x) > 1) && Math.abs(dx[0] - dx[1]) > 1, theme + " lacks independent depth: " + dx);
    await check(theme);
  }

  await page.emulateMedia({ reducedMotion: "reduce" });
  await toggle.waitFor({ state: "hidden" });
  await choice("street").click();
  await check("street");
  assert.deepEqual(await positions(150), await positions(1290), "Reduced motion should freeze the layers");
  await page.clock.fastForward(35_000);
  await check("street");
  assert.deepEqual(errors, []);
  console.log("PASS: four themes, 20s idle, 10s cycle, input reset, pause/resume, stable layout, independent depth and reduced motion");
} finally {
  await browser.close();
}
