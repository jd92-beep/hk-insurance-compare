import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { comparableTiers, scopePlanText } from "../src/lib/plan-scope.ts";
import { evidenceEntries } from "../src/lib/pdf-evidence.ts";
import { extractItemPrice } from "../src/lib/price-sorting.ts";

const p = JSON.parse(readFileSync(new URL("../public/data/insurance-data.json", import.meta.url)))
  .products.find(row => row.id === "motor-zurich");
const tiers = comparableTiers(p);
const entries = evidenceEntries(p);
function benefit(item, index) {
  const row = p.coverage.find(c => c.item === item);
  assert.ok(row, item);
  return scopePlanText(row.limit, tiers[index], tiers)?.text;
}

test("Zurich intermediary motor: do not mix direct cover, older upgrade fees or northbound rates into a quote", () => {
  assert.equal(p.product_name, "Private Motor Car Insurance Plan");
  assert.ok(p.official_buy_url.endsWith("/motor/private-motor-car-insurance-plan"));
  assert.equal(p.quote_method, "adviser");
  assert.equal(extractItemPrice(p).numericPrice, null);
  assert.equal(tiers.length, 2);
  assert.doesNotMatch(JSON.stringify(p), /0\.42|0\.56|24小時調查承諾|ZPP-DIR/);
  const north = p.citations.find(c => c.claim_summary.includes("1,140"));
  assert.match(north.claim_summary, /主險不包括.*1,140.*1,320/);
  assert.match(north.url, /northbound-pgb-.*#page=1$/);
  assert.ok(entries.find(e => e.page === 1 && e.url.includes("northbound-pgb"))?.review);
});

test("Zurich section 20: amounts, deductibles and referral-only services are not interchangeable", () => {
  assert.match(benefit("第三者財物損失", 0), /2,000,000.*3,000,000.*5,000,000.*7,500,000.*10,000,000/);
  for (const field of ["醫療費用", "汽車個人意外保障", "前擋風玻璃保障", "追討賠償服務"]) {
    assert.equal(benefit(field, 0), "不適用");
    assert.ok(entries.find(e => e.kind === "coverage" && e.item === field && e.page === 13)?.review);
  }
  assert.match(benefit("醫療費用", 1), /受保人或受保司機.*5,000.*其他乘客/);
  assert.match(benefit("前擋風玻璃保障", 1), /只有前擋風玻璃.*指定維修商/);
  assert.doesNotMatch(benefit("前擋風玻璃保障", 1), /4,000/);
  assert.match(benefit("汽車個人意外保障", 1), /記名司機合共 HK\$100,000/);
  assert.match(benefit("臨時代用汽車／的士費", 0), /免費轉介.*費用自理/);
  assert.match(benefit("臨時代用汽車／的士費", 1), /4,000.*20%.*2,000.*48小時/);
  for (const page of [2, 3]) {
    const rule = p.citations.find(c => c.page === page && c.quote.includes("shallbecalculatedcumulatively"));
    assert.match(rule.claim_summary, /英文.*累計/);
    assert.match(rule.url, /info-zpp-002-07-2022/);
  }
});

test("ZPP: verify the precise excess exception, renewal boundary and hire-car timing against English clauses", () => {
  const refs = key => p.citations.filter(c => c.claim_field === key);
  const contains = (name, page, re) => {
    const i = p.coverage.findIndex(c => c.item === name);
    return refs("coverage[" + i + "]").some(c => c.page === page && re.test(c.quote.replace(/\s/g, "")));
  };
  assert.match(p.key_terms[4], /第8\(e\).*獨立.*一般及附加自負額不適用/);
  assert.ok(refs("key_terms[4]").some(c => c.page === 2 && c.quote.replace(/\s/g, "").includes("arisesindependently")));
  assert.ok(contains("無賠償折扣保障", 6, /doesnotexceedHKD50,000/));
  assert.match(benefit("汽車個人意外保障", 1), /第3節第15項.*不能假定/);
  assert.match(benefit("醫療費用", 1), /附表彌償限額.*不能直接/);
  const car = "臨時代用汽車／的士費";
  assert.match(benefit(car, 1), /公司決定代車.*拖車由保險公司安排.*發現失竊後48小時/);
  assert.ok(contains(car, 6, /hoursaftersuchdiscovery/));
  assert.ok(contains(car, 7, /fromthedatethecarwasstolen/));
  assert.doesNotMatch(benefit(car, 0), /自付租金|登記.*拖車/);
});
