import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolveCoverage } from "../src/components/compare/canonical-benefits.ts";
import { featuredLines } from "../src/lib/featured-lines.ts";
import { getInsurerColor } from "../src/lib/insurer-colors.ts";
import { deriveCardSellingPoints, pendingIdentity } from "../src/lib/product-card-data.ts";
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

test("column sort is stable, reversible, and separates quote examples and unknowns", () => {
  const sample = [get("high-end-axa-global-elite"), get("high-end-manulife-supreme"), get("high-end-zurich-medelite")];
  const selected = id => id === sample[1].id;
  const sorted = (key, direction) => orderProducts(sample, { key, direction }, selected);
  assert.equal(premiumLabel(sample[1]), "需個別報價（有例子）");
  assert.equal(sorted("premium", "ascending")[0], sample[1]);
  assert.equal(sorted("premium", "descending")[0], sample[0]);
  assert.equal(sorted("premium", "descending").at(-1), sample[2]);
  assert.equal(sorted("selected", "ascending")[0], sample[1]);
  assert.equal(sorted("insurer", "ascending")[0], sample[0]);
  assert.equal(sorted("insurer", "descending")[0], sample[2]);
  for (const [key] of tableColumns) {
    const asc = nextOrder(null, key);
    const desc = nextOrder(asc, key);
    assert.equal(asc.direction, "ascending");
    assert.equal(desc.direction, "descending");
    assert.equal(orderProducts(sample, nextOrder(desc, key), selected), sample);
  }
  assert.equal(documentCount(get("travel-fwd")), 1);
});

test("repaired source rows resolve to the same contract, role and relevant section", () => {
  const hsbc = get("travel-hsbc");
  assert.doesNotMatch([...hsbc.exclusions, ...hsbc.key_terms].join(" "), /30米/);
  assert.match(hsbc.coverage[10].quote, /greater than 40 metres/);
  assert.match(hsbc.coverage[9].limit, /6,000/);
  assert.ok(get("travel-hang-seng").coverage.every(row => row.source_url.includes("chubb-travelsure-single")));
  const axa = get("home-axa");
  assert.match(axa.coverage[6].item, /只限 Plan B/);
  assert.match(axa.coverage[6].quote, /excluded for Plan A, C and D/);
  for (const [p, indices] of [[hsbc, [4, 10]], [axa, [0, 1, 2, 6, 9, 13]]]) {
    const claims = evidenceEntries(p).filter(e => e.kind === "coverage" && e.review);
    for (const index of indices) assert.ok(claims.some(e => e.index === index), p.id + " " + index);
  }
});
