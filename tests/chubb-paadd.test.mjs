import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { evidenceEntries, reviewedFragments } from "../src/lib/pdf-evidence.ts";
import { quotePathway } from "../src/lib/quote-pathway.ts";

const rider = JSON.parse(readFileSync("public/data/insurance-data.json")).products.find(p => p.id === "accident-chubb");
const refs = evidenceEntries(rider).filter(e => e.kind === "coverage");

test("PAADD stays on the Chubb Life product route without treating minimum cover as a quote", () => {
  assert.equal(rider.insurer, "Chubb Life");
  assert.match(rider.product_name_zh, /PAADD.*附加保障/);
  assert.equal(rider.official_buy_url, "https://www.chubb.com/hk-zh/personal/personal-accident-benefit.html");
  assert.equal(rider.premium_available, false);
  assert.equal(rider.premium_sample, undefined);
  assert.equal(quotePathway(rider).buyLabel, "官方計劃及查詢途徑");
  assert.ok(rider.key_terms.some(t => /公司可提前31日/.test(t)));
  assert.ok(rider.key_terms.some(t => /第三方.*並非/.test(t)));
  assert.ok(rider.key_terms.some(t => /英文冊.*持續6個月/.test(t)));
  assert.ok(rider.exclusions.some(t => /未見列明意外傷口/.test(t)));
  assert.ok(!rider.source_urls.some(s => /personal-accident-insurance|p22--personal/.test(s)));
});

test("PAADD keeps whole groups on their percentage row and specific restrictions on the passage, not the title", () => {
  assert.equal(refs.length, rider.coverage.length);
  assert.ok(refs.every(r => /paadd_personal_accident_(tc|en)_0723\.pdf$/.test(r.review?.source)));
  for (const [part, key] of [["雙倍賠償", "每週意外定額賠償"], ["跌打治療", "跌打醫師"], ["面部外貌受創", "doubledforfemale"]]) {
    const entry = refs.find(r => r.item.includes(part));
    assert.ok(reviewedFragments(entry.quote, entry.review).join("").replace(/\s+/g, "").includes(key));
  }
  const face = refs.find(r => r.item.startsWith("面部外貌受創"));
  assert.ok(reviewedFragments(face.quote, face.review).includes("3%"));
  assert.match(rider.coverage[face.index].limit, /為例/);
  assert.match(rider.key_terms[0], /PAMB.*PAWAI.*不可單獨/);
  assert.equal(refs.find(r => r.item.endsWith("四肢")).review.coverage_heading, "Limbs");
  assert.equal(refs.find(r => r.item.endsWith("手指及掌骨")).review.coverage_heading, "Fingers");
});
