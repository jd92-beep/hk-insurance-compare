import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { comparableTiers, scopePlanText } from "../src/lib/plan-scope.ts";
import { premiumExamples } from "../src/lib/premium-sample.ts";
import { premiumSourceLinks } from "../src/lib/premium-source-links.ts";
import { evidenceEntries, findQuoteHighlights, reviewedFragments } from "../src/lib/pdf-evidence.ts";
import { flattenProductsForPriceSort } from "../src/lib/price-sorting.ts";

const p = JSON.parse(readFileSync(new URL("../public/data/insurance-data.json", import.meta.url))).products.find(row => row.id === "domestic-helper-qbe");
const tiers = comparableTiers(p);
const plans = tiers.map(t => premiumExamples(p, t.name)[0]);

test("QBE Protector: two eligible section bundles, not three plans or an independent cancer policy", () => {
  assert.match(p.source_document_version, /V5\.2502/);
  assert.equal(p.quote_method, "adviser");
  assert.equal(tiers.length, 2);
  assert.deepEqual(flattenProductsForPriceSort([p]).map(x => x.numericPrice), [750,450]);
  assert.deepEqual(plans.map(s => s.rows.map(row => row.noAge)), [[750, 1350, 250, 450], [450, 810]]);
  const seen = new Set();
  for (const plan of plans) {
    const link = premiumSourceLinks(p, plan);
    assert.equal(plan.method, "published-table");
    for (const row of plan.rows) {
      assert.ok(!row.age30 && !row.age60);
      const citation = link(row, "noAge");
      assert.equal(citation.page, 4);
      assert.ok(citation.summary.startsWith(row.plan + "："));
      const entry = evidenceEntries(p).find(e => e.reviewKey === row.evidence.noAge);
      assert.deepEqual(reviewedFragments(entry.quote, entry.review), [row.noAge.toLocaleString("en-HK")]);
      seen.add(citation.href);
    }
  }
  assert.equal(seen.size, 6);
});

test("Protector: avoid the other $450, split PDF runs and invented headings", () => {
  const row = ["Optional Cover — Cancer and", "250", "450", "Heart Disease Extension*"];
  const quote = "OptionalCover—Cancerand 250 450 HeartDiseaseExtension*";
  const cell = { firstCell: 2, cellCount: 1 };
  const match = findQuoteHighlights([...row,"Section 1 & 5 only","450","810"], quote, cell);
  assert.equal(match.status, "matched");
  assert.equal(match.spans[0].start.run, 2);
  assert.equal(findQuoteHighlights([...row,...row], quote, cell).status, "ambiguous");
  assert.equal(findQuoteHighlights(row, quote, {firstCell: 3, cellCount: 1}).status, "not-found");
  assert.equal(findQuoteHighlights(["All Sections","75","0","1,350"], "AllSections 750 1,350", cell).status, "not-found");
  assert.equal(findQuoteHighlights(["Discount","750","1,350"], "Discount 750 1,350", cell).status, "not-found");
});

test("Protector: preserve all sublimits, permanent resident and local/part-time restrictions and renewal exception", () => {
  const coverage = (i,j) => scopePlanText(p.coverage[i].limit, tiers[j], tiers, "coverage").text;
  for (let i = 0; i < 11; i++) {
    assert.equal(coverage(i, 1) === "不包括", ![0,4].includes(i));
  }
  assert.match(coverage(1,0), /200.*4,000.*100.*500.*10日/);
  assert.match(coverage(2,0), /30,000.*300.*10,000.*25%.*2,500.*12.5%.*1,250/);
  assert.match(coverage(4,1), /香港永久居民不適用.*200,000.*100,000/);
  assert.match(coverage(5,0), /第4日.*200.*6,000/);
  assert.match(coverage(10,0), /另付.*100,000.*5,000/);
  assert.match(p.key_terms.join(" "), /18至70.*本地或兼職.*續保不適用/);
  const dental = evidenceEntries(p).find(e => e.kind === "coverage" && e.index === 3);
  assert.match(reviewedFragments(dental.quote, dental.review).join(" "), /Dental Expenses 1.*Two-thirds.*1,500/);
  assert.doesNotMatch(reviewedFragments(dental.quote, dental.review).join(" "), /200,000/);
});

test("QBE benefit amounts painted first must belong to a whole physical cell beside the selected description", () => {
  for (const [index, amount] of [[3, "1,500"], [9, "500,000"], [10, "100,000"]]) {
    const entry = evidenceEntries(p).find(e => e.kind === "coverage" && e.index === index);
    assert.deepEqual(entry.review.highlight_segments.at(-1), { leadingAmount: amount });
    assert.equal(reviewedFragments(entry.quote, entry.review).at(-1), amount);
    assert.ok(entry.quote.startsWith(amount));
  }
  const label = "Cover oral surgery by a registered dentist";
  const row = ["1,500", "200,000", "Dental Expenses", label];
  const quote = row.join("");
  const segments = [row[2], label, { leadingAmount: row[0] }];
  const physical = (runs, x = 300, y = 200) => runs.map((str, i) => ({
    str, height: 8, width: 80, transform: [8, 0, 0, 8, i ? 50 : x, i ? 200 : y],
  }));
  const hit = findQuoteHighlights(row, quote, segments, physical(row));
  assert.equal(hit.status, "matched");
  assert.deepEqual(hit.spans.map(s => s.start.run), [2, 3, 0]);
  for (const layout of [undefined, physical(row, 30), physical(row, 300, 220)]) {
    assert.notEqual(findQuoteHighlights(row, quote, segments, layout).status, "matched");
  }
  for (const runs of [["1,", "500", ...row.slice(1)], ["1,500200,000", ...row.slice(2)], [...row, ...row]]) {
    assert.notEqual(findQuoteHighlights(runs, quote, segments, physical(runs)).status, "matched");
  }
  assert.notEqual(findQuoteHighlights(row, quote, [label, { leadingAmount: "200,000" }], physical(row)).status, "matched");
});

test("QBE Protector: changing helpers and minimum premium retained on cancellation are form conditions, not add-ons", () => {
  const terms = p.key_terms.filter(t => /更改表/.test(t));
  assert.equal(terms.length, 2);
  for (const tier of tiers) {
    const [change, cancel] = terms.map(t => scopePlanText(t, tier, tiers, "term").text);
    assert.match(change, /受僱日期.*治療或手術.*不保證/);
    assert.match(cancel, /正本.*較遲者.*短期費率.*保留保費 HK\$450/);
  }
  const refs = p.citations.filter(c => terms.includes(c.claim_summary));
  assert.ok(refs.length >= 2);
  assert.ok(refs.every(c => c.page === 1 && c.url.includes("amendment-request")));
  assert.ok(refs.some(c => /minimum retained premium.*450/i.test(c.quote)));
  assert.match(p.coverage.find(c => c.item === "外科手術及住院費用").limit, /每病症.*30,000.*須核對每12個月/);
});
