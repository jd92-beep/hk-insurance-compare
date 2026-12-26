import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { evidenceEntries } from "../src/lib/pdf-evidence.ts";
import { externalPageCue } from "../src/lib/external-page-cue.ts";

const {products} = JSON.parse(readFileSync("public/data/insurance-data.json"));
const cues = JSON.parse(readFileSync("src/lib/generated/external-page-cues.json"));

test("indexed PDF text is bound to one source and page, never a verified PDF highlight", () => {
  const keys = new Set(Object.keys(cues));
  for (const p of products) {
    for (const entry of evidenceEntries(p)) {
      if (!keys.has(entry.fingerprint)) continue;
      const cue = externalPageCue(entry);
      assert.equal(cue.product, p.id);
      assert.match(cue.asOf, /^\d{4}-\d{2}-\d{2}$/);
      assert.match(entry.url, /^https:\/\//);
      assert.ok(entry.page && entry.quote.includes(cue.phrase) && cue.phrase.length >= 8);
      if (cue.heading) assert.ok(cue.phrase.includes(cue.heading) && cue.heading.length >= 3);
      if (cue.treatmentTable) assert.ok(cue.heading && entry.page === 7 && /港元/.test(cue.phrase));
      assert.equal(entry.review, undefined);
      keys.delete(entry.fingerprint);
    }
  }
  assert.deepEqual([...keys], []);
});

test("changing any TL3 row invalidates its old search phrase", () => {
  const p = products.find(p => p.id === "life-blue");
  const row = evidenceEntries(p)[0];
  assert.ok(externalPageCue(row));
  for (const change of [{page:99},{limit:"changed"},{quote:"no longer current"}]) {
    const updated = {...p,coverage:[{...p.coverage[0],...change}]};
    assert.equal(externalPageCue(evidenceEntries(updated)[0]), undefined);
  }
});

test("Blue 109 keeps the two public texts distinct; neither is a PDF highlight", () => {
  const p = products.find(p => p.id === "critical-illness-blue");
  assert.equal(p.record_status, "unverified");
  assert.match(p.coverage[6].limit, /隨即身故.*主約.*概要另列須危疾賠償應付/);
  assert.match(p.coverage[7].limit, /簽發或復效.*第2保單年度.*未必同日/);
  const entries = evidenceEntries(p);
  for (const [term,page] of [[/and a Critical Illness Benefit is payable/,4],[/2nd policy year/,2],[/from one \(1\) year after the Policy Issue Date/,3]]) {
    const row = entries.find(e => term.test(e.quote) && e.page === page);
    assert.ok(externalPageCue(row));
    assert.equal(row.review, undefined);
  }
});


test("PA1 double indemnity qualifies the accident date in the policy, not an automatic deadline for death", () => {
  const p = products.find(p => p.id === "accident-blue");
  assert.match(p.coverage[4].limit, /180日.*30日內發生意外.*概要則以身故情況/);
  assert.match(p.coverage[6].limit, /傷殘.*燒傷.*不再另付/);
  for (const term of [/the Accident happens within 30 days/, /death occurs when:.*Travelling overseas/,/Third Degree Burns The damage/]) {
    const row = evidenceEntries(p).find(e => term.test(e.quote));
    assert.ok(externalPageCue(row));
  }
});


test("GL29: delivery, calendar days and conversion are page-specific external cues", () => {
  const p = products.find(x => x.id === "life-generali");
  const refs = evidenceEntries(p).filter(e => e.kind === "citation" &&
    e.url.startsWith("https://www.ia.org.hk/tc/legislative_framework/files/GL29.pdf"));
  for (const [phrase, page] of [["交付予保單持有人",6],["通知書當天",7],["行使轉換權",6]]) {
    const entry = refs.find(e => externalPageCue(e)?.phrase.includes(phrase));
    assert.equal(entry.page,page);
    assert.equal(entry.review,undefined);
    assert.ok(entry.url.endsWith("#page=" + page));
  }
});
