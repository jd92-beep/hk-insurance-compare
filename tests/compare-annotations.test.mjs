import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { compareBenefits } from "../src/components/compare/benefit-sources.ts";
import { rankCategoryMatches } from "../src/lib/category-ranking.ts";
import { assessFeature } from "../src/lib/feature-evidence.ts";
import { featuredMatrix } from "../src/lib/featured-lines.ts";
import { purchaseUrl } from "../src/lib/product-availability.ts";
import { deriveCardSellingPoints } from "../src/lib/product-card-data.ts";
import { repeatsTravelSample, travelPlanRows } from "../src/lib/travel-plan-rows.ts";

const { products, categories } = JSON.parse(readFileSync("public/data/insurance-data.json"));
const pick = id => products.find(p => p.id === "travel-" + id);
const trio = ["blue-cross", "axa", "msig"].map(pick);

test("travel samples use the cited period and tier, not family rates, promo rates or another channel", () => {
  const examples = trio.map(travelPlanRows);
  assert.ok(trio.every(repeatsTravelSample));
  assert.ok(!repeatsTravelSample(pick("generali"))); // the footer also contains annual premiums
  assert.ok(!repeatsTravelSample(pick("asia-insurance")));
  assert.deepEqual(examples.map(s => s.rows.map(r => [r.name, r.price])), [
    [["尊尚","HK$462"],["智選","HK$248"],["郵輪","HK$580"]],
    [["至尊","HK$456"],["至悠","HK$292"],["至樂","HK$180"]],
    [["計劃A","HK$411"],["計劃B","HK$308"],["計劃C","HK$237"]],
  ]);
  assert.ok(examples.every(s => s.basis.startsWith("單次7日") && s.note && s.source));
  assert.equal(examples[1].source, purchaseUrl(trio[1]));
  assert.match(examples[1].note,/直銷折前價/);
  assert.match(examples[0].note,/2024年/);
  assert.match(examples[2].basis,/亞洲/);
  assert.equal(travelPlanRows(pick("prudential")).rows.length, 2);
  assert.equal(travelPlanRows(pick("zurich")).rows.filter(r => r.price).length, 1);
  assert.equal(travelPlanRows(pick("aig")), null);
  assert.deepEqual(travelPlanRows(pick("dah-sing")).rows.map(r => r.name), ["金計劃","鑽石計劃"]);
  assert.equal(travelPlanRows(pick("chubb")).rows[1].name, "明智計劃 Smart");
  const changed = structuredClone(trio[0]);
  changed.citations[0].claim_summary = changed.citations[0].claim_summary.replace("462","999");
  assert.ok(!travelPlanRows(changed)?.rows.some(r => r.price));
  assert.ok(!travelPlanRows({...trio[2], premium_available:false})?.rows.some(r => r.price));
});

test("homepage medical tiers stay on shared rows across all three providers and have quote routes", () => {
  const featured = ["fwd", "blue-cross", "hang-seng"].map(pick);
  assert.deepEqual(featured.map(p => new URL(purchaseUrl(p)).hostname),
    ["www.fwd.com.hk", "www.bluecross.com.hk", "www.hangseng.com"]);
  const rows = featuredMatrix(compareBenefits(featured).find(r => r.key === "medical").limits);
  assert.deepEqual(rows.slice(1,4).map(r => r.map(c => c[0]?.label)), [
    ["經濟","尊尚","標準計劃"],["特選","智選","基本計劃"],["頭等","郵輪",undefined],
  ]);
  assert.match(rows.at(-1)[0][0].note, /71至80歲/);
});

test("each common cell has its own approved anchor; distinct services retain separate evidence", () => {
  const rows = compareBenefits(trio);
  const common = rows.filter(r => !r.standalone);
  assert.equal(common.length,25);
  for (const row of common) for (const i of [0,1,2]) {
    assert.ok(row.limits[i] && row.entries[i].some(e => e.review && e.page > 0), row.key + " " + i);
  }
  const extra = rows.find(r => r.standalone);
  for (const p of trio) {
    const data = extra.related[p.id];
    if (p !== trio[2]) assert.ok(data.note);
    for (const [,link] of data.links) assert.ok(link.startsWith("https://") || existsSync("public"+link.split("#")[0]));
  }
  assert.match(trio[2].coverage[24].limit, /70歲或以下/);
  assert.match(trio[2].coverage[13].limit, /未滿18歲/);
});

test("a negative source check cannot earn a CFAR match or become a selling point", () => {
  for (const p of trio.slice(0,2)) {
    assert.equal(assessFeature(p,["cfar"]).matched, false);
    const coverage = p.coverage.filter(r => r.item.includes("任何原因取消"));
    assert.ok(coverage.length);
    assert.ok(!deriveCardSellingPoints({...p,id:"",coverage}).some(r => /未列/.test(r.text)));
  }
});

test("all eleven categories support topic ranking, tied products stay tied, archives cannot win", () => {
  assert.equal(categories.length,11);
  for (const {id} of categories) {
    const group = products.filter(p => p.category === id);
    const result = rankCategoryMatches(group,id,[]);
    assert.ok(result[0].match.totalSelected > 0 && result[0].position === 1, id);
    assert.equal(result.length,group.length);
    const twins = rankCategoryMatches([result[0].product,result[0].product],id,[]);
    assert.ok(twins.every(r=>r.position === 1 && r.tied));
    for (const row of result) {
      if (["travel-aig","travel-cntaiping","home-fwd","home-china-taiping"].includes(row.product.id))
        assert.equal(row.position,null);
    }
  }
});

test("separate levels keep all cited amounts, individual conditions and same-scope notes", () => {
  const rows = compareBenefits(trio);
  const find = key => rows.find(r=>r.key===key).tiers;
  const shortened = find("curtailment");
  assert.deepEqual(shortened[0].rows.map(r=>[r.label,r.value]), [
    ["尊尚","HK$50,000"], ["智選","HK$30,000"], ["郵輪","HK$80,000"],
  ]);
  assert.match(shortened[0].notes[0],/共同限額/);
  assert.equal(shortened[1].rows[2].value,"不保");
  assert.equal(shortened[2].rows[2].value,"HK$3,500");
  assert.equal(find("cancellation")[0].rows[1].value,"HK$15,000");
  assert.equal(find("medical")[1].rows.length,5);
  assert.match(find("medical")[1].rows[3].label,/香港寬頻/);
  assert.match(find("outbound-alert")[2].rows[1].detail,/12,250/);
  assert.equal(find("cancellation-cfar")[0],null);
  assert.deepEqual(find("cancellation-cfar")[2].rows.map(r=>r.value),["HK$25,000","不適用","不適用"]);
  const money = s => new Set([...s.matchAll(/HK\$([\d,]+(?:／[\d,]+)*)/g)].flatMap(m=>m[1].split("／")));
  let converted = 0;
  for (const row of rows) row.tiers.forEach((layout,i) => {
    if(!layout) return;
    converted++;
    assert.deepEqual(money(JSON.stringify(layout)),money(row.limits[i]),row.key+" "+i);
    assert.ok(layout.rows.every(r => r.label && r.value));
    assert.equal(layout.rows.length,new Set(layout.rows.map(r => r.label)).size);
  });
  assert.equal(converted,66);
  const changed = structuredClone(trio);
  const entry = changed[0].coverage[14];
  entry.limit = entry.limit.replace("30,000","32,000");
  const rerendered = compareBenefits(changed).find(r => r.key==="curtailment");
  assert.doesNotMatch(JSON.stringify(rerendered.tiers[0]),/30,000/);
  assert.match(rerendered.limits[0],/32,000/);
});
