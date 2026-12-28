import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { comparableTiers, scopePlanText } from "../src/lib/plan-scope.ts";
import { premiumExamples } from "../src/lib/premium-sample.ts";
import { extractItemPrice } from "../src/lib/price-sorting.ts";
import { evidenceEntries } from "../src/lib/pdf-evidence.ts";

const p = JSON.parse(readFileSync(new URL("../public/data/insurance-data.json", import.meta.url))).products.find(row => row.id === "motor-qbe");
const tiers = comparableTiers(p);
const read = (name, n) => scopePlanText(p.coverage.find(r => r.item.startsWith(name)).limit, tiers[n], tiers, "coverage").text;

test("QBE MOTORDIR: keep the displayed three levels, capped NCD and replacement basis, not the older motor booklets", () => {
  assert.deepEqual(tiers.map(t=>t.name), ["基本計劃","尊貴計劃","尊尚計劃"]);
  assert.match(p.official_buy_url, /motor\/partner\/MOTORDIR/);
  const links = evidenceEntries(p);
  const ncd = links.find(e => e.kind === "coverage" && e.item.startsWith("無索償折扣保障"));
  assert.ok(ncd.review);
  assert.equal(ncd.page, 11);
  assert.match(ncd.review.source,/MVAQMV-Q-2026/);
  assert.match(ncd.quote, /60,000or15%oftheLimitofIndemnityunderSection1.*excess.*whicheverisless/);
  assert.match(read("無索償折扣保障", 2), /60,000.*承保表.*15%.*取較低/);
  assert.match(read("以新換舊", 1), /首位.*12個月.*12個月.*淨價.*承保表/);
  assert.equal(read("以新換舊", 0), "不包括");
  assert.match(read("24小時緊急拖車", 0), /只提供諮詢/);
  assert.match(read("擋風玻璃", 2), /6,000.*指定/);
  for (const [i, amount] of ["2,000,000","3,000,000","5,000,000"].entries()) {
    const text = read("第三者財物", i);
    assert.ok(text.includes("報價 HK$"+amount));
    assert.match(text, /標準條款只列 HK\$2,000,000.*承保表/);
  }
});

test("MOTORDIR: vehicle and NCD, not age, vary in the 72 public readings; don't sort them as universal annual premiums", () => {
  const sets = premiumExamples(p);
  assert.equal(sets.length,4);
  assert.equal(extractItemPrice(p).numericPrice,null);
  for (const [j, series] of sets.entries()) {
    assert.equal(series.method,"official-calculator");
    assert.equal(series.source,p.official_buy_url);
    assert.match(series.conditions,/未列收費期及徵費/);
    assert.equal(series.rows.length,18);
    for (const t of tiers) {
      const rows = premiumExamples(p,t.name)[j].rows;
      assert.deepEqual(rows.map(r=>r.plan), [0,20,30,40,50,60].map(n=>"NCD "+n+"% · "+t.name));
      assert.ok(rows.every((r,i)=>r.noAge>0 && !r.age30 && !r.age60 && (!i || r.noAge<rows[i-1].noAge)));
    }
  }
  assert.deepEqual(sets[0].rows.slice(0,3).map(r=>r.noAge),[12403.20,18467.98,21286.07]);
  assert.deepEqual(sets[0].rows.slice(-3).map(r=>r.noAge),[4961.28,7387.20,8514.43]);
  assert.match(read("2025 Tesla Model Y",2),/235,625.*7,000.*5,000.*10,000.*15,000/);
  assert.match(read("2025 Tesla Model 3",1),/212,750.*20,000/);
  assert.match(read("2025 Zeekr",2),/581,250.*7,000.*2,000.*9,000/);
  assert.match(read("2025 Xpeng",1),/179,500.*10,000.*2,000.*7,000/);
});

test("MOTORDIR: bilingual limits and service conditions stay with the applicable tier and exact endorsement", () => {
  for (const i of [1, 2]) {
    assert.match(read("無索償折扣保障", i), /自負額.*中英文位置不同/);
    assert.match(read("代用汽車", i), /支援中心.*拖至車房.*報警.*口供.*租約.*正常狀態/);
    for (const item of ["24小時緊急拖車", "24小時緊急路邊救援"]) {
      assert.match(read(item, i), /暫停.*英文.*不可控制/);
      assert.doesNotMatch(read(item, 0), /安排及支付/);
    }
  }
  const evidence = evidenceEntries(p);
  for (const [item, lead] of [["24小時緊急路邊救援", "7.24-Hour"], ["24小時緊急拖車", "8.24-Hour"]]) {
    const index = p.coverage.findIndex(r => r.item.startsWith(item));
    const clause = p.citations.findIndex(c => c.claim_field === "coverage[" + index + "]"
      && c.page === 12 && c.quote.startsWith(lead) && c.quote.includes("conditionsbeyondcontrol"));
    const entry = evidence.find(e => e.kind === "citation" && e.index === clause);
    assert.ok(entry?.review, item);
    assert.match(entry.review.source, /MVAQMV-Q-2026/);
  }
});

test("MOTORDIR: sea transit in Hong Kong is not a cross-border liability option; loading is not cargo cover", () => {
  for (const tier of tiers) {
    const terms = p.key_terms.map(s => scopePlanText(s, tier, tiers, "term")?.text);
    assert.ok(terms.some(s => s?.includes("香港領海")));
    assert.ok(terms.some(s => /裝卸貨物.*公路或大道.*並非貨運保險.*除外/.test(s)));
  }
  assert.equal(read("廣東省", 0), "不包括");
  for (const i of [1, 2]) assert.match(read("廣東省", i), /自選.*香港.*批註.*不代表跨境第三者責任/);
  const refs = p.citations.filter(c => c.claim_summary.includes("並非貨運保險"));
  assert.deepEqual(refs.map(c => c.page), [16, 17, 17]);
  assert.match(refs[1].quote, /裝卸貨物/);
  assert.match(refs[2].quote, /信託.*保管或管控/);
});
