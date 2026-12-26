import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolveCoverage } from "../src/components/compare/canonical-benefits.ts";
import { featuredLines } from "../src/lib/featured-lines.ts";
import { getInsurerColor } from "../src/lib/insurer-colors.ts";
import { deriveCardSellingPoints, deriveCompactPremium, pendingIdentity } from "../src/lib/product-card-data.ts";
import { coverageRows, documentCount, nextOrder, orderProducts, premiumLabel, tableColumns } from "../src/lib/catalogue-sort.ts";
import { isReferenceOnlyProduct } from "../src/lib/product-availability.ts";
import { evidenceEntries } from "../src/lib/pdf-evidence.ts";

const { products } = JSON.parse(readFileSync(new URL("../public/data/insurance-data.json", import.meta.url), "utf8"));
const get = id => products.find(product => product.id === id);

test("home example preserves medical tier-to-age mapping and separate qualifications", () => {
  const examples = ["travel-fwd", "travel-blue-cross", "travel-hang-seng"];
  const { matched } = resolveCoverage(examples.map(get));
  const lines = id => featuredLines(matched.find(row => row.key === "medical").limits[examples.indexOf(id)]);
  assert.match(matched.find(row => row.key === "follow-up-medical").limits[2], /75,000/);
  assert.doesNotMatch(lines("travel-hang-seng").join(" "), /75,000/);
  assert.deepEqual(lines("travel-fwd").slice(0, 8), [
    "60日至70歲", "經濟 HK$500,000", "特選 HK$1,000,000", "頭等 HK$1,500,000",
    "71至80歲", "經濟 HK$250,000", "特選 HK$500,000", "頭等 HK$750,000",
  ]);
  assert.deepEqual(lines("travel-blue-cross").slice(0, 3), ["尊尚 HK$1,200,000", "智選 HK$600,000", "郵輪 HK$1,200,000"]);
  assert.match(lines("travel-blue-cross")[3], /70歲.*50%/);
  assert.deepEqual(lines("travel-hang-seng").slice(1, 3), ["標準計劃 HK$1,000,000", "基本計劃 HK$600,000"]);
  assert.match(lines("travel-hang-seng")[3], /通知/);
  assert.equal(featuredLines("甲／乙：10至20歲 HK$500；21至30歲 HK$300／400；其他")[0], "甲／乙：10至20歲 HK$500");
});

test("insurer accents are unique, category independent and consistent between languages", () => {
  const names = new Set(products.map(p => p.insurer));
  const colors = new Set([...names].map(getInsurerColor));
  assert.equal(colors.size, names.size);
  assert.ok(!colors.has(getInsurerColor("unknown")));
  for (const p of products) assert.equal(getInsurerColor(p.insurer), getInsurerColor(p.insurer_zh));
});

test("every non-historical identified card has a sourced point, with no invented pending benefits", () => {
  for (const p of products) {
    const points = deriveCardSellingPoints(p);
    if (pendingIdentity(p)) assert.equal(points.length, 0, p.id);
    if (!pendingIdentity(p) && !isReferenceOnlyProduct(p)) assert.ok(points.length, p.id);
    for (const point of points) {
      assert.match(point.source, /^(https:\/\/|\/docs\/)/, p.id);
      assert.doesNotMatch(point.text, /未核實|待核|未提供|^詳見保單/, p.id);
    }
  }
  assert.equal(deriveCardSellingPoints(get("high-end-axa-global-elite"))[0].label, "預先授權");
  const p = get("travel-fwd");
  const changed = { ...p, coverage: [{ ...p.coverage[0], limit: "HK$999,999,999" }] };
  assert.equal(coverageRows(changed).length, 0);
  assert.ok(!deriveCardSellingPoints(changed).some(row => row.text.includes("999,999,999")));
});

