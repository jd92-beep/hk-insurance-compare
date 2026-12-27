import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { comparableTiers, scopePlanText } from "../src/lib/plan-scope.ts";
import { isReferenceOnlyProduct, purchaseUrl } from "../src/lib/product-availability.ts";
import { evidenceEntries } from "../src/lib/pdf-evidence.ts";

const { products } = JSON.parse(readFileSync("public/data/insurance-data.json"));
const product = id => products.find(item => item.id === id);
const p = product("travel-cntaiping");

test("Taiping 2019: do not price, rank or sell from a distributor copy or historical tariff", () => {
  assert.ok(isReferenceOnlyProduct(p));
  assert.equal(purchaseUrl(p), undefined);
  assert.equal(p.premium_available, false);
  assert.match(p.note, /連續10小時.*超過10小時/);
  const scans = evidenceEntries(p).filter(e => e.review?.scan_regions);
  const tariffs = scans.filter(e => p.citations[e.index].claim_field === "premium_notes");
  assert.equal(tariffs.length, 8);
  const threshold = scans.filter(e => p.citations[e.index].claim_field === "coverage[11]");
  assert.equal(threshold.length, 1);
  assert.match(threshold[0].quote, /more than 10 hours/);
  assert.match(p.citations[5].quote, /八十二\(182\)天/);
  assert.match(p.citations[41].quote, /一百八十.{0,2}180/);
  const ages = scans.filter(e => e.page === 1);
  assert.deepEqual(ages.map(e => p.citations[e.index].claim_field).sort(), ["key_terms[22]", "key_terms[25]", "key_terms[26]"]);
  assert.ok(ages.every(e => /below 18 or above 75|under the age of 18/.test(e.quote)));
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
    assert.match(benefit("個人金錢"), /兒童.*成人保費.*50%/);
    assert.match(benefit("海外求診交通"), /緊急交通/);
    assert.equal(benefit("滑雪項目").includes("全場關閉"), i < 2);
    assert.equal(benefit("個人行李及物品").includes("手機一部HK$3,000"), i === 0);
    const terms = p.key_terms.map(s => scope(s, "term")).join(" ");
    assert.match(terms, /保單生效時須適合旅遊/);
    assert.match(terms, /剛滿18歲/);
    assert.match(terms, /剛滿75歲/);
    assert.ok(terms.includes(i === 3 ? "連續60日" : "連續182日"));
    assert.equal(terms.includes("每程最多連續100日"), i !== 3);
  }
});

test("Taiping HK: use the certified cancellation clause, not the proposal's longer notice window", () => {
  const medical = product("medical-china-taiping");
  const refs = evidenceEntries(medical).filter(e =>
    e.kind === "citation" && medical.citations[e.index].claim_field === "key_terms[6]");
  assert.match(medical.key_terms[6], /翌日起21日.*30天.*不可據此延後/);
  assert.ok(refs.some(e => e.review && e.page === 4 && e.quote.includes("冷靜期通知書")));
  assert.ok(refs.some(e => e.review && e.page === 9 && e.quote.includes("30")));
});

test("Taiping domestic care scan: distinguish injury leading to death from injury alone", () => {
  const home = product("home-china-taiping");
  const row = home.coverage.find(item => item.item.includes("入屋行劫"));
  assert.match(row.item, /投保人及其配偶受傷死亡/);
  assert.match(row.limit, /不能據此認定單純受傷可賠/);
  const mark = evidenceEntries(home).find(e => e.kind === "coverage" && e.item === row.item);
  assert.equal(mark.page, 2);
  assert.match(mark.quote, /引致投保人及其配偶受傷死亡/);
  assert.equal(mark.review.scan_regions.length, 2);
  assert.doesNotMatch(home.coverage[2].limit, /單位內第三者/);
  assert.match(home.coverage[5].limit, /身體傷亡/);
});

test("Taiping motor: don't substitute a family relationship for the English household clause", () => {
  const car = product("motor-china-taiping");
  const refs = evidenceEntries(car).filter(e => e.kind === "citation" && e.review);
  assert.match(car.exclusions[6], /同一住戶.*家庭成員.*英文/);
  for (const field of ["exclusions[6]", "coverage[2]"]) {
    assert.ok(refs.some(e => car.citations[e.index].claim_field === field &&
      e.page === 2 && /memberofthesamehousehold/i.test(e.quote.replace(/\s/g, ""))));
  }
  assert.match(car.coverage[4].limit, /直接及即時.*合理醫藥費/);
  assert.match(car.key_terms[2], /未滿25歲.*剛滿25歲/);
});

test("Taiping helper: base the surgical sublimits on the operation fee and separate historical channels", () => {
  const helper = product("domestic-helper-cntaiping");
  assert.ok(isReferenceOnlyProduct(helper));
  for (const [index, total] of [[2, "20,000"], [10, "30,000"]]) {
    const row = helper.coverage[index];
    assert.ok(row.limit.includes(total));
    assert.match(row.limit, /外科手術費25%.*外科手術費12.5%.*首15/);
    assert.equal(row.page, index === 2 ? null : 1);
  }
  for (const i of [0, 6]) assert.match(helper.exclusions[i], /註冊醫生處方指定的麻醉品或藥物/);
});
