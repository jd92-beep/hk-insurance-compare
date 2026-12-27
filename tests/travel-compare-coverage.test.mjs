import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { coverageKey, resolveCoverage } from "../src/components/compare/canonical-benefits.ts";
import { evidenceEntries, reviewedBaggageUpdate, resolveEvidenceFromEntries } from "../src/lib/pdf-evidence.ts";
import { compareBenefits } from "../src/components/compare/benefit-sources.ts";
import { comparableTiers, scopePlanText } from "../src/lib/plan-scope.ts";

const { products } = JSON.parse(readFileSync(new URL("../public/data/insurance-data.json", import.meta.url)));
const compared = ["travel-blue-cross", "travel-axa", "travel-msig"].map(id => products.find(product => product.id === id));

test("three travel products align source-backed standard benefits without masking policy limits", () => {
  const { matched, others } = resolveCoverage(compared);
  const rows = new Map(matched.map(row => [row.key, row.limits]));
  for (const key of [
    "hospital-cash", "follow-up-medical", "admission-deposit", "cancellation",
    "cancellation-cfar", "curtailment", "outbound-alert", "trip-delay",
    "baggage-delay", "mobile-laptop", "money-passport", "liability", "cruise",
    "compassionate-visit", "credit-card-debt", "credit-card-fraud",
  ]) {
    assert.equal(rows.get(key)?.filter(Boolean).length, 3, key);
  }
  assert.match(rows.get("cancellation-cfar")[2], /只限計劃A.*25,000.*50%/);
  assert.match(rows.get("cancellation-cfar")[1], /只列指定取消原因/);
  assert.match(rows.get("cruise")[1], /加購/);
  assert.match(rows.get("credit-card-fraud")[0], /未列獨立信用卡盜用/);
  assert.match(rows.get("outbound-alert")[2], /12,250/);
  assert.equal(others.every(row => row.limits[0] === undefined && row.limits[1] === undefined), true);
  assert.ok(others.some(row => row.label === "特色保障（單次）" && /兒童教育補助金/.test(row.limits[2])));
});

test("Blue Cross: only the reviewed baggage correction can resolve the saved link, not an arbitrary stale reference", () => {
  const [product] = compared;
  const rows = evidenceEntries(product);
  const params = new URLSearchParams("product=travel-blue-cross&kind=coverage&entry=1&ref=7afe119038eb0bd5");
  // The generic fingerprint check must still fail closed.
  assert.equal(resolveEvidenceFromEntries(rows, params).status, "changed");
  const corrected = reviewedBaggageUpdate(product.id, rows, params);
  assert.equal(corrected.index, 1);
  assert.equal(corrected.review.coverage_heading, "10. 行李保障");
  assert.equal(corrected.page, 8);
  assert.match(corrected.limit, /郵輪計劃.*HK\$20,000/);
  assert.equal(coverageKey("travel", corrected.item), "baggage");
  for (const [key, value] of [["product","travel-axa"], ["kind","citation"], ["entry","11"], ["ref","7afe119038eb0bd4"]]) {
    const changed = new URLSearchParams(params);
    changed.set(key, value);
    assert.equal(reviewedBaggageUpdate(product.id, rows, changed), undefined);
  }
  for (const change of [{ review: undefined }, { reviewKey: "new-version" }, { fingerprint: "new-limit" }, { page: 9 }]) {
    assert.equal(reviewedBaggageUpdate(product.id, [{ ...corrected, ...change }], params), undefined);
  }
  params.set("ref", corrected.fingerprint);
  assert.equal(resolveEvidenceFromEntries(rows, params).status, "matched");
});

test("Travel Smart: three quote tiers, one baggage total with both sources and separate limits", () => {
  const [p] = compared;
  const tiers = comparableTiers(p);
  assert.deepEqual(p.plan_tiers, ["尊尚計劃", "智選計劃", "郵輪計劃（單次及全年）"]);
  assert.deepEqual(p.premium_sample.rows.map(row => row.tier), p.plan_tiers);
  assert.deepEqual(p.premium_sample.rows.map(row => row.noAge), [462,248,580]);
  const rows = new Map(compareBenefits(compared).map(row => [row.key, row]));
  const baggage = rows.get("baggage");
  assert.equal(baggage.limits[0], p.coverage[11].limit);
  assert.deepEqual(baggage.entries[0].map(e => e.index), [1,11]);
  assert.deepEqual(baggage.tiers[0].rows.map(r => r.value), ["HK$20,000","HK$10,000","HK$20,000"]);
  assert.match(baggage.tiers[0].notes.join(""), /收據正本.*24小時/);
  assert.match(rows.get("mobile-laptop").tiers[0].notes.join(""), /60個月.*HK\$500/);
  assert.match(rows.get("trip-rearrangement").tiers[0].rows[1].detail, /超額訂票 HK\$2,500/);
  assert.deepEqual(rows.get("curtailment").tiers[0].rows.map(r => r.value), ["HK$50,000","HK$30,000","HK$80,000"]);
  assert.deepEqual(rows.get("cancellation").tiers[0].rows.map(r => r.value), ["HK$50,000","HK$15,000","HK$80,000"]);
  for (const key of ["trip-rearrangement", "trip-delay", "cancellation", "curtailment"]) {
    assert.match(rows.get(key).tiers[0].notes.join(""), /COVID-19/);
  }
  for (const tier of tiers) {
    const read = (i) => scopePlanText(p.coverage[i].limit, tier, tiers, "coverage").text;
    for (const index of [3,13,14,17]) assert.match(read(index), /COVID-19/);
    assert.match(read(11), /收訖確認/);
    assert.match(read(12), /HK\$500/);
    assert.match(scopePlanText(p.key_terms[5], tier, tiers, "term").text, /COVID-19.*不賠/);
    assert.match(scopePlanText(p.key_terms[7], tier, tiers, "term").text, /未滿18歲.*不保/);
  }
});
