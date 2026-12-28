import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { comparableTiers, scopePlanText } from "../src/lib/plan-scope.ts";
import { premiumExamples } from "../src/lib/premium-sample.ts";
import { premiumSourceLinks } from "../src/lib/premium-source-links.ts";
import { evidenceEntries, findQuoteHighlights, reviewedFragments } from "../src/lib/pdf-evidence.ts";
import { flattenProductsForPriceSort } from "../src/lib/price-sorting.ts";

const p = JSON.parse(readFileSync(new URL("../public/data/insurance-data.json", import.meta.url))).products.find(row => row.id === "domestic-helper-zurich");
const tiers = comparableTiers(p);
const plans = tiers.map(t => premiumExamples(p, t.name)[0]);

test("Helpersafe: two primary contracts, seven distinct price cells including two $300 add-ons", () => {
  assert.deepEqual(flattenProductsForPriceSort([p]).map(x => x.numericPrice), [946, 350]);
  assert.deepEqual(plans.map(s => s.rows.map(r => r.noAge)), [[946,1798,150,300,300,600],[350]]);
  const urls = new Set();
  for (const s of plans) {
    assert.equal(s.method, "published-table");
    const link = premiumSourceLinks(p, s);
    for (const row of s.rows) {
      const ref = link(row, "noAge");
      assert.equal(ref.page, 3);
      assert.ok(ref.summary.startsWith(row.plan + "："));
      const entry = evidenceEntries(p).find(e => e.reviewKey === row.evidence.noAge);
      assert.deepEqual(reviewedFragments(entry.quote, entry.review), [row.noAge.toLocaleString("en-HK")]);
      assert.equal(entry.review.premium_cells.firstCell, row.plan.endsWith("2年") ? 2 : 1);
      urls.add(ref.href);
    }
  }
  assert.equal(urls.size, 7);
  assert.match(p.premium_notes, /未能核實差額原因/);
  assert.doesNotMatch(p.premium_range, /733|916|756/);
});

test("Helpersafe: repeated values require a full printed label and a selectable term", () => {
  const pdf = ["附加保障（標準計劃）", "150", "300", "附加保障（特級計劃）", "300", "600", "僱員補償保險計劃", "350", "不適用"];
  function match(start, firstCell) {
    return findQuoteHighlights(pdf, pdf.slice(start, start + 3).join(" "), { firstCell, cellCount: 1 });
  }
  assert.equal(match(0, 2).spans[0].start.run, 2);
  assert.equal(match(3, 1).spans[0].start.run, 4);
  assert.equal(match(6, 2).status, "not-found");
  assert.equal(match(6, 0).status, "not-found");
  assert.equal(findQuoteHighlights(["其他保障","150","300"], "其他保障 150 300", {firstCell: 1, cellCount: 1}).status, "not-found");
});

test("Helpersafe: day off, insured relatives, layered additional cover and waiting periods follow the contract", () => {
  const at = (j, i = 0) => scopePlanText(p.coverage[j].limit, tiers[i], tiers)?.text;
  assert.equal(tiers.length, 2);
  assert.match(at(0,1), /100,000,000.*只保本節/);
  for (let i = 1; i < p.coverage.length; i++) assert.equal(at(i,1), "不包括");
  assert.match(at(4), /同住.*5歲.*65歲/);
  assert.match(at(7), /書面轉介.*200.*250/);
  assert.match(at(10), /80,000.*15,000.*300.*300.*最少6小時/);
  assert.match(at(12), /香港休息日.*12個月.*100,000/);
  assert.match(at(15), /50,000.*100,000.*先用第6節.*不包日症/);
  assert.match(p.key_terms.join(" "), /生效日起90日.*以英文第2頁為準/);
  assert.ok(p.citations.some(c => c.page === 5 && c.quote.includes("isdeemedtobedeleted")));
});

test("Helpersafe: fraud deadlines, medical return, employer duties and annual promo unit stay distinct", () => {
  const at = i => scopePlanText(p.coverage[i].limit, tiers[0], tiers)?.text;
  assert.match(at(1), /在保期內發生.*15天內.*死亡、被解僱或合約期滿後15天內揭發.*揭發後24小時內報警/);
  assert.match(at(13), /香港合資格西醫.*定期航班.*救護車費.*原居國最接近安葬地點的機場/);
  const obligation = p.key_terms.findIndex(s => /外傭自願因私人理由離港期間除外/.test(s));
  assert.ok(obligation >= 0);
  assert.ok(p.citations.some(c => c.claim_field === `key_terms[${obligation}]` && c.url === "https://www.fdh.labour.gov.hk/tc/employer_corner.html"));
  assert.ok(p.citations.some(c => /兩年計劃.*每年.*699\.50.*不是整期/.test(c.claim_summary)));
});
