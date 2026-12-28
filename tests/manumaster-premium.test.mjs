import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { evidenceEntries, findQuoteHighlights } from "../src/lib/pdf-evidence.ts";
import { premiumAgeOnRow } from "../src/lib/pdf-coverage-heading.ts";
import { premiumSourceLinks } from "../src/lib/premium-source-links.ts";

const { products } = JSON.parse(readFileSync(new URL("../public/data/insurance-data.json", import.meta.url)));
const product = products.find(p => p.id === "high-end-manulife-supreme");
const rows = [
  "30 47,869 31,968 22,890 30,543 19,873 13,634 19,705 13,188 8,090",
  "60 160,937 106,259 72,338 106,604 67,742 43,760 65,484 42,619 25,094",
];

// DBS_MM_C (1/2026) physical page 23 paints age and prices column-first.
// The three rightmost figures belong to a legacy plan, not a new application.
test("ManuMaster: two tiers, three deductibles, two birthday ages, exact fee and age evidence", () => {
  const sample = product.premium_sample;
  const targets = evidenceEntries(product);
  const resolve = premiumSourceLinks(product, sample);
  assert.deepEqual(product.plan_tiers, ["卓越計劃","優越計劃"]);
  assert.equal(sample.rows.length, 6);
  const ids = new Set();
  for (const [i, r] of sample.rows.entries()) {
    assert.equal(r.tier, product.plan_tiers[Math.floor(i / 3)]);
    assert.equal(r.plan, r.tier + " · 自付額 HK$" + ["0","8,000","22,800"][i % 3]);
    for (const quote of rows) {
      const cells = quote.split(" ");
      const col = "age" + cells[0];
      const n = Number(cells[i+1].replaceAll(",", ""));
      assert.equal(r[col], n);
      const key = r.evidence[col];
      const e = targets.find(x => x.reviewKey === key);
      assert.equal(e.quote, quote);
      assert.equal(e.review.premium_age, cells[0]);
      assert.deepEqual(e.review.premium_cells, {firstCell:i+1,cellCount:1,visualRow:true});
      assert.equal(resolve(r,col).page,23);
      assert.equal(resolve({...r,[col]:n+1},col), undefined);
      const other = col === "age30" ? "age60" : "age30";
      assert.equal(resolve({...r, evidence:{[other]:key},[other]:n},other),undefined);
      ids.add(key);
    }
  }
  assert.equal(ids.size,12);
});

test("Visual fee markers refuse off-row or ambiguous tables and never treat PDF stream order as column order", () => {
  const items = rows[0].split(" ").flatMap((_, col) =>
    rows.map((row, ix) => ({
      str:row.split(" ")[col], transform:[10,0,0,10,65*col,120-15*ix],
      height:10,width:col===0 ? 14 : 36,
    })));
  const runs = items.map(i => i.str);
  const selection = {firstCell:4, cellCount:1, visualRow:true};
  const hit = findQuoteHighlights(runs, rows[1], selection, items);
  assert.equal(hit.status, "matched");
  assert.deepEqual(hit.spans.map(s => runs[s.start.run]), ["106,604"]);
  assert.equal(premiumAgeOnRow({items},hit.spans[0],"60").start.run,1);
  assert.equal(premiumAgeOnRow({items},hit.spans[0],"30"), undefined);
  for (const edit of ["60 160,937 106,259 72,338 106,604", rows[1].replace("106,604","30,543"),
    rows[1].replace("106,259 72,338","72,338 106,259")]) {
    assert.equal(findQuoteHighlights(runs,edit,selection,items).status,"not-found");
  }
  assert.equal(findQuoteHighlights(runs, rows[1], selection).status,"not-found");
  const duplicate = items.concat(items.map(t => ({...t,transform:[...t.transform.slice(0,5),t.transform[5]-40]})));
  assert.equal(findQuoteHighlights(runs.concat(runs),rows[1],selection,duplicate).status,"ambiguous");
});


test('ManuMaster: both readings of the old Classic deadline are traceable, not an active third tier', () => {
  const i = product.key_terms.findIndex(text => text.includes('2024年12月29日'));
  assert.match(product.key_terms[i], /後的申請，英文冊則包括當日/);
  const refs = product.citations.filter(c => c.claim_field === 'key_terms[' + i + ']');
  assert.ok(refs.some(c => c.page === 15 && c.quote.includes('2024年12月29日後')));
  assert.ok(refs.some(c => c.page === 15 && c.quote.includes('on or after December 29, 2024')));
  assert.ok(refs.some(c => c.page === 2 && c.quote.includes('卓越及優越兩個計劃')));
  assert.match(product.coverage[2].limit, /183日.+減50%/);
  assert.match(product.coverage[5].limit, /減至25%/);
  assert.match(product.coverage[10].limit, /不影響無索償期/);
});

test("ManuMaster: use the correct cash, donor, cancer and companion-bed rows in the DBS schedule", () => {
  const find = label => product.coverage.find(c => c.item === label);
  assert.match(find("政府醫院普通病房現金").limit, /必須的醫療服務.*無治療費/);
  assert.match(find("中醫治療").limit, /880 或 US\$110.*770 或 US\$97/);
  assert.match(find("在生器官捐贈者手術費").limit, /捐贈者在醫院.*慣常實際收費/);
  assert.match(find("癌症治療").limit, /基因測試.*特定標靶藥/);
  assert.match(find("癌症治療").limit, /在港治療.*衞生署.*指定患者/);
  const bed = find("住院陪床費");
  assert.equal(bed.page, 13);
  assert.equal(bed.quote.replace(/\s/g, ""), "(6)住院陪床費");
  assert.match(bed.limit, /自付額.*全數.*年度.*終身/);
  assert.ok(product.citations.some(c => c.claim_field === "coverage[" + product.coverage.indexOf(bed) + "]" &&
    c.page === 16 && c.quote.includes("個人終身賠償限額")));
});

test("ManuMaster: conditional renewal discount and deductible reward are distinct", () => {
  const i = product.key_terms.findIndex(v => v.includes("ManulifeMOVE"));
  assert.match(product.key_terms[i], /年滿18歲.*步數.*續保折扣最高10%.*六個月內/);
  const refs = product.citations.filter(c => c.claim_field === "key_terms[" + i + "]");
  assert.ok(refs.some(c => c.page === 11 && c.quote.includes("10%")));
  assert.ok(refs.some(c => c.url.endsWith("/manulifemove/faq/other-faq.html") && c.quote.includes("六個月內")));
  assert.ok(refs.some(c => c.url.endsWith("/manulifemove/terms-and-conditions.html") && c.quote.includes("selected bank")));
  assert.match(product.coverage.find(c => c.item.includes("無索償自付額")).limit, /15%.*並非現金折扣/);
});
