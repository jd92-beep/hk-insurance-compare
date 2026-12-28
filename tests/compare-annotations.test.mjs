import { PDF_DOCUMENT_HASHES } from '../src/lib/generated/pdf-manifest.ts';
import { publicPdfScope } from './helpers/pdf-test-scope.mjs';
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { compareBenefits } from "../src/components/compare/benefit-sources.ts";
import { rankCategoryMatches } from "../src/lib/category-ranking.ts";
import { assessFeature } from "../src/lib/feature-evidence.ts";
import { featuredMatrix } from "../src/lib/featured-lines.ts";
import { purchaseUrl } from "../src/lib/product-availability.ts";
import { deriveCardSellingPoints } from "../src/lib/product-card-data.ts";
import { additionalTravelQuote, repeatsTravelSample, travelPlanRows, travelPreview } from "../src/lib/travel-plan-rows.ts";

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
  // Two seven-day options and a separate annual contract. The extended
  // schedule binds each cell to a different PDF column or page.
  const pru = pick("prudential");
  assert.deepEqual(travelPlanRows(pru).rows.map(r => r.name), ["亞洲及指定島嶼單次保障", "全球單次保障", "全年保障"]);
  assert.deepEqual(travelPreview(pru).rows.filter(r => !r.tariffOnly).map(r => r.noAge), [260, 450, 2130]);
  const zurich = pick("zurich");
  assert.deepEqual(travelPlanRows(zurich).rows.map(r => r.name), ["簡易計劃", "綜合計劃", "優越計劃"]);
  assert.deepEqual(travelPreview(zurich).rows.filter(r => !r.tariffOnly).map(r => r.noAge), [280, 470, 588, 2580, 3180]);
  assert.equal(travelPlanRows(pick("aig")), null);
  assert.deepEqual(travelPlanRows(pick("dah-sing")).rows.map(r => r.name), ["金計劃","鑽石計劃"]);
  assert.deepEqual(travelPlanRows(pick("chubb")).rows.map(r => r.name), [
    "優越計劃", "明智計劃", "廣東及澳門計劃", "環球郵輪計劃", "亞洲郵輪計劃",
    "環球全年計劃1", "環球全年計劃2", "環球全年計劃3",
  ]);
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
  const cancellation = compareBenefits(featured).find(r => r.key === "cancellation").limits;
  const grid = featuredMatrix(cancellation, featured);
  assert.deepEqual(grid.slice(0,3).map(row => row.map(cell => cell[0]?.value)), [
    ["不適用", "HK$50,000", "最高HK$30,000"],
    ["HK$25,000", "HK$15,000", "最高HK$5,000"],
    ["HK$50,000", "HK$80,000", undefined],
  ]);
  assert.equal(grid[2][1][0].label, "郵輪計劃（單次及全年）");
  assert.equal(grid[0][2][0].label, "標準計劃");
  assert.deepEqual(grid.at(-1).map(c => c[0].note), cancellation.map(s => s.slice(s.indexOf("；適用條件：") + 1)));
});

test("each common cell has its own approved anchor; distinct services retain separate evidence", () => {
  const rows = compareBenefits(trio);
  const common = rows.filter(r => r.limits.every(Boolean));
  for (const key of ["sports-equipment", "golf"]) {
    const added = rows.find(row => row.key === key);
    assert.ok(added.entries[2].some(e => e.review && e.page > 0), key);
  }
  assert.equal(common.length,25);
  for (const row of common) for (const i of [0,1,2]) {
    assert.ok(row.limits[i] && row.entries[i].some(e => e.review && e.page > 0), row.key + " " + i);
  }
  const extra = rows.find(r => r.key === "other-特色保障（單次）");
  assert.equal(extra.standalone, true);
  for (const p of trio) {
    const data = extra.related[p.id];
    if (p !== trio[2]) assert.ok(data.note);
    for (const [,link] of data.links) assert.ok(link.startsWith("https://") || (publicPdfScope ? PDF_DOCUMENT_HASHES[link.split("#")[0]] : existsSync("public"+link.split("#")[0])));
  }
  assert.match(trio[2].coverage.find(c => c.item === "業餘危險運動及活動保障（單次）").limit, /70歲或以下/);
  assert.match(trio[2].coverage.find(c => c.item === "手提電話及平板電腦保障（單次）").limit, /未滿18歲/);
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
      if (["travel-aig","travel-cntaiping","home-china-taiping"].includes(row.product.id))
        assert.equal(row.position,null);
      if (row.product.id === "home-fwd") assert.ok(row.position > 0);
    }
  }
});

