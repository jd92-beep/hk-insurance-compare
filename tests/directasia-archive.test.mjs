import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { purchaseUrl } from "../src/lib/product-availability.ts";
import { getInsurerColor } from "../src/lib/insurer-colors.ts";
import { evidenceEntries } from "../src/lib/pdf-evidence.ts";
import { externalPageCue } from "../src/lib/external-page-cue.ts";

const p = JSON.parse(readFileSync("public/data/insurance-data.json", "utf8"))
  .products.find(product => product.id === "motor-directasia");

test("Hong Kong DirectAsia: one company number across two names, not a new policy", () => {
  assert.equal(p.insurer_zh, "豐亞保險");
  assert.equal(getInsurerColor(p.insurer), getInsurerColor(p.insurer_zh));
  assert.doesNotMatch(JSON.stringify(p), /達信保險/);
  const entries = evidenceEntries(p);
  const docs = entries.filter(e => e.review);
  assert.deepEqual(docs.map(e => e.page), [57, 183]);
  assert.equal(docs[0].review.coverage_heading, "豐亞保險(香港)有限公司");
  assert.match(docs[0].quote, /138133704-01-2013/);
  assert.match(docs[1].quote, /138133701-06-2017.*立橋保險有限公司/);
  assert.ok(entries.some(e => externalPageCue(e)?.phrase === "Motor Vehicle Liability"));
  assert.match(p.note, /並非車保條款/);
  assert.match(p.coverage[0].limit, /1381337.*2013年1月4日改名.*不是車保生效日/);
});

test("Historical brand must never quote new Well Link or Singapore vehicle premiums", () => {
  assert.equal(p.record_status, "archived");
  assert.equal(p.premium_available, false);
  assert.equal(p.premium_sample, undefined);
  assert.equal(purchaseUrl(p), undefined);
  assert.deepEqual(p.plan_tiers, []);
  assert.equal(p.coverage.length, 1);
  assert.doesNotMatch(p.coverage[0].limit, /HK\$|SGD|S\$/);
});
