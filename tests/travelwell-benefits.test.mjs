import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { evidenceEntries, reviewedFragments } from "../src/lib/pdf-evidence.ts";
import { compareBenefits } from "../src/components/compare/benefit-sources.ts";
import { premiumExamples } from "../src/lib/premium-sample.ts";
import { comparableTiers, scopePlanText } from "../src/lib/plan-scope.ts";
import { travelPreview } from "../src/lib/travel-plan-rows.ts";
import { purchaseUrl } from "../src/lib/product-availability.ts";

const offerDay = new Date("2026-12-29T15:59:59Z");
const chubb = JSON.parse(readFileSync("public/data/insurance-data.json")).products.find(p => p.id === "travel-chubb");

test("TravelWell: annual, cruise and ordinary benefits keep their own names, amounts and PDF links", () => {
  const data = compareBenefits([chubb]);
  const row = key => data.find(b => b.key === key);
  assert.equal(data.flatMap(b => b.entries[0]).length, chubb.coverage.length);
  assert.ok(data.every(b => b.tiers[0]));
  const medical = row("medical");
  assert.deepEqual(medical.tiers[0].rows.map(r => r.label), chubb.plan_tiers);
  assert.deepEqual(medical.tiers[0].rows.map(r => r.value.split("：").at(-1)), [
    "HK$1,200,000", "HK$600,000", "HK$300,000", "HK$1,500,000", "HK$1,200,000",
    "HK$1,500,000", "HK$1,200,000", "HK$600,000",
  ]);
  assert.equal(row("cruise").tiers[0].rows.length, 2);
  assert.equal(row("liability").tiers[0].rows.length, 8);
  assert.match(row("personal-accident").tiers[0].rows[0].value, /HK\$2,000,000/);
  assert.doesNotMatch(row("personal-accident").tiers[0].rows[0].value, /HK\$2,500,000/);
  assert.match(row("personal-accident").tiers[0].rows[3].value, /HK\$2,500,000/);
  assert.match(row("personal-accident").tiers[0].rows[5].value, /超過75歲但正文未列/);
  assert.ok(medical.entries[0].every(e => e.review && e.page && e.url.includes("travelwell-")));
  assert.equal(new Set(medical.entries[0].map(e => e.url.split("#")[0])).size, 2);
});

test("TravelWell: selecting a plan never imports another contract's conditions or quote", () => {
  const tiers = comparableTiers(chubb);
  assert.equal(tiers.length, 8);
  for (const [i, t] of tiers.entries()) {
    const included = chubb.coverage.filter(c => scopePlanText(c.limit, t, tiers, "coverage"));
    assert.equal(included.length, i < 3 ? 45 : i < 5 ? 53 : 42);
    const applicable = chubb.key_terms.map(text => scopePlanText(text, t, tiers, "term")?.text).join(" ");
    assert.equal(applicable.includes("超過75歲切勿按表假定受保"), i >= 5);
    const samples = premiumExamples(chubb, t.fullName, offerDay);
    assert.equal(samples.length, 2);
    assert.ok(samples.every(s => s.rows.every(row => row.tier === t.fullName)));
    assert.equal(samples[0].rows[0].age30, [211.2,151.2,83.2,489.6,342.4,3492,2857.50,1467][i]);
    assert.equal(samples[0].rows[0].age60, samples[0].rows[0].age30);
    assert.equal(samples[1].rows[0].noAge, [275.2,196,108,636.8,445.6,4540.5,3717,1908][i]);
  }
  assert.equal(purchaseUrl(chubb), "https://buy.chubbtravelinsurance.com/travelwellhk");
  assert.equal(travelPreview(chubb, offerDay).method, "official-calculator");
  assert.equal(travelPreview({ ...chubb, plan_tiers: [...chubb.plan_tiers, "未知計劃"] }, offerDay), null);
  const changed = structuredClone(chubb);
  changed.premium_trials[0].source = "https://example.invalid/";
  assert.equal(travelPreview(changed, offerDay), null);
});

test("TravelWell: all 34 refreshed prices retain trip length, traveller band and promotion basis", () => {
  const samples = premiumExamples(chubb, undefined, offerDay);
  assert.equal(samples.length, 4);
  for (const [i, s] of samples.entries()) {
    assert.equal(s.checked, "2026-12-26");
    assert.match(s.conditions, /2026年12月10日至29日.*包括徵費/);
    assert.match(s.scenario, [/2027年1月.*0–64歲/, /2026-12-27 至 2027-12-26.*18–64歲/,
      /2027年1月.*65–79歲/, /2026-12-27 至 2027-12-26.*65–75歲/][i]);
    if (i < 2) assert.match(s.conditions, /同屬一個報價組別/);
    for (const row of s.rows) {
      if (i % 2 === 0) assert.match(row.plan, /1月10–1[245]日$/);
      if (i < 2) assert.equal(row.age30, row.age60);
      else assert.ok(row.noAge && !row.age30 && !row.age60);
    }
    assert.deepEqual(s.rows.map(row => row.noAge ?? row.age30), [
      [211.2,151.2,83.2,489.6,342.4,296,211.2,211.2,151.2,140.8,101.6,60.8,243.2,164,525.6,398.4,243.2,164],
      [3492,2857.5,1467],
      [275.2,196,108,636.8,445.6,275.2,196,183.2,132,79.2],
      [4540.5,3717,1908],
    ][i]);
  }
});

