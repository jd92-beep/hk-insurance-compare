import { requiresPrivatePdf } from './helpers/pdf-test-scope.mjs';
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { comparableTiers, scopePlanText } from "../src/lib/plan-scope.ts";
import { extractItemPrice } from "../src/lib/price-sorting.ts";
import { premiumSample, sampleTitle, validPremiumSample } from "../src/lib/premium-sample.ts";
import { premiumSourceLinks } from "../src/lib/premium-source-links.ts";

const products = JSON.parse(readFileSync("public/data/insurance-data.json")).products;

test("Sun Life: SunPlus table footnote 3 is not a digit of the price or a quote for Term II", () => {
  const p = products.find(row => row.id === "life-sun-life");
  const tiers = comparableTiers(p);
  assert.deepEqual(tiers.map(t => extractItemPrice(p, t).numericPrice), [null, null, 198]);
  const [one, five, plus] = tiers;
  for (const t of [one, five]) {
    assert.equal(premiumSample(p, t.name), null);
    assert.match(extractItemPrice(p, t).priceDisplay, /顧問/);
  }
  const sample = premiumSample(p, plus.name);
  assert.equal(sample.rows.length, 1);
  const [row] = sample.rows;
  assert.equal(row.noAge, 198);
  assert.match(sample.conditions, /特選客戶/);
  const link = premiumSourceLinks(p, sample);
  assert.equal(link(row, "noAge").page, 6);
  assert.equal(link({ ...row, noAge: 1983 }, "noAge"), undefined);
  const benefits = t => p.coverage.map(c => scopePlanText(c.limit, t, tiers)?.text).filter(Boolean).join(" ");
  for (const t of [one, five]) {
    assert.match(benefits(t), /保障額100%/);
    assert.doesNotMatch(benefits(t), /5,000(?!\d).*恩恤|SunPass/);
  }
  assert.match(benefits(plus), /HK\$5,000/);
  assert.doesNotMatch(benefits(plus), /100%|600,000|80歲/);
  assert.equal(p.exclusions.filter(x => scopePlanText(x, plus, tiers, "term")).length, 5);
});

test("Sun Life: the cancer cap and premium cases stay with their labelled benefits", () => {
  const p = products.find(row => row.id === "critical-illness-sun-life");
  const tiers = comparableTiers(p);
  const rows = name => p.coverage.find(c => c.item === name);
  assert.match(rows("豐盛歲月癌症保障").limit, /25至50歲.*400,000/);
  assert.doesNotMatch(rows("特定癌症額外保障").limit, /400,000|50,000/);
  assert.match(rows("特定癌症額外保障").limit, /50%/);
  assert.deepEqual(tiers.map(t => p.coverage.filter(c => scopePlanText(c.limit, t, tiers)).length),
    [15, 15, 18, 9, 7, 7, 7]);
  for (const t of tiers) {
    const sample = premiumSample(p, t.name);
    if (!t.name.includes("尊尚")) {
      assert.equal(sample, null);
      continue;
    }
    assert.equal(sampleTitle(sample), "官方小冊子保費個案");
    assert.equal(validPremiumSample({ ...sample, method: "official-calculator" }, p.source_urls), false);
    assert.deepEqual(sample.rows.map(r => r.age30), [4696, 2408+1304, 4914, 2517+1392]);
    const link = premiumSourceLinks(p, sample);
    const hrefs = new Set();
    for (const r of sample.rows) {
      assert.ok(r.source.endsWith(r.plan.startsWith("男") ? "_M_TC.pdf" : "_F_TC.pdf"));
      assert.equal(link(r, "age30").page, 23);
      hrefs.add(link(r, "age30").href);
      assert.equal(r.age60, undefined);
    }
    assert.equal(hrefs.size, 4);
  }
});

test("Stand-by-you: stage, accident limits and 30/60 paid-period uncertainty survive tier selection", () => {
  const p = products.find(row => row.id === "accident-sun-life");
  const tiers = comparableTiers(p);
  const rates = [[1288, 1988, 2988], [2288, 3588, 5388], [4388, 6788, 10088], [6188, 9488, 14288]];
  for (const [i,t] of tiers.entries()) {
    const scoped = (s,k) => scopePlanText(s,t,tiers,k)?.text;
    const benefits = new Map(p.coverage.map(c => [c.item, scoped(c.limit,"coverage")]));
    assert.equal(benefits.size, 20);
    assert.match(benefits.get("樂齡｜骨折保障"), /71至80歲.*20%.*創傷表/);
    assert.match(benefits.get("手術後復康"), /豁免.*每日一次/);
    assert.match(benefits.get("非手術後復康分項"), new RegExp("每宗最多" + (i ? 10 : 8) + "次"));
    assert.match(benefits.get("樂齡｜深切治療現金"), /同一住院期間/);
    assert.match(benefits.get("醫療用品津貼"), /已獲意外住院現金/);
    const notes = scoped(p.premium_notes, "premium-note");
    assert.deepEqual(Array.from(notes.matchAll(/HK\$([\d,]+)/g), m => Number(m[1].replaceAll(",", ""))), rates[i]);
    assert.match(notes, /未明示年繳或月繳/);
    const sample = premiumSample(p, t.name);
    const [r] = sample.rows;
    assert.equal(sample.rows.length, 1);
    assert.equal(r.age30, rates[i][1]);
    assert.equal(r.age60, rates[i][1]);
    const link = premiumSourceLinks(p, sample);
    assert.equal(link(r, "age30").page, 11);
    assert.equal(link(r, "age30").href, link(r, "age60").href);
    assert.equal(link({ ...r, age60: rates[(i+1)%4][1] }, "age60"), undefined);
    assert.equal(extractItemPrice(p, t).numericPrice, null);
  }
});

