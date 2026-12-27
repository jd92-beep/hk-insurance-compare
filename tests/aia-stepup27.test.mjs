import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { comparableTiers, scopePlanText } from "../src/lib/plan-scope.ts";
import { deriveCardSellingPoints } from "../src/lib/product-card-data.ts";
import { alignedBenefitAmounts, plainBenefitTiers, outpatientBenefitTiers } from "../src/lib/explicit-benefit-tiers.ts";
import { compareBenefits } from "../src/components/compare/benefit-sources.ts";
import { productEvidence } from "../src/components/product/citation/clause-source.ts";
import { evidenceHref } from "../src/lib/pdf-evidence.ts";
import { premiumSample } from "../src/lib/premium-sample.ts";
import { coverageKey } from "../src/components/compare/canonical-benefits.ts";

const products = JSON.parse(readFileSync("public/data/insurance-data.json")).products;
const p = products.find(p => p.id === "topup-aia-extra-medic");
const { entries, clauses } = productEvidence(p);
const byLink = new Map(entries.map(e => [evidenceHref(p.id, e), e]));
const support = i => (clauses.supplements.get(i) ?? []).map(s => byLink.get(s.href));
const tiers = comparableTiers(p);
const norm = s => s?.normalize("NFKC").replace(/[\s;。]/gu, "");

test("StepUp 2: each printed item and exception is linked; page-less transfer terms stay web-only", () => {
  assert.equal(p.coverage.length, 40);
  const rows = entries.filter(e => e.kind === "coverage");
  assert.equal(rows.length, 40);
  for (const e of rows) {
    assert.ok(e.review?.coverage_heading && e.quote && e.fingerprint, e.item);
    assert.equal(e.url.split("#page=")[1], String(e.page));
    const others = support(e.index);
    assert.equal(others.length, p.citations.filter(c => c.claim_field === "coverage[" + e.index + "]").length);
    assert.ok(others.every(x => x.review && x.item.startsWith("條款對照：")));
  }
  for (const field of ["key_terms", "exclusions"]) {
    for (const [i, link] of clauses[field].entries()) {
      assert.ok(link.exact, field + i);
      const refs = [link.href, ...(link.related ?? []).map(a => a.href)].map(h => byLink.get(h));
      assert.equal(refs.length, p.citations.filter(c => c.claim_field === field + "[" + i + "]").length);
      for (const entry of refs) {
        if (entry.review) assert.ok(entry.page > 0 && entry.quote);
        else {
          assert.match(entry.url, /www\.aia\.com\.hk\/zh-hk\/products\/further-product-information\/important-note-for-plan-change$/);
          assert.equal(entry.page, null);
          assert.match(entry.item, /原「友心意」轉至.*90天.*較低者.*並非一般新投保/);
        }
      }
    }
  }
  const claims = entries.filter(e => e.kind === "citation" && p.citations[e.index].claim_field === "exclusions[1]");
  assert.ok(claims.some(e => e.page === 14 && e.quote.includes("during 90 days preceding")));
  assert.ok(support(8).some(e => e.page === 14 && e.quote.includes("被謀殺")));
  assert.ok(support(12).some(e => e.page === 11 && e.quote.includes("墊底費可獲豁免")));
  assert.match(p.coverage[31].limit, /1,000,000.*超過5日.*旅程前及途中/);
  assert.ok(p.key_terms.some(t => /先向其他團體保單索償.*不能重複/.test(t)));
  assert.ok(p.key_terms.some(t => /事故發生後90日內/.test(t)));
  assert.equal(premiumSample(p), null);
  assert.equal(p.premium_available, false);
});

test("StepUp 2: the four room levels do not select the separately chosen outpatient benefit", () => {
  const choices = p.coverage.filter(row => row.item.startsWith("附加門診｜"));
  const outpatient = compareBenefits([p]).filter(row => row.label.startsWith("附加門診｜"));
  assert.equal(outpatient.length, 7);
  assert.equal(choices.length, 7);
  assert.equal(tiers.length, 4);
  const expected = [
    [150,250,350,500], [400,600,800,1000], [220,260,380,500], [150,250,350,500],
    [2500,3000,4000,5000], [2500,3000,4000,5000], [2500,3000,4000,5000],
  ];
  for (const [i, row] of choices.entries()) {
    const compared = outpatient.find(r => r.label === row.item);
    const breakdown = outpatientBenefitTiers(p, row.limit);
    assert.deepEqual(compared.tiers[0].rows, breakdown.rows);
    assert.equal(compared.entries[0].length, 1);
    assert.deepEqual(breakdown.rows.map(r => r.value), expected[i].map(n => "HK$" + n.toLocaleString("en-US")));
    assert.match(breakdown.notes.join(""), /另選門診.*80%/);
    assert.equal(breakdown.notes.join("").includes("50次"), i < 4);
    for (const tier of tiers) {
      const visible = scopePlanText(row.limit, tier, tiers, "coverage");
      assert.deepEqual(outpatientBenefitTiers(p, visible.text).rows, breakdown.rows);
    }
  }
  assert.match(choices[3].limit, /一至三各最多10次、門診四最多20次/);
  assert.equal(outpatientBenefitTiers(p, choices[0].limit.replace("／HK$350", "")), null);
  assert.equal(outpatientBenefitTiers(p, choices[0].limit.replace("HK$350", "US$350")), null);
  assert.equal(outpatientBenefitTiers({ ...p, id: "another" }, choices[0].limit), null);
  assert.notEqual(coverageKey(p.category, "指定網絡日間手術"), coverageKey(p.category, "一般日間手術惠益"));
  assert.equal(coverageKey("high-end-medical", "環球緊急支援服務"), "evacuation");
  assert.notEqual(coverageKey("high-end-medical", "次級病房現金惠益"), "room-level");
});

