import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { comparableTiers, scopePlanText } from "../src/lib/plan-scope.ts";
import { evidenceEntries } from "../src/lib/pdf-evidence.ts";
import { extractItemPrice } from "../src/lib/price-sorting.ts";

const p = JSON.parse(readFileSync(new URL("../public/data/insurance-data.json", import.meta.url)))
  .products.find(row => row.id === "accident-zurich");
const tiers = comparableTiers(p);
const entries = evidenceEntries(p);
function benefit(item, index) {
  const row = p.coverage.find(c => c.item === item);
  assert.ok(row, item);
  return scopePlanText(row.limit, tiers[index], tiers)?.text;
}
function proof(item, page, code) {
  const row = entries.find(e => e.kind === "coverage" && e.item === item);
  assert.ok(row?.review);
  assert.equal(row.page, page);
  assert.ok(row.document.endsWith("PAM-DIR-002-08-2025-" + code));
  return row;
}

test("Breezy Care: neither the name nor the version suffix combines the two contracts", () => {
  assert.equal(tiers.length, 5);
  assert.doesNotMatch(JSON.stringify(p), /易領保|樂安居|不設每日賠償限額及分項上限/);
  assert.equal(extractItemPrice(p).numericPrice, null);
  const death = "意外身故及永久傷殘｜個人";
  const family = "意外身故及永久傷殘｜全家總限額";
  assert.match(proof(death, 20, "02").url, /individual-pam-dir-002-07-2025/);
  assert.match(proof(family, 21, "01").url, /info-pam-dir-002-08-2025/);
  assert.equal(benefit(death, 4), undefined);
  assert.equal(benefit(family, 1), undefined);
  assert.match(benefit(death, 1), /1,000,000.*1,500,000.*2,000,000/);
  assert.match(benefit(death, 2), /300,000/);
  assert.match(benefit(family, 3), /5,000,000.*3,000,000.*共用.*500,000/);
  assert.match(benefit(family, 4), /8,000,000.*3,500,000.*共用.*500,000/);
  assert.equal(benefit("學校活動額外身故或永久傷殘｜個人", 3), undefined);
});

test("Breezy Care: distinguish accident limits, shared annual totals and hospital cash", () => {
  assert.match(benefit("意外醫療年度總額｜個人", 1), /150,000.*200,000.*300,000/);
  assert.match(benefit("意外住院費用｜個人", 1), /10,000.*15,000.*20,000/);
  assert.match(benefit("意外門診治療｜個人", 1), /3,000.*4,500.*6,000/);
  assert.match(benefit("門診年度合計上限｜個人", 1), /25,000.*35,000.*50,000/);
  for (const index of [3, 4]) {
    assert.match(benefit("意外門診治療｜家庭及大家庭", index), /同次意外所有幼青共.*3,000.*成人.*7,500.*長者.*5,000/);
    assert.match(benefit("意外醫療年度總額｜家庭及大家庭", index), /幼青共.*120,000.*300,000.*200,000/);
    assert.match(benefit("長者指定疾病致意外受傷津貼｜家庭及大家庭", index), /1,500.*3,000/);
  }
  assert.match(benefit("意外住院現金｜個人", 1), /500.*31日.*香港公立/);
  assert.match(benefit("意外住院現金｜個人", 2), /400.*45日.*香港公立/);
  assert.match(benefit("額外海外住院費｜個人", 1), /30日/);
  assert.match(benefit("緊急醫療運送或運返", 1), /90天/);
  assert.match(benefit("自選每週入息保障｜個人", 1), /自選.*首3天.*7天.*52週/);
  assert.equal(benefit("自選每週入息保障｜個人", 2), "不適用");
  assert.match(proof("自選每週入息保障｜個人", 21, "02").quote, /第6節.*52週/);
  assert.match(proof("自選每週入息保障｜家庭及大家庭", 22, "01").quote, /第6節.*52週/);
  assert.match(benefit("近親探望", 0), /超過3天/);
  const clauses = p.citations.filter(c => c.quote.includes("over3consecutivedays"));
  assert.deepEqual(clauses.map(c => c.page), [11, 12]);
});