test("original Global Elite servicing forms do not prove a current price or new policy availability", () => {
  const product = get("high-end-axa-global-elite");
  assert.equal(product.product_name, "Global Elite Health Plan");
  assert.equal(premiumLabel(product), "保費待核");
  assert.equal(deriveCompactPremium(product).text, "保費待核");
  assert.equal(product.record_status, "unverified");
  assert.ok(!product.official_buy_url && !product.premium_sample && !product.premium_available);
  assert.match(deriveCardSellingPoints(product)[0].evidenceLink, /kind=coverage/);
  assert.ok(product.coverage.every(row => !/HK\$|US\$|港元|美元/.test(row.limit)));
});

test("column sort is stable, reversible, and separates quote examples and unknowns", () => {
  // The DBS ManuMaster tariff now has twelve verified age/option cells.
  const sample = [get("high-end-bupa-elite"), get("high-end-aia-ceo"),
    get("high-end-axa-global-elite"), get("high-end-manulife-supreme")];
  const selected = id => id === sample[1].id;
  const sorted = (key, direction) => orderProducts(sample, { key, direction }, selected);
  assert.deepEqual(sample.map(premiumLabel), ["需個別報價", "需個別報價（有例子）", "保費待核", "有參考保費資料"]);
  assert.deepEqual(sorted("premium", "ascending"), [sample[3], sample[1], sample[0], sample[2]]);
  assert.deepEqual(sorted("premium", "descending"), [sample[0], sample[1], sample[3], sample[2]]);
  assert.equal(sorted("selected", "ascending")[0], sample[1]);
  assert.equal(sorted("insurer", "ascending")[0], sample[1]);
  assert.equal(sorted("insurer", "descending")[0], sample[3]);
  for (const [key] of tableColumns) {
    const asc = nextOrder(null, key);
    const desc = nextOrder(asc, key);
    assert.equal(asc.direction, "ascending");
    assert.equal(desc.direction, "descending");
    assert.equal(orderProducts(sample, nextOrder(desc, key), selected), sample);
  }
  assert.equal(documentCount(get("travel-fwd")), 6);
});

test("repaired source rows resolve to the same contract, role and relevant section", () => {
  const hsbc = get("travel-hsbc");
  assert.doesNotMatch([...hsbc.exclusions, ...hsbc.key_terms].join(" "), /30米/);
  // The dive restriction is an exclusion, not a payable benefit. Keep the
  // actual clause and 40m boundary tied to the new TC wording.
  const dive = hsbc.exclusions.findIndex(text => text.includes("潛水超過40米"));
  assert.ok(dive >= 0);
  const wording = hsbc.citations.find(c => c.claim_field === "exclusions[" + dive + "]");
  assert.match(wording.quote, /深水潛水.*潛水深度超過40米/);
  assert.ok(wording.url.endsWith("hsbc-travelsurance-policy-tc.pdf#page=22"));
  assert.ok(evidenceEntries(hsbc).some(e => e.kind === "citation" && e.index === hsbc.citations.indexOf(wording) && e.review));
  assert.match(hsbc.coverage.find(row => row.item === "租車自負額").limit, /6,000/);
  assert.ok(get("travel-hang-seng").coverage.every(row => row.source_url.includes("chubb-travelsure-single")));
  const axa = get("home-axa");
  const lodging = axa.coverage.find(row => row.item === "臨時住宿");
  assert.match(lodging.limit, /Plan A：不適用；Plan B：每日HK\$1,500、每保險期合共HK\$90,000；Plan C：不適用；Plan D：不適用/);
  assert.match(lodging.quote, /excluded for Plan A, C and D/);
  for (const [p, indices] of [[hsbc, hsbc.coverage.map((_, i) => i)], [axa, axa.coverage.map((_, i) => i)]]) {
    const claims = evidenceEntries(p).filter(e => e.kind === "coverage" && e.review);
    for (const index of indices) assert.ok(claims.some(e => e.index === index), p.id + " " + index);
  }
});
