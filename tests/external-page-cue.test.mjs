import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { evidenceEntries, resolveEvidence } from "../src/lib/pdf-evidence.ts";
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


test("Blue 109 retains age limits, early termination and both versions of the payment FAQ", () => {
  const p = products.find(x => x.id === "critical-illness-blue");
  assert.equal(p.premium_available, false);
  assert.match(p.coverage[4].limit, /期滿日為109%.*第十年95%/);
  assert.match(p.coverage[2].limit, /腎上腺.*睪丸.*完整切除.*脂肪瘤.*非另設限額/);
  assert.match(p.key_terms[11], /30個工作天.*簽發日起120個工作天/);
  assert.match(p.exclusions[2], /滿8歲前已顯現或確診.*先天/);
  assert.match(p.exclusions[6], /最後復效較後者.*未求診/);
  assert.match(p.key_terms[18], /首個保單週年.*第2個週年.*可能不是同一版本/);
  const entries = evidenceEntries(p).filter(e => e.kind !== "source");
  const faqs = entries.filter(e => e.kind === "citation" && p.citations[e.index].claim_field === "key_terms[18]");
  assert.equal(faqs.length, 2);
  assert.match(faqs[0].quote, /first policy anniversary/);
  assert.match(faqs[1].quote, /第2個周年起/);
  assert.ok(faqs.every(e => e.page === null && !e.review && !externalPageCue(e)));
  const rows = entries.filter(e => e.page);
  assert.equal(rows.length, 146);
  assert.ok(rows.every(e => !e.review && externalPageCue(e)?.asOf === "2026-11-12"));
  assert.ok(rows.some(e => e.page === 15 && e.quote.includes("Age of eight")));
});

test("PAP032024 page cues use the linked edition, not wording taken from the short PA.pdf path", () => {
  const p = products.find(row => row.id === "accident-dah-sing");
  const refs = evidenceEntries(p).filter(e => e.kind === "citation" && e.document.includes("PAP032024"));
  const translation = refs.find(e => e.page === 13 && e.quote.includes("如與英文原文"));
  const passenger = refs.find(e => e.page === 11 && e.quote.includes("有牌照運載公眾"));
  assert.equal(translation.quote, "如與英文原文有任何歧異，概以英文為準");
  assert.equal(passenger.quote, "有牌照運載公眾而非承包或供私人使用");
  for (const e of [translation, passenger]) {
    assert.match(decodeURIComponent(e.url), /心意保.*2023年8月1日.*2023年11月1日/);
    assert.ok(e.quote.includes(externalPageCue(e).phrase));
    assert.equal(e.review, undefined);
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


test("PA1 distinguishes the two summary clauses and the contract's diagnosis date", () => {
  const p = products.find(row => row.id === "accident-blue");
  assert.equal(p.premium_available, false);
  assert.equal(p.record_status, "unverified");
  assert.match(p.coverage[5].limit, /加保生效起30日內確診.*之前保障期保額2%.*第2頁.*等候期.*第5頁.*提出索償時間/);
  assert.match(p.coverage[8].limit, /流行性腮腺炎（Mumps）.*鼠疫（Plague）.*文字擷取結果不一致.*不能據此推斷腦膜炎也受保/);
  assert.ok(!p.citations.some(c => c.quote.includes("流行性腦膜炎")));
  const entries = evidenceEntries(p).filter(e => e.kind !== "source" && e.page);
  const clause = entries.find(e => e.quote === "上一個保單保障期的保障額的百分之二");
  assert.match(clause.item, /第7\.2\(a\)條加保.*生效起30日內確診指定傳染病.*之前保障期保額2%/);
  assert.equal(externalPageCue(clause)?.phrase, clause.quote);
  assert.match(clause.url, /PersonalAccident-PolicyProvision-SC\.pdf#page=3$/);
  assert.equal(clause.review, undefined);
  const stale = new URLSearchParams({ product: p.id, kind: clause.kind, entry: String(clause.index), ref: "3f4130cf3e4e0e0f" });
  assert.deepEqual(resolveEvidence(p, stale), { status: "changed" });
  const summary = entries.find(e => e.quote === "limited to 2% of the Sum Assured before the increase");
  assert.match(summary.item, /加保生效起30日內提出.*索償.*加保前保額2%.*主約.*確診日期/);
  assert.equal(summary.page, 5);
  assert.ok(externalPageCue(summary));
  const cn = entries.find(e => e.kind === "citation" && e.index === 36);
  assert.match(cn.url, /PersonalAccident-PolicyProvision-SC\.pdf#page=3$/);
  assert.equal(externalPageCue(cn)?.phrase, "2.7 傳染疾病賠償");
  assert.equal(externalPageCue(cn)?.asOf, "2026-12-27");
  assert.equal(cn.review, undefined);
  const before = new URLSearchParams({ product: p.id, kind: "citation", entry: "36", ref: "4978029f90bc2634" });
  assert.deepEqual(resolveEvidence(p, before), { status: "changed" });
  before.set("ref", cn.fingerprint);
  assert.equal(resolveEvidence(p, before).entry?.quote, "2.7 傳染疾病賠償");
  assert.ok(p.citations.some(c => c.claim_field === "coverage[8]" && c.quote.includes("c) Mumps")));
  assert.ok(p.citations.some(c => c.claim_field === "coverage[8]" && c.quote.includes("h) Plague")));
  assert.match(p.key_terms[7], /30個工作天.*下次保費到期日或續保日/);
  assert.match(p.key_terms[10], /送出保單.*送達/);
  assert.match(p.exclusions[3], /無酬.*無保障應付/);
  assert.match(p.exclusions[4], /簽發.*復效.*增加保額.*最遲/);
  assert.equal(entries.length, 121);
  assert.ok(entries.every(e => !e.review && externalPageCue(e)));
  for (const [part, page] of [["reinstatement date or an increase", 2],
    ["the diagnosis of the covered infectious disease", 4], ["submits a claim for the Infectious", 5]]) {
    assert.ok(entries.some(e => e.page === page && e.quote.includes(part) &&
      e.kind === "citation" && p.citations[e.index].claim_field === "coverage[5]"));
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

test("TL3 separates the 260519 renewal, reinstatement, claim and suicide conditions", () => {
  const p = products.find(row => row.id === "life-blue");
  assert.equal(p.record_status, "unverified");
  assert.equal(p.premium_available, false);
  assert.match(p.premium_range, /健康.*身高.*體重/);
  assert.match(p.coverage[3].limit, /96歲生日前.*毋須再交.*100歲.*並非保證原價/);
  assert.match(p.premium_notes, /保額.*年期.*年齡.*重訂.*毋須再交/);
  assert.doesNotMatch(p.premium_notes, /承保條件調整/);
  assert.match(p.key_terms[5], /24個月.*自費.*可保證明.*復效期間無保障/);
  assert.match(p.key_terms[6], /在生.*記錄.*均分/);
  assert.match(p.key_terms[9], /註冊醫生.*索償人負擔/);
  assert.match(p.key_terms[10], /兩年.*並非.*36個月/);
  assert.match(p.exclusions[0], /36個月.*神志.*扣欠款.*不計利息.*現行保障期/);
  const rows = evidenceEntries(p).filter(e => e.kind !== "source" && e.page);
  assert.equal(rows.length, 50);
  assert.ok(rows.every(e => !e.review && externalPageCue(e)?.asOf === "2026-11-07"));
  assert.ok(rows.some(e => e.page === 4 && e.quote.includes("attained Age and applicable premium rates")));
  assert.ok(rows.some(e => e.page === 2 && e.quote.includes("whether sane or insane")));
});
