import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { deriveKeyFacts } from "../src/components/product/vhis-utils.ts";
import { rankHomeProducts } from "../src/lib/homeRanking.ts";
import { evidenceEntries } from "../src/lib/pdf-evidence.ts";
import { extractItemPrice } from "../src/lib/price-sorting.ts";
import { deriveCardSellingPoints } from "../src/lib/product-card-data.ts";

const { products } = JSON.parse(readFileSync(new URL("../public/data/insurance-data.json", import.meta.url)));
const product = id => products.find(p => p.id === id);

function reviewed(p, kind, index, page) {
  const entry = evidenceEntries(p).find(row => row.kind === kind && row.index === index);
  assert.ok(entry?.review, `${p.id} ${kind}[${index}] needs a reviewed excerpt`);
  assert.equal(entry.page, page);
  return entry;
}

test("iMotor medical and towing limits use different periods and policy pages", () => {
  const p = product("motor-axa");
  assert.match(p.coverage[3].limit, /每宗事故.*4,000/);
  assert.match(reviewed(p, "citation", 2, 22).quote, /每宗事故.*4,000/);
  assert.match(p.coverage[6].limit, /每保險期.*2,000/);
  reviewed(p, "coverage", 6, 24);
});

test("S00016 displays a non-smoker price, not a universal quote", () => {
  const p = product("medical-china-taiping");
  assert.deepEqual(deriveKeyFacts(p).premium30, { male: "2,666", female: "3,896" });
  const price = extractItemPrice(p);
  assert.equal(price.numericPrice, 2666);
  assert.match(price.priceDisplay, /非吸煙者/);
  assert.match(reviewed(p, "citation", 1, 1).quote, /2,666.*3,102.*3,896.*4,540/);
  assert.match(p.citations[1].claim_summary, /吸煙者男.*3,102.*4,540/);
});

test("Zurich reimbursement is plan-specific, with separate annual and lifetime limits", () => {
  const p = product("medical-zurich");
  const limits = reviewed(p, "citation", 0, 44);
  assert.match(limits.url, /f00036-01-000-02/);
  assert.match(limits.quote, /6,000,000.*25,000,000/);
  const claim = p.citations.find(c => c.claim_summary.includes("100% 實報實銷"));
  assert.match(claim.claim_summary, /只指「智選無憂\+」.*每年、終身及指定項目/);
  assert.match(claim.quote, /只限.*智選無憂\+/);
});

test("water damage ranking does not transfer deductibles between perils or editions", () => {
  const leaks = rankHomeProducts(products.filter(p => p.category === "home"), "leaks");
  const zurich = leaks.find(r => r.product.id === "home-zurich");
  const excess = zurich.rows.find(row => row.evidence?.id === "excess").evidence;
  assert.equal(excess.value, 1000);
  assert.equal(excess.page, 20);
  assert.ok(zurich.score != null);
  const terms = reviewed(zurich.product, "citation", 5, excess.page);
  assert.ok(terms.review.highlight_segments.some(s => /水濕.*1,000.*其他.*500/.test(s)));
  const taiping = leaks.find(r => r.product.id === "home-china-taiping");
  assert.equal(taiping.score, null);
  const leaflet = reviewed(taiping.product, "citation", 7, 2);
  assert.ok(leaflet.review.scan_regions.length);
  assert.match(leaflet.quote, /水損:500/);
  const [point] = deriveCardSellingPoints(taiping.product);
  assert.match(point.label, /工銀.*2021/);
  assert.match(point.text, /水損.*1,000/);
  assert.match(point.source, /icbc/);
});

test("written consent thresholds are not limits; helper liability links to the benefits table", () => {
  const home = product("home-qbe");
  assert.match(home.coverage[6].limit, /10,000.*2,000.*書面同意.*並非/);
  assert.match(reviewed(home, "coverage", 6, 7).quote, /written consent/);
  const helper = product("domestic-helper-qbe");
  assert.match(reviewed(helper, "coverage", 0, 3).quote, /100,000,000/);
  assert.match(reviewed(helper, "coverage", 2, 3).quote, /30,000/);
});

test("lower tiers cannot inherit another tier's benefit", () => {
  const allianz = product("travel-allianz");
  assert.match(allianz.coverage[7].limit, /銅計劃不保.*銀／金.*20,000.*40,000/);
  const helper = product("domestic-helper-blue-cross");
  assert.match(helper.coverage[2].limit, /計劃B.*150.*計劃C.*200.*3,000/);
  assert.match(helper.coverage[8].limit, /計劃B.*3,000.*計劃C.*6,000.*計劃A不適用/);
});
