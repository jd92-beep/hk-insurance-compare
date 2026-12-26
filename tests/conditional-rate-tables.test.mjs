import { requiresPrivatePdf } from './helpers/pdf-test-scope.mjs';
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { visiblePdfText } from "../src/lib/pdf-visible-text.ts";
import { evidenceEntries, findQuoteHighlights } from "../src/lib/pdf-evidence.ts";
import { premiumAgeOnRow } from "../src/lib/pdf-coverage-heading.ts";
import { comparableTiers, scopePlanText } from "../src/lib/plan-scope.ts";
import { extractItemPrice } from "../src/lib/price-sorting.ts";
import { premiumLabel } from "../src/lib/catalogue-sort.ts";

const data = JSON.parse(readFileSync("public/data/insurance-data.json"));
const ceo = data.products.find(p => p.id === "high-end-aia-ceo");

test("CEO5: distributor examples cannot become universal minima or another plan's annual premium", () => {
  const tiers = comparableTiers(ceo);
  assert.equal(tiers.length, 2);
  assert.equal(premiumLabel(ceo), "需個別報價（有例子）");
  for (const tier of tiers) {
    const worldwide = tier.name.includes("環球");
    const price = scopePlanText(ceo.premium_notes, tier, tiers, "premium").text;
    assert.match(price, /花旗香港渠道.*30歲.*2026-07-15/);
    assert.equal(price.includes("17,920"), !worldwide);
    assert.equal(price.includes("36,160"), worldwide);
    assert.equal(extractItemPrice(ceo, tier).numericPrice, null);
    const area = scopePlanText(ceo.coverage.find(c => c.item === "保障地域").limit, tier, tiers).text;
    assert.equal(area.includes("不包括美國"), !worldwide);
  }
});

test("CEO5: only visible rates are selectable and age is next to the reviewed amounts", { skip: requiresPrivatePdf }, async () => {
  const samples = evidenceEntries(ceo).filter(e => e.review?.premium_age);
  assert.deepEqual(samples.map(e => e.review.premium_age).sort(), ["30", "30", "60", "60"]);
  const file = samples[0].url.split("#")[0];
  const task = getDocument({ data: new Uint8Array(readFileSync("public" + file)), verbosity: 0 });
  try {
    const pdf = await task.promise, page = await pdf.getPage(17);
    const content = await visiblePdfText(pdf, page);
    const runs = content.items.map(item => item.str);
    const row = runs.join("").replace(/\s/g, "");
    assert.equal(row.includes("57,76025,60023,04016,064"), false, "hidden superseded price layer");
    for (const e of samples) {
      assert.equal(e.page, 17);
      const age = e.review.premium_age;
      assert.ok(e.item.includes(age + "歲"));
      const worldwide = e.item.includes("環球");
      const amounts = ceo.premium_sample.rows.filter(row => row.plan.includes("環球") === worldwide)
        .map(row => row["age" + age]);
      assert.equal(amounts.length, 4);
      assert.deepEqual(e.quote.trim().split(/\s+/).map(value => Number(value.replaceAll(",", ""))), amounts);
      const hit = findQuoteHighlights(runs, e.quote);
      assert.equal(hit.status, "matched");
      assert.ok(premiumAgeOnRow(content, hit.spans[0], age));
      assert.equal(premiumAgeOnRow(content, hit.spans[0], String(Number(age) + 1)), undefined);
    }
  } finally { await task.destroy(); }
});

test('CEO5: reviewed age, tiers and recorded row amounts remain bound (metadata only)', () => {
  const samples = evidenceEntries(ceo).filter(e => e.review?.premium_age);
  assert.deepEqual(samples.map(e => e.review.premium_age).sort(), ['30','30','60','60']);
  for (const e of samples) {
    assert.equal(e.page,17);
    const age=e.review.premium_age;
    assert.ok(e.item.includes(age+'歲'));
    const worldwide=e.item.includes('環球');
    const amounts=ceo.premium_sample.rows.filter(row=>row.plan.includes('環球')===worldwide).map(row=>row['age'+age]);
    assert.equal(amounts.length,4);
    assert.deepEqual(e.quote.trim().split(/\s+/).map(value=>Number(value.replaceAll(',',''))),amounts);
  }
});