test("StepUp 2: each plan preserves conditional discounts, claim ordering, ward penalties and exclusions", () => {
  const adjustment = p.coverage.find(r => r.item.includes("調整基數"));
  for (const [i,tier] of tiers.entries()) {
    for (const row of [...p.key_terms, ...p.exclusions, ...p.coverage.map(c => c.limit)]) {
      if (!row.startsWith("所有計劃均適用：")) continue;
      const limit = scopePlanText(row, tier, tiers, p.key_terms.includes(row) || p.exclusions.includes(row) ? "term" : "coverage");
      assert.equal(norm(limit?.text), norm(row), row);
    }
    const note = scopePlanText(p.premium_notes, tier, tiers, "premium-note");
    assert.match(note.text, /未附費率表.*九折並非所有申請均適用/);
    const scoped = scopePlanText(adjustment.limit, tier, tiers).text;
    assert.ok(scoped.includes("套房" + (i < 2 ? "0%" : "50%")));
    assert.equal(scoped.includes("25%"), i === 0);
    assert.ok(scoped.includes("先按利益表計算"));
  }
  assert.ok(p.key_terms.some(t => /九折.*60日.*同時申請.*非自選.*未列截止日/.test(t)));
  assert.ok(p.exclusions.some(t => /復康.*VIP另有指定康復中心/.test(t)));
});

test("StepUp 2: per-disability limits, additional network limits and non-network deductibles use the same four plan rows", () => {
  const points = deriveCardSellingPoints(p);
  const view = alignedBenefitAmounts(p, points);
  assert.deepEqual(view.columns.map(c => c.label), ["每病症保障限額", "網絡專用額外每病症限額", "每病症非網絡墊底費"]);
  assert.deepEqual(view.rows.map(r => r.amounts), [
    ["HK$100,000", "HK$50,000", "HK$5,000"],
    ["HK$200,000", "HK$100,000", "HK$15,000"],
    ["HK$500,000", "HK$100,000", "HK$28,000"],
    ["HK$1,000,000", "HK$200,000", "HK$45,000"],
  ]);
  for (const [i, c] of view.columns.entries()) {
    assert.equal(byLink.get(c.href).index, i);
    assert.equal(byLink.get(c.href).kind, "coverage");
    assert.deepEqual(c.notes, [p.coverage[i].limit.split("；").at(-1)]);
  }
  for (const [i, tier] of tiers.entries()) {
    assert.deepEqual(alignedBenefitAmounts(p, points, tier.name).rows, [view.rows[i]]);
    assert.equal(plainBenefitTiers(p, points[0].text, true), null);
  }
  assert.equal(alignedBenefitAmounts(p, points, "普通房"), null);
  assert.equal(alignedBenefitAmounts(p, [{ ...points[0], evidenceLink: undefined }, ...points.slice(1)]), null);
  assert.equal(alignedBenefitAmounts({ ...p, plan_tiers: [...p.plan_tiers].reverse() }, points), null);
  assert.equal(alignedBenefitAmounts(p, [{ ...points[0], text: points[0].text.replace("HK$", "US$") }, points[1]]), null);
});

test("a split product row with shared conditions preserves all the original amounts and conditions", () => {
  for (const product of products) {
    for (const { limit } of product.coverage) {
      const parsed = plainBenefitTiers(product, limit);
      if (!parsed || parsed.independent || !parsed.notes.length) continue;
      assert.ok([" ", "："].some(sep =>
        [...parsed.rows.map(r => r.label.split(/[（(]/, 1)[0] + sep + r.value), ...parsed.notes].join("；") === limit
      ), product.id + " " + limit);
    }
  }
});
