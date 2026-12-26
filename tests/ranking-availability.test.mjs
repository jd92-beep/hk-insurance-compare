import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parseInsuranceData } from "../src/lib/data-integrity.ts";
import { eligibleForRanking, purchaseUrl } from "../src/lib/product-availability.ts";
import { extractItemPrice } from "../src/lib/price-sorting.ts";
import { rankCategoryMatches } from "../src/lib/category-ranking.ts";
import { rankHomeProducts } from "../src/lib/homeRanking.ts";
import { categorySpectrum } from "../src/lib/premium-spectrum.ts";
import { presetsFor } from "../src/lib/compare-presets.ts";

const snapshot = JSON.parse(readFileSync("public/data/insurance-data.json"));
const data = parseInsuranceData(snapshot);
const get = id => data.products.find(product => product.id === id);
const original = get("home-blue-cross");

test("identity/service flags cannot leave even a previously valid rate eligible", () => {
  assert.ok(eligibleForRanking(original));
  assert.ok(rankHomeProducts([original], "tenant")[0].score > 0);
  const other = get("home-axa");
  for (const flag of ["identity_unconfirmed", "service_only"]) {
    const altered = { ...original, [flag]: true, premium_range: "年繳 HK$1,000", premium_available: true,
      official_buy_url: "https://example.org/servicing" };
    assert.equal(eligibleForRanking(altered), false);
    assert.equal(purchaseUrl(altered), undefined);
    assert.equal(extractItemPrice(altered).numericPrice, null);
    assert.equal(rankCategoryMatches([altered], "home", [])[0].position, null);
    const row = rankHomeProducts([altered], "tenant")[0];
    assert.equal(row.score, null);
    assert.equal(row.badge, null);
    assert.equal(categorySpectrum("home", [altered]), null);
    assert.deepEqual(presetsFor("home", [altered, other]), []);
    assert.throws(() => parseInsuranceData({ ...snapshot, products: [{ ...original, [flag]: "true" }] }),
      new RegExp(flag));
  }
});

test("an unknown or historical entry remains readable but never seeds a comparison or receives a rank", () => {
  const servicing = get("high-end-axa-global-elite");
  assert.equal(servicing.service_only, true);
  assert.ok(servicing.coverage.some(c => c.item === "預先授權"));
  for (const product of data.products) {
    if (product.record_status !== "active" || product.identity_unconfirmed || product.service_only)
      assert.equal(eligibleForRanking(product), false, product.id);
    if (product.service_only || product.identity_unconfirmed) {
      assert.equal(purchaseUrl(product), undefined, product.id);
      assert.equal(product.premium_available, false, product.id);
      assert.equal(product.premium_sample, undefined, product.id);
    }
  }
});