test("MSIG: annual global and single-trip Asia rates retain distinct, checked sources", () => {
  const p = structuredClone(trio[2]);
  const sample = travelPreview(p);
  assert.deepEqual(sample.rows.map(r => r.noAge), [411,308,237,2426,2092,1151,6065,5231,2877]);
  assert.deepEqual(sample.rows.filter(r => r.tier === "計劃B").map(r => r.plan),
    ["計劃B · 單次7日亞洲個人","計劃B · 全年全球個人","計劃B · 全年全球家庭"]);
  const row = p.premium_sample.rows[3];
  assert.notEqual(row.source, sample.source);
  row.source = sample.source;
  assert.equal(travelPreview(p), null);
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
  const msig = find("cancellation-cfar")[2];
  assert.deepEqual(msig.rows.map(r=>[r.label,r.value]), ["單次","全年"].flatMap(scope =>
    [["計劃A","HK$25,000"],["計劃B","不適用"],["計劃C","不適用"]].map(([name, value]) => [scope+" · "+name, value])));
  assert.match(msig.notes[0], /單次：.*50%.*保險期開始前/);
  assert.match(msig.notes[1], /全年：.*50%.*保險期開始前/);
  const luggage = find("baggage")[2];
  assert.deepEqual(luggage.rows.map(r => r.label), ["單次", "全年"].flatMap(scope =>
    ["計劃A", "計劃B", "計劃C"].map(plan => scope + " · " + plan)));
  assert.deepEqual(luggage.rows.map(r => r.value), Array(2).fill(["HK$20,000","HK$15,000","HK$5,000"]).flat());
  assert.ok(luggage.rows.every(r => /每件、套或組.*行李尋回與行政轉介：服務包括在內/.test(r.detail)));
  assert.equal(luggage.notes.filter(note => note.includes("運送費自付")).length, 2);
  const money = s => new Set([...s.matchAll(/HK\$([\d,]+(?:／[\d,]+)*)/g)].flatMap(m=>m[1].split("／")));
  let converted = 0;
  for (const row of rows) row.tiers.forEach((layout,i) => {
    if(!layout) return;
    converted++;
    assert.deepEqual(money(JSON.stringify(layout)),money(row.limits[i]),row.key+" "+i);
    assert.ok(layout.rows.every(r => r.label && r.value));
    assert.equal(layout.rows.length,new Set(layout.rows.map(r => r.label)).size);
  });
  assert.deepEqual(find("cruise")[0].rows.map(r => r.value), ["不適用","不適用","取消或阻礙 HK$50,000"]);
  // Also split child escort, interpreting, rejoining and the direct hospital fare.
  assert.equal(converted,107);
  const changed = structuredClone(trio);
  const entry = changed[0].coverage[14];
  entry.limit = entry.limit.replace("30,000","32,000");
  const rerendered = compareBenefits(changed).find(r => r.key==="curtailment");
  assert.doesNotMatch(JSON.stringify(rerendered.tiers[0]),/30,000/);
  assert.match(rerendered.limits[0],/32,000/);
});

test("AXA: one row per reviewed channel and tier; delay thresholds and caps stay on the right contract", () => {
  const product = pick("axa");
  const rows = compareBenefits([product]);
  const row = key => rows.find(r => r.key === key);
  const levels = key => row(key).tiers[0];
  const values = key => levels(key).rows.map(r => r.value);
  const labels = ["直銷 · 至尊", "直銷 · 至悠", "直銷 · 至樂", "香港寬頻 · 計劃1", "香港寬頻 · 計劃2"];
  for (const key of ["medical","follow-up-medical","cancellation","baggage","trip-delay","trip-rearrangement","child-escort","hospital-interpreter","resume-journey"]) {
    assert.deepEqual(levels(key).rows.map(r => r.label), labels);
    const entries = row(key).entries[0];
    assert.equal(entries.length, 2);
    assert.match(entries[0].url, /n-h901-stv0324d-v1\.pdf#page=/);
    assert.match(entries[1].url, /w-h936-stv1124-v1\.pdf#page=/);
    assert.ok(entries.every(e => e.review));
    assert.equal(levels(key).notes.length, 2);
  }
  assert.deepEqual(values("child-escort"), ["HK$40,000", ...Array(4).fill("HK$20,000")]);
  assert.deepEqual(values("hospital-interpreter"), Array(5).fill("HK$5,000"));
  assert.ok(levels("hospital-interpreter").notes.every(t => /每日 HK\$500.*超過24小時/.test(t)));
  assert.deepEqual(values("resume-journey"), ["HK$5,000", ...Array(4).fill("HK$3,000")]);
  assert.deepEqual(values("medical-transport-fare"), Array(3).fill("HK$500"));
  assert.match(levels("medical-transport-fare").notes[0], /收據/);
  assert.deepEqual(values("follow-up-medical"), ["醫療上限的10%","醫療上限的10%","醫療上限的10%","醫療上限的2%","醫療上限的2%"]);
  assert.deepEqual(values("cancellation"), ["HK$50,000","HK$25,000","不保","HK$15,000","HK$30,000"]);
  assert.deepEqual(values("baggage"), ["HK$15,000","HK$8,000","HK$3,000","HK$1,000","HK$3,000"]);
  assert.match(levels("baggage").notes[0], /自負額20%/);
  assert.match(levels("baggage").notes[1], /自負額25%/);
  assert.ok(levels("trip-delay").notes.every(s => s.includes("至少6小時")));
  assert.ok(levels("trip-rearrangement").notes.every(s => /超過6小時.*剛滿6小時須核實.*取消.*經濟客位.*每程一次/.test(s)));
  assert.ok(row("trip-rearrangement").supplemental[0].some(r => r.page === 65 && r.item.startsWith("直銷")));
  assert.ok(row("trip-rearrangement").supplemental[0].some(r => r.page === 21 && r.item.startsWith("香港寬頻")));
  assert.equal(levels("hospital-cash").rows.length, 3);
  assert.match(levels("hospital-cash").notes[0], /返抵香港.*超過24小時/);
  assert.match(levels("cruise").notes[0], /超過6小時/);
  assert.match(levels("compassionate-visit").notes[0], /一名親屬或朋友/);
  assert.deepEqual(additionalTravelQuote(product), { channel: "香港寬頻", plans: ["計劃1", "計劃2"], url: "https://www.hkbn.net/personal/travelinsurance/tc" });
  assert.equal(additionalTravelQuote({ ...product, source_urls: [] }), null);
  assert.equal(additionalTravelQuote({ ...product, record_status: "archived" }), null);
  assert.equal(additionalTravelQuote(pick("blue-cross")), null);
  const changed = structuredClone(product);
  changed.coverage[5].limit = changed.coverage[5].limit.replace("500,000", "777,777");
  assert.equal(additionalTravelQuote(changed), null);
  assert.equal(compareBenefits([changed]).find(r => r.key === "medical").tiers[0], null);
});