test("Stand-by-you spread: repeated paint is one physical clause, not a licence to pick duplicate rows", { skip: requiresPrivatePdf }, async () => {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const { visiblePdfText } = await import("../src/lib/pdf-visible-text.ts");
  const { findQuoteHighlights } = await import("../src/lib/pdf-evidence.ts");
  const p = products.find(row => row.id === "accident-sun-life");
  const refs = p.citations.filter(c => c.page === 10 && c.url.includes("brochure-tc"));
  const task = getDocument({ data: new Uint8Array(readFileSync("public" + refs[0].url.split("#")[0])), verbosity: 0 });
  try {
    const pdf = await task.promise;
    const content = await visiblePdfText(pdf, await pdf.getPage(10));
    const cells = content.items.filter(i => "str" in i), runs = cells.map(i => i.str);
    let copies = 0;
    for (const { quote } of refs) {
      if (findQuoteHighlights(runs, quote).status !== "ambiguous") continue;
      copies++;
      const hit = findQuoteHighlights(runs, quote, undefined, cells);
      assert.equal(hit.status, "matched");
      const changed = [...cells], i = hit.spans[0].start.run, cell = cells[i];
      changed[i] = { ...cell, transform: cell.transform.map((v,j) => j === 4 ? v + 2 : v) };
      assert.equal(findQuoteHighlights(runs, quote, undefined, changed).status, "ambiguous");
    }
    assert.equal(copies, 9);
  } finally {
    await task.destroy();
  }
});

test("Sun Life: separate term plan destinations and SunPass conditions", async () => {
  const p = products.find(row => row.id === "life-sun-life");
  const tiers = comparableTiers(p);
  const { withPlanDestination, purchaseUrl } = await import("../src/lib/product-availability.ts");
  const paths = tiers.map(tier => new URL(purchaseUrl(withPlanDestination(p, tier.fullName))).pathname);
  assert.deepEqual(paths.map(path => path.split("/").at(-2)), ["one-five-year-term-plan-ii", "one-five-year-term-plan-ii", "sunplus"]);
  const [one, five, plus] = tiers.map(tier => p.key_terms
    .map(term => scopePlanText(term, tier, tiers, "term")?.text).filter(Boolean).join(" "));
  for (const unrelated of [one, five]) assert.doesNotMatch(unrelated, /醫結|SunPass|轉介費|上載證明/);
  assert.match(plus, /自行網上申請.*上載證明/);
  assert.match(plus, /資料不足.*提供服務/);
  assert.match(plus, /永明香港.*向醫結收取轉介費/);
  assert.match(p.coverage.find(c => c.item === "SunPlus 投保資格").limit, /香港居民身份證.*香港出生證明書/);
});

test("Sun Life: newborn option, Cancer Shield living allowance and plan-specific Q4 terms", async () => {
  const p = products.find(row => row.id === "critical-illness-sun-life");
  const tiers = comparableTiers(p);
  const { withPlanDestination, purchaseUrl } = await import("../src/lib/product-availability.ts");
  const paths = tiers.map(tier => new URL(purchaseUrl(withPlanDestination(p, tier.fullName))).pathname.split("/").at(-2));
  assert.deepEqual(paths, ["sunhealth-lovepromise", "sunwell-advancedcare-supremecare", "sunwell-advancedcare-supremecare",
    "sunwell-essentialcare", "critical-medical-care-insurance-plan-ii", "sunhealth-cancer-shield", "sunhealth-cancer-shield"]);
  assert.match(p.coverage[13].limit, /為新生嬰兒購買.*保證可保.*不能假設可疊加/);
  assert.match(p.exclusions[2], /暴動.*insurrection/);
  assert.equal(p.coverage[51].limit.match(/確診符合定義的癌症後每月/g)?.length, 2);
  const terms = tiers.map(tier => p.key_terms.map(term => scopePlanText(term, tier, tiers, "term")?.text).filter(Boolean).join(" "));
  assert.match(terms[0], /首年年度化保費回贈8%/);
  assert.doesNotMatch(terms[0], /加碼分兩組/);
  for (const plan of terms.slice(1, 4)) {
    assert.match(plan, /萬家康基本回贈1個月/);
    assert.match(plan, /共最多加2個月.*2月28日.*儲蓄則最遲2027年1月31日/);
    assert.match(plan, /同額取首份.*限一次/);
    assert.doesNotMatch(plan, /回贈8%/);
  }
  for (const other of terms.slice(4)) assert.doesNotMatch(other, /2026年第四季|回贈8%|萬家康基本回贈/);
  assert.deepEqual(p.premium_sample.rows.map(r => [r.age30, r.age60]), [4696,3712,4914,3909].map(v => [v,undefined]));
});

test("Stand-by-you: independent 90-day categories, fracture sublimit and conditional family offer", () => {
  const p = products.find(row => row.id === "accident-sun-life");
  for (const i of [7,18]) assert.match(p.coverage[i].limit, /一次或多次意外.*上次出院後90日內.*同一宗意外/);
  assert.match(p.coverage[11].limit, /一次或多次患上 PHEIC.*同一宗 PHEIC 疾病/);
  assert.match(p.coverage[17].limit, /指定脫臼.*內傷.*限額為保障額20%.*乘創傷表比例/);
  assert.match(p.key_terms.join(" "), /15日至75歲.*最長至80歲/);
  assert.match(p.key_terms.join(" "), /2026年10月1日至12月31日.*2027年2月28日.*首年年度化保費10%.*同一主權人.*5%、10%或15%.*最多25%/);
  assert.match(p.premium_sample.scenario, /週期待確認/);
  assert.deepEqual(p.premium_sample.rows.map(r => [r.age30, r.age60]), [1988,3588,6788,9488].map(v => [v,v]));
});
