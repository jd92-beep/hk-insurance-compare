import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { coverageKey, resolveCoverage } from "../src/components/compare/canonical-benefits.ts";
import { evidenceEntries } from "../src/lib/pdf-evidence.ts";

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

test("Blue Cross baggage keeps the old evidence link and compares the complete three-tier summary once", () => {
  const blueCross = compared[0];
  const oldEvidence = evidenceEntries(blueCross).find(entry => entry.fingerprint === "7afe119038eb0bd5");
  assert.ok(oldEvidence);
  assert.equal(oldEvidence.index, 1);
  assert.equal(coverageKey("travel", oldEvidence.item), "baggage");
  const baggage = resolveCoverage(compared).matched.find(row => row.key === "baggage");
  assert.equal(baggage.limits[0], blueCross.coverage[11].limit);
});
