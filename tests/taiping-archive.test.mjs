import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { comparableTiers, scopePlanText } from "../src/lib/plan-scope.ts";
import { isReferenceOnlyProduct, purchaseUrl } from "../src/lib/product-availability.ts";
import { evidenceEntries } from "../src/lib/pdf-evidence.ts";

const p = JSON.parse(readFileSync("public/data/insurance-data.json")).products.find(p => p.id === "travel-cntaiping");

test("Taiping 2019: do not price, rank or sell from a distributor copy or historical tariff", () => {
  assert.ok(isReferenceOnlyProduct(p));
  assert.equal(purchaseUrl(p), undefined);
  assert.equal(p.premium_available, false);
  assert.match(p.note, /連續10小時.*超過10小時/);
  const tariffs = evidenceEntries(p).filter(e => e.review?.scan_regions);
  assert.equal(tariffs.length, 8);
  assert.ok(tariffs.every(e => e.page === 2 && e.url.endsWith("012021.pdf#page=2")));
});

test("Taiping: keep all four benefit columns, days and scanned historical examples separate", () => {
  const tiers = comparableTiers(p);
  assert.deepEqual(tiers.map(t => t.name), ["尊貴計劃", "優越計劃", "標準計劃", "中國計劃"]);
  for (const [i, tier] of tiers.entries()) {
    const scope = (text, kind) => scopePlanText(text, tier, tiers, kind)?.text;
    const benefit = title => scope(p.coverage.find(b => b.item === title).limit, "coverage");
    const note = scope(p.premium_notes, "premium-note");
    assert.ok(note.includes("非現價") && note.includes("單次3日HK$" + [148,126,76,60][i]));
    assert.equal(note.includes("全年18至70歲HK$"), i !== 3);
    assert.ok(benefit("海外醫療").includes(["1,000,000","500,000","300,000","300,000"][i]));
    assert.equal(benefit("延誤取消旅程").includes("不適用"), i > 1);
    assert.ok(benefit("行程延誤津貼").includes("超過連續6小時"));
    assert.equal(benefit("延誤取消旅程").includes("一經索償保單隨即終止"), i < 2);
    assert.equal(benefit("延誤額外海外住宿").includes("不得高於原訂房級"), i < 3);
    assert.equal(benefit("延誤額外公共交通費").includes("另購單程經濟艙"), i < 3);
    assert.equal(benefit("住院及強制隔離津貼").includes("家居隔離不保"), i < 3);
    assert.match(benefit("行李延誤"), /寄艙行李.*書面證明.*抵達最終目的地後/);
    assert.match(benefit("取消旅程"), /24小時.*一經索償保單終止/);
    assert.match(benefit("縮短旅程"), /直接返港/);
    assert.equal(benefit("個人行李及物品").includes("手機一部HK$3,000"), i === 0);
    const terms = p.key_terms.map(s => scope(s, "term")).join(" ");
    assert.ok(terms.includes(i === 3 ? "連續60日" : "連續182日"));
    assert.equal(terms.includes("每程最多連續100日"), i !== 3);
  }
});
