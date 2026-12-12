import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const base = process.env.REVIEW_URL || "http://127.0.0.1:5127";
const labels = {
  harbour: "維港晨跑", street: "灣仔揀鮮果", neon: "旺角夜籃", lantau: "昂坪太極", "sai-kung": "西貢划艇",
};
const themes = Object.keys(labels);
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
  for (let n = 0; n < 200 && !(await playing.isVisible()); n++) {
    await page.clock.runFor(50);
    // Module fetches and IntersectionObserver run on real time, not the test clock.
    if (!(await playing.isVisible())) await page.waitForTimeout(100);
  }
  assert(await playing.isVisible(), "Hero did not start playing");
  await page.evaluate(() => document.fonts.ready);
  const layout = () => hero.locator("h1, .harbour-search").evaluateAll(nodes => nodes.map(el => {
    const { x, y, width, height } = el.getBoundingClientRect();
    return [x, y, width, height];
  }));
  const initialLayout = await layout();
  assert.equal(initialLayout.length, 2);
  const choices = hero.locator("[data-theme-choice]");
  assert.deepEqual(await choices.evaluateAll(nodes => nodes.map(el => el.dataset.themeChoice)), themes);
  async function check(name) {
    await hero.locator('.postcard[data-place="' + name + '"][data-current="true"]').waitFor({ timeout: 5000 });
    assert.equal(await hero.getAttribute("data-theme"), name);
    assert.equal(await choice(name).getAttribute("aria-pressed"), "true");
    assert((await choice(name).getAttribute("aria-label"))?.includes(labels[name]), "Missing theme label: " + labels[name]);
    assert.deepEqual(await layout(), initialLayout, "Title or search shifted on " + name);
  }
  async function advance(from, to, duration) {
    await page.clock.fastForward(duration - 100);
    await check(from);
    await page.clock.fastForward(100);
    await check(to);
  }

  await check(themes[0]);
  for (const [i, from] of themes.entries()) {
    await advance(from, themes[(i + 1) % themes.length], i === 0 ? 20_000 : 10_000);
  }
  await page.clock.fastForward(8500);
  await page.keyboard.press("Shift");
  await advance(themes[0], themes[1], 20_000);
  await toggle.click();
  await page.locator('.harbour-cover[data-playing="false"]').waitFor();
  await page.clock.fastForward(35_000);
  await check(themes[1]);
  const last = themes.at(-1);
  await choice(last).click();
  await check(last);
  await page.clock.fastForward(25_000);
  await check(last);
  await toggle.click();
  await playing.waitFor();
  await advance(last, themes[0], 10_000);

  // Let real frames and CSS transitions finish before measuring the visible artwork.
  await page.clock.resume();
  async function positions(x) {
    await page.mouse.move(x, 380);
    return active.evaluate(async card => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return [".postcard-sky", ".postcard-main", ".postcard-near"].map(selector => {
        const plane = card.querySelector(selector);
        if (!plane?.naturalWidth) throw Error("Missing image: " + selector);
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
    await active.locator("img").evaluateAll(images => Promise.all(images.map(img => img.decode())));
    const before = await positions(150);
    const after = await positions(1290);
    const dx = after.map((x, i) => x - before[i]);
    assert(dx.every((x, i) => Math.abs(x) > 1 && dx.slice(0, i).every(y => Math.abs(x - y) > 1)),
      theme + " lacks independent depth: " + dx);
    await check(theme);
  }

  await choice(last).press("ArrowRight");
  await check("harbour");
  assert(await choice("harbour").evaluate(el => document.activeElement === el));
  await choice("harbour").press("ArrowLeft");
  await check(last);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await toggle.waitFor({ state: "hidden" });
  await choice("street").click();
  await check("street");
  assert.deepEqual(await positions(150), await positions(1290), "Reduced motion should freeze the layers");
  await page.clock.fastForward(35_000);
  await check("street");
  assert.deepEqual(errors, []);
  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await mobile.goto(base);
  const controls = mobile.locator(".postcard-tools button");
  await controls.first().waitFor();
  const targets = () => controls.evaluateAll(nodes => nodes.map(node => {
    const { x, y, width, height } = node.getBoundingClientRect();
    return [x, y, width, height];
  }));
  const initialTargets = await targets();
  assert.equal(initialTargets.length, themes.length + 1);
  assert(initialTargets.every(([, , w, h]) => w >= 48 && h >= 48));
  const stage = mobile.locator(".harbour-cover");
  const y = Math.round((await stage.boundingBox()).height - 65);
  const cdp = await mobile.context().newCDPSession(mobile);
  const touch = (type, x) => cdp.send("Input.dispatchTouchEvent", {
    type, touchPoints: x == null ? [] : [{ x, y }],
  });
  await touch("touchStart", 310);
  await touch("touchMove", 90);
  await mobile.waitForFunction(() => parseFloat(document.querySelector(".harbour-cover .harbour-scene").style.getPropertyValue("--look-x")) < 0);
  await touch("touchEnd");
  await mobile.locator('.harbour-cover[data-theme="street"]').waitFor();
  assert.deepEqual(await targets(), initialTargets, "Changing labels must not move touch targets");
  await touch("touchStart", 90);
  await touch("touchMove", 310);
  await touch("touchEnd");
  await mobile.locator('.harbour-cover[data-theme="harbour"]').waitFor();
  await mobile.close();
  console.log("PASS: touch parallax, swipe, 48px targets, keyboard arrows, five themes, 20s idle, 10s cycle, input reset, pause/resume, stable layout, independent depth and reduced motion");
} finally {
  await browser.close();
}
