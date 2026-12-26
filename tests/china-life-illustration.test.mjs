import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { comparableTiers, scopePlanText } from "../src/lib/plan-scope.ts";
import { isReferenceOnlyProduct, purchaseUrl } from "../src/lib/product-availability.ts";
import { evidenceEntries, findQuoteHighlights, reviewedFragments } from "../src/lib/pdf-evidence.ts";

const product = JSON.parse(readFileSync("public/data/insurance-data.json")).products.find(p => p.id === "life-china-life-overseas");
const annual = { 5: "117,050", 6: "93,200", 8: "74,600", 10: "62,000", 12: "51,300", 15: "42,200", 18: "35,900", 20: "32,500" };

test("202012 illustration: no sales route, live rates or crossed 5-20 year payment schedules", () => {
  assert.equal(isReferenceOnlyProduct(product), true);
  assert.equal(purchaseUrl(product), undefined);
  assert.equal(product.premium_available, false);
  assert.equal(product.premium_sample, undefined);
  const tiers = comparableTiers(product);
  assert.deepEqual(tiers.map(t => t.name), Object.keys(annual).map(year => year + "年供款"));
  for (const tier of tiers) {
    const year = parseInt(tier.name, 10);
    const group = [6, 8, 12, 18].includes(year) ? "C230" : "C234";
    const scoped = (text, field) => scopePlanText(text, tier, tiers, field)?.text;
    const benefits = product.coverage.filter(c => scoped(c.limit, "coverage"));
    assert.equal(benefits.length, 6);
    assert.equal(benefits.filter(c => c.item.includes(group)).length, 5);
    assert.equal(benefits.filter(c => c.item.includes("（" + tier.name + "）")).length, 1);
    assert.equal(product.key_terms.filter(s => scoped(s, "term")).length, 12);
    assert.equal(product.exclusions.filter(s => scoped(s, "term")).length, 1);
    const note = scoped(product.premium_notes, "premium-note");
    assert.deepEqual(Object.values(annual).filter(v => note.includes(v)), [annual[year]]);
    assert.match(note, /40歲非吸煙女性/);
  }
});

test("only the matched term and annual illustration are marked in column-major text", () => {
  const entries = evidenceEntries(product).filter(e => e.review?.premium_cells?.termIllustration);
  assert.equal(entries.length, 8);
  for (const { item, quote, review } of entries) {
    const year = Number(item.match(/(\d+)年供款/)[1]);
    const cells = quote.match(/\d+ years|\S+/g);
    const expected = [year + " years", annual[year]];
    const at = (runs, changes = {}) => findQuoteHighlights(runs, quote, { ...review.premium_cells, ...changes });
    const marked = at(cells);
    assert.equal(marked.status, "matched");
    assert.deepEqual(marked.spans.map(s => cells[s.start.run]), expected);
    assert.deepEqual(reviewedFragments(quote, review), expected);
    assert.equal(at([...cells, ...cells]).status, "ambiguous");
    assert.equal(at(["1" + cells[0], ...cells.slice(1)]).status, "not-found");
    for (const changes of [{ firstCell: 4 }, { cellCount: 1 }, { secondPair: 4 }, { visualRow: true }])
      assert.equal(at(cells, changes).status, "not-found");
  }
});
