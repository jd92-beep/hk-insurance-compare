import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { premiumAnchor } from "../src/lib/vhis-premium-anchors.ts";
import { findQuoteHighlights, reviewedFragments } from "../src/lib/pdf-evidence.ts";

const cert = "S00021-01-000-02";
const proofs = JSON.parse(readFileSync("src/lib/generated/vhis-anchors/S00021.json"));
const { officialUrl } = proofs[cert];
const get = (age, monthly = false, source = proofs) =>
  premiumAnchor(source, cert, officialUrl, age, undefined, false, monthly);

test("China Life: highlight only the two matching age/value pairs, including short rows", () => {
  for (const monthly of [false, true]) {
    for (let age = 0; age <= 99; age++) {
      const { page, quote, selection, rates, renewalOnly } = get(age, monthly);
      const cells = quote.split(/\s+/);
      const marked = findQuoteHighlights(cells, quote, selection);
      assert.equal(marked.status, "matched");
      const excerpts = marked.spans.map(span => cells[span.start.run]);
      assert.equal(page, monthly ? 2 : 1);
      assert.equal(renewalOnly, age > 80);
      const label = String(age) + (age > 80 ? "*" : "");
      assert.deepEqual(excerpts, [label, rates[0].slice(3), label, rates[1].slice(3)]);
      assert.deepEqual(reviewedFragments(quote, { premium_cells: selection }), excerpts);
      assert.equal(selection.secondPair - selection.firstCell, age % 34 >= 32 ? 4 : 6);
    }
  }
  assert.deepEqual(get(30).rates, ["HK$1,949", "HK$2,462"]);
  assert.deepEqual(get(60, true).rates, ["HK$551.06", "HK$531.05"]);
  assert.equal(get(100), null);
});

test("China Life: refuse mismatched half, age, cells or payment period", () => {
  const { quote, selection } = get(60);
  const cells = quote.split(/\s+/);
  for (const bad of [{ secondPair: 6 }, { cellCount: 3 }, { secondPair: 10 }, { visualRow: true }])
    assert.equal(findQuoteHighlights(cells, quote, { ...selection, ...bad }).status, "not-found");
  const changed = structuredClone(proofs);
  changed[cert].rows[60][0] = 2;
  assert.equal(get(60, false, changed), null);
  cells[selection.secondPair] = "61";
  changed[cert].rows[60] = [1, cells.join(" ")];
  assert.equal(get(60, false, changed), null);
  assert.equal(findQuoteHighlights(cells, cells.join(" "), selection).status, "not-found");
});

test("China Life flexi: a monthly click changes both the document and the actual level", () => {
  for (const base of ["F00024", "F00030"]) {
    const levels = JSON.parse(readFileSync("src/lib/generated/vhis-anchors/" + base + ".json"));
    assert.equal(Object.keys(levels).length, base === "F00024" ? 1 : 4);
    for (const [i, key] of Object.keys(levels).sort().entries()) {
      const proof = levels[key];
      const at = (age, monthly) => premiumAnchor(levels, key, proof.officialUrl, age, undefined, 0, monthly);
      for (let age = 0; age <= 99; age++) {
        const annual = at(age, false);
        const month = at(age, true);
        assert.equal(annual.officialUrl, proof.officialUrl);
        assert.notEqual(annual.localUrl, month.localUrl);
        assert.notEqual(annual.sha256, month.sha256);
        assert.equal(month.page, 2 + 2 * i);
        assert.equal(month.period, "monthly");
        assert.equal(month.officialUrl, proof.monthly.issuer.officialUrl);
        assert.equal(annual.renewalOnly, age > 80);
        assert.equal(month.renewalOnly, age > 80);
        const hk = value => Number(value.slice(3).replaceAll(",", ""));
        // Integer basis avoids binary rounding of half cents in the printed factor.
        assert.deepEqual(month.rates.map(hk), annual.rates.map(v => Math.round(hk(v) * 87 / 10) / 100));
      }
      const oldHash = proof.monthly.issuer.sha256;
      proof.monthly.issuer.sha256 = proof.sha256;
      assert.equal(at(30, true), null);
      assert.ok(at(30, false));
      proof.monthly.issuer.sha256 = oldHash;
      proof.monthly.rows[30][0] += 2;
      assert.equal(at(30, true), null);
    }
  }
});

test("A fragmented issuer amount can span multiple whole runs but never take another cell", () => {
  const quote = "32 292.49 66 1,325.53 32 385.50 66 1,102.03";
  const selection = { firstCell: 0, secondPair: 4, cellCount: 4 };
  const cells = ["32", "292.49", "66", "1,325.53", "32", "385.5", "0", "66", "1", ",", "102.03"];
  const good = findQuoteHighlights(cells, quote, selection);
  assert.equal(good.status, "matched");
  assert.equal(good.spans.length, 4);
  assert.equal(good.spans[3].start.run, 5);
  assert.equal(good.spans[3].end.run, 6);
  cells.splice(6, 2, "066");
  assert.equal(findQuoteHighlights(cells, quote, selection).status, "not-found");
});
