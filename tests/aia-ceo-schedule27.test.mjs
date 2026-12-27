import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { comparableTiers, scopePlanText } from "../src/lib/plan-scope.ts";
import { productEvidence } from "../src/components/product/citation/clause-source.ts";
import { evidenceHref } from "../src/lib/pdf-evidence.ts";

const ceo = JSON.parse(readFileSync("public/data/insurance-data.json")).products.find(p => p.id === "high-end-aia-ceo");
const { clauses, entries } = productEvidence(ceo);
const byHref = new Map(entries.map(e => [evidenceHref(ceo.id, e), e]));
const supporting = i => (clauses.supplements.get(i) ?? []).map(x => byHref.get(x.href));
const primary = i => entries.find(e => e.kind === "coverage" && e.index === i);
const compact = text => text.normalize("NFKC").replace(/[\s;。]/gu, "");

test("CEO5 and CEOW5: opening either plan keeps complete shared limitations", () => {
  const tiers = comparableTiers(ceo);
  assert.equal(tiers.length, 2);
  for (const [topic, field] of [["coverage", "coverage"], ["key_terms", "term"], ["exclusions", "term"]]) {
    for (const [index, row] of ceo[topic].entries()) {
      const text = row.limit ?? row;
      if (!text.startsWith("兩個計劃均適用：")) continue;
      for (const tier of tiers) assert.equal(
        compact(scopePlanText(text, tier, tiers, field)?.text ?? ""), compact(text),
        tier.name + " " + topic + "[" + index + "]"
      );
    }
  }
  assert.match(ceo.key_terms[1], /365日.*永久減至.*60%.*29及30項除外/);
  assert.match(ceo.key_terms[2], /15日至70歲/);
  assert.ok(ceo.exclusions.some(item => /受保前.*17歲.*先天性殘疾.*17歲界線/.test(item)));
  assert.ok(ceo.key_terms.some(item => /20日內以書面通知.*90日內/.test(item)));
  assert.ok(ceo.key_terms.some(item => /終身賠償限額.*終止/.test(item)));
});

test("CEO5: schedule rows, exceptions and original sources remain distinct after release splitting", () => {
  assert.equal(ceo.coverage.length, 38);
  for (const e of entries.filter(e => e.kind !== "source")) {
    assert.ok(e.review && e.page && e.reviewKey && e.fingerprint, e.item);
    assert.equal(e.url.split("#page=")[1], String(e.page));
  }
  for (const topic of ["key_terms", "exclusions"]) {
    for (const [i, c] of clauses[topic].entries()) {
      assert.ok(c.exact && byHref.get(c.href)?.review, topic + i);
      const hrefs = [c.href, ...(c.related ?? []).map(r => r.href)];
      assert.equal(hrefs.length, ceo.citations.filter(c => c.claim_field === topic + "[" + i + "]").length);
      assert.ok(hrefs.every(h => byHref.get(h)?.review));
    }
  }
  for (let i = 0; i < ceo.coverage.length; i++) {
    assert.equal(supporting(i).length, ceo.citations.filter(c => c.claim_field === "coverage[" + i + "]").length);
    if (i !== 2) assert.ok(primary(i).review.coverage_heading);
    for (const s of supporting(i)) {
      assert.ok(s.item.startsWith("條款對照："));
      if (s.review.source !== primary(i).review.source) {
        assert.equal(s.review.related_coverage, primary(i).reviewKey);
      }
    }
  }
  assert.match(primary(0).review.coverage_heading, /Overall Lifetime Limit.*Annual Limit/s);
  assert.match(primary(5).limit, /原墊底費減10%.*折扣歸零.*並非保費折扣/);
  assert.match(primary(8).limit, /每日 HK\$800.*90日/);
  assert.match(primary(9).limit, /每日 HK\$2,000.*每次住院最多10日/);
  assert.match(primary(13).limit, /第11項.*每年限一項/);
  assert.match(primary(16).limit, /80,000.*60日.*轉介/);
  assert.match(primary(25).limit, /50,000.*6,250/);
  assert.match(primary(26).limit, /100,000.*12,500.*每年30次/);
  assert.match(primary(27).limit, /中文.*超過6個月.*英文.*6個月.*剛滿6個月.*確認/);
  assert.ok(supporting(27).some(e => e.page === 9 && e.quote.includes("continued for 6 months")));
  assert.ok(supporting(27).some(e => e.quote.includes("24 months per life")));
  assert.match(primary(31).limit, /5,000,000.*625,000.*超過5日/);
  assert.match(primary(37).limit, /66歲.*5,600.*12,000.*花旗.*已選門診/);
  assert.ok(supporting(37).some(e => e.page === 20 && e.quote.includes("choose Outpatient Benefits")));
  for (const ix of [30,35,37]) assert.ok(supporting(ix).some(e => e.page === 11));
  for (const ix of [33,34,35,36,37]) assert.match(primary(ix).item, /^選購/);
});