test("TravelWell: separate phone damage, transit reporting, depreciation and document replacement rules", () => {
  const entries = row => chubb.citations.filter(c => c.claim_field === 'coverage[' + row + ']');
  for (const [b, k] of [[22,27],[67,72],[117,121]]) {
    for (let j = b; j <= k + 2; j++) {
      assert.ok(entries(j).length > 0);
      for (const c of entries(j)) assert.equal(c.url.split('#')[0], chubb.coverage[j].source_url.split('#')[0]);
    }
    assert.ok(entries(b).some(c => /24\)hoursoftheoccurrence.*24\)hoursofthediscovery/.test(c.quote)));
    assert.ok(entries(b).some(c => c.quote.includes("depreciation")));
    assert.ok(entries(b).some(c => /BaggageDelayforthesameincident/.test(c.quote)));
    assert.ok(entries(b+3).some(c => /authorisedservice/.test(c.quote)));
    assert.ok(entries(k).some(c => /Cash.*theftorrobbery.*writtenpolicereport/.test(c.quote)));
    assert.ok(entries(k+2).some(c => /outsideHongKongbyanInsuredPersonforthesolepurpose/.test(c.quote)));
  }
});

test("TravelWell: a repeated table label must not redirect a claim to an earlier, larger benefit", () => {
  const entries = evidenceEntries(chubb).filter(e => e.kind === "coverage");
  for (const [i, label, limits] of [
    [4, "Medical Expenses (a) Medical Expenses", "1,200,000 600,000 300,000"],
    [7, "Follow-up Medical Expenses for Sickness", "120,000 60,000 Not Applicable"],
    [19, "Hospital Cash", "10,000 5,000 Not Applicable"],
    [22, "Personal Property", "20,000 15,000 5,000"],
    [42, "Home Contents Protection", "10,000 5,000 1,000"],
  ]) {
    const e = entries.find(x => x.index === i);
    assert.ok(e.review && !e.review.coverage_heading);
    assert.deepEqual(reviewedFragments(e.quote, e.review), [e.quote]);
    assert.ok(e.quote.includes(label) && e.quote.endsWith(limits));
    if (i === 7) assert.doesNotMatch(e.quote, /1,200,000|Injury/);
  }
});

test("TravelWell: 367 positions retain the ordered amounts, unavailable cells and shared restrictions", () => {
  const tiers = comparableTiers(chubb);
  const compact = value => value.normalize("NFKC").replace(/[\s。]/gu, "").toLowerCase();
  let checked = 0;
  for (const [index, row] of chubb.coverage.entries()) {
    const [base, condition] = row.limit.split("；適用條件：");
    const names = index < 45 ? chubb.plan_tiers.slice(0,3) :
      index < 96 || index >= 138 ? chubb.plan_tiers.slice(3,5) : chubb.plan_tiers.slice(5);
    const cells = base.split("；").map(c => c.split(" "));
    assert.deepEqual(cells.map(([name]) => name), names, row.item);
    const expected = cells.map(([, value]) =>
      value.replace("HK$", "").replace("不適用", "Not Applicable").replace("無上限", "Unlimited")).join("");
    assert.ok(compact(row.quote).endsWith(compact(expected)), row.item);
    for (const [name, value] of cells) {
      const entry = scopePlanText(row.limit, tiers.find(t => t.name === name), tiers);
      assert.ok(entry?.text.startsWith(value), row.item + " " + name);
      if (condition) assert.equal(compact(entry.text).includes(compact(condition)), value !== "不適用", row.item);
      checked++;
    }
  }
  assert.equal(checked, 367);
});

test("TravelWell: medical sublimits, burn scale and cruise aggregate stay on their own policy pages", () => {
  for (const [i, page, term] of [[4,40,"B(a)"], [49,40,"B(a)"], [100,34,"B(a)"],
    [21,42,"燒傷表"], [66,42,"燒傷表"], [116,36,"燒傷表"], [90,49,"總責任"], [139,49,"總責任"]]) {
    const row = chubb.coverage[i];
    assert.ok(chubb.citations.some(c => c.claim_field === "coverage[" + i + "]" &&
      c.page === page && c.url.split("#")[0] === row.source_url.split("#")[0] &&
      c.quote.replace(/\s/g, "").includes(term)), row.item);
  }
  for (const index of [0, 2]) assert.match(chubb.premium_trials[index].conditions, /已過.*歷史/);
  const grouped = compareBenefits([chubb]).find(b => b.key === "medical").tiers[0];
  assert.equal(grouped.notes.filter(n => n.includes("共用此上限")).length, 3);
});
