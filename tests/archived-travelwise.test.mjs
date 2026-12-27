import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { evidenceEntries, findQuoteHighlights, isTierRow, reviewedFragments } from "../src/lib/pdf-evidence.ts";
import { coverageSupplementLinks } from "../src/components/product/citation/clause-source.ts";
import { publicSourceLink } from "../src/lib/public-source-link.ts";
import { validateTravelWiseRows } from "../scripts/check_public_physical.mjs";

const columns = ["基本", "優悠", "超卓"];
const segment = { row: "取消旅程", columns, values: ["不適用", "不適用", "$20,000"] };
const cell = (str, x, y) => ({ str, width: 28, height: 10, transform: [10, 0, 0, 10, x, y] });
// Output order in the PDF does not reflect row order.
const layout = [
  ...columns.map((title, i) => cell(title, 200 + i * 80, 100)),
  cell("不適用", 200, 80), cell("不適用", 200, 60),
  cell("不適用", 280, 80), cell("不適用", 280, 60),
  cell("$30,000", 360, 95), cell("$20,000", 360, 80), cell("$20,000", 360, 60),
  cell("a.", 10, 80), cell("取消旅程", 50, 80), cell("b.", 10, 60), cell("旅程中斷", 50, 60),
];
const quote = "不適用$30,000$20,000$20,000";
const match = (items, part = segment, excerpt = quote) =>
  findQuoteHighlights(items.map(i => i.str), excerpt, [part], items);

test("the benefit name determines which identical figure belongs to the selected row", () => {
  for (const [row, expected] of [["取消旅程", [11, 3, 5, 8]], ["旅程中斷", [13, 4, 6, 9]]]) {
    const part = { ...segment, row };
    const found = match(layout, part);
    assert.equal(found.status, "matched");
    assert.deepEqual(found.spans.map(s => s.start.run), expected);
    assert.deepEqual(reviewedFragments(quote, { highlight_segments: [part] }), [row, ...part.values]);
  }
});

test("never fall back to a nearby amount if the three-tier heading, baseline or quote is invalid", () => {
  const runs = layout.map(i => i.str);
  assert.notEqual(findQuoteHighlights(runs, quote, [segment]).status, "matched");
  for (const broken of [
    layout.with(8, cell("$20,000", 360, 60)),
    layout.with(8, cell("$20,000", 300, 80)),
    layout.with(8, cell("$20,000", NaN, 80)),
    layout.with(0, layout[1]).with(1, layout[0]).map((it, i) => i < 2 ? cell(it.str, 200 + 80 * i, 100) : it),
    layout.with(2, cell("超卓", 360, 130)),
    layout.with(11, cell("錯誤標題", 50, 80)),
    [...layout, cell("取消旅程", 50, 30)],
    [...layout, cell("額外值", 130, 80)],
    [...layout, ...layout],
  ]) assert.notEqual(match(broken).status, "matched");
  assert.notEqual(match(layout, segment, "不適用$30,000").status, "matched");
  for (const wrong of [
    { columns: [...columns].reverse() }, { row: "" }, { values: ["不適用", "不適用", "不適用"] },
    { values: ["不適用", "不適用", "$20"] }, { values: ["不適用", "不適用", "$20,00"] },
    { values: ["不適用", "$20,000"] }, { extra: "wrong" },
  ]) assert.notEqual(match(layout, { ...segment, ...wrong }).status, "matched");
});

test("every historical TravelWise anchor resolves to its own issuer page and a scoped recorded highlight", () => {
  const p = JSON.parse(readFileSync("public/data/insurance-data.json")).products.find(p => p.id === "travel-aig");
  assert.equal(p.record_status, "discontinued");
  assert.doesNotMatch(p.document_name, /最新/);
  const rows = evidenceEntries(p).filter(e => e.kind !== "source" && e.url.startsWith("/docs/"));
  const tiers = rows.filter(e => e.review?.highlight_segments?.every(isTierRow));
  assert.equal(tiers.length, 16);
  assert.ok(rows.every(e => e.kind !== "coverage" || e.review?.coverage_heading));
  assert.ok(rows.some(e => e.review?.scan_regions && e.page === 24));
  for (const e of rows) {
    const source = publicSourceLink(e.url, e.page, true);
    assert.equal(source?.historical, true);
    assert.equal(source.url, e.review.source + "#page=" + e.page);
  }
  const supplements = coverageSupplementLinks(p);
  for (const e of tiers) {
    validateTravelWiseRows(e, p, e.review.highlight_segments);
    const parent = Number(p.citations[e.index].claim_field.match(/\d+/)[0]);
    assert.ok(supplements.get(parent).some(s => s.href.includes("ref=" + e.fingerprint)));
    assert.equal(publicSourceLink(e.review.source, e.page, true).historical, true);
  }
  const cancellation = tiers.find(e => p.citations[e.index].claim_field === "coverage[4]");
  const interruption = tiers.find(e => p.citations[e.index].claim_field === "coverage[11]");
  assert.throws(() => validateTravelWiseRows(cancellation, p, interruption.review.highlight_segments));
  assert.match(p.coverage[8].limit, /90日.*3個月/);
  assert.match(p.coverage[5].limit, /每件.*3,000/);
  assert.match(p.key_terms[6], /單張.*合併本一般取消未列/);
  assert.match(p.key_terms[11], /10日.*單張.*不適用/);
});
