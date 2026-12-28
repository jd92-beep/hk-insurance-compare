import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { comparableTiers, scopePlanText } from "../src/lib/plan-scope.ts";
import { evidenceEntries } from "../src/lib/pdf-evidence.ts";
import { extractItemPrice } from "../src/lib/price-sorting.ts";

const p = JSON.parse(readFileSync(new URL("../public/data/insurance-data.json", import.meta.url)))
  .products.find(row => row.id === "life-zurich-term");
const tiers = comparableTiers(p);
const entries = evidenceEntries(p);
function benefit(item, index) {
  const row = p.coverage.find(c => c.item === item);
  assert.ok(row, item);
  return scopePlanText(row.limit, tiers[index], tiers)?.text;
}

test("Zurich Term Life: premium periods are not different levels of cover", () => {
  assert.equal(tiers.length, 3);
  for (let i = 0; i < tiers.length; i++) {
    assert.match(benefit("投保保障額", i), /100,000.*19至50歲.*3,000,000.*51至71歲.*2,000,000.*不可增減/);
    assert.match(benefit("身故賠償", i), /減已付末期疾病保障及保單欠款.*90日內自費交證明.*繕發或復效.*起2年內自殺.*6\.15條無息退保費/);
    assert.match(benefit("末期疾病保障", i), /50%.*1,000,000.*較低.*一次.*12個月.*停止積極治療.*81歲.*週年日終止/);
    assert.match(benefit("保證續保", i), /100歲.*續期保費.*調整/);
    assert.match(benefit("身故賠償支付選項", i), /1至10年.*無息.*同一選項/);
    assert.match(benefit("末期疾病保費豁免", i), /2\.3.*豁免其後保費/);
  }
  const advance = entries.find(e => e.kind === "coverage" && e.item === "末期疾病保障");
  assert.equal(advance.page, 4);
  assert.ok(advance.review.highlight_segments.some(x => x.includes("(81)")));
  assert.ok(advance.review.highlight_segments.some(x => x.includes("不再接受任何積極性治療")));
  const waiver = entries.find(e => e.kind === "coverage" && e.item === "末期疾病保費豁免");
  assert.equal(waiver.page, 5);
  assert.match(waiver.review.highlight_segments[0], /其後的保費將被豁免/);
});

test("Zh and English schedules: post-reinstatement refund is limited and claims must be evidenced on time", () => {
  const terms = p.key_terms.join(" ");
  assert.match(terms, /身故日或診斷日起90日.*文件期限/);
  assert.match(terms, /未曾索償.*通知書交付翌日起21個曆日.*較早者.*非工作天/);
  assert.match(terms, /美國居民.*現金付款限制/);
  assert.match(p.exclusions[0], /繕發或復效日.*2年.*自殺.*由該日起/);
  const bilingual = entries.filter(e => e.kind === "citation" && e.quote?.includes("6.15"));
  assert.ok(bilingual.some(e => e.page === 9 && e.quote.includes("兩(2)年內") && e.review));
  assert.ok(bilingual.some(e => e.page === 11 && e.quote.includes("withoutinterest)startingfrom") && e.review));
});

test("30-year-old monthly banner is not a guaranteed annual premium or a price for all periods", () => {
  assert.equal(p.premium_available, false);
  assert.equal(extractItemPrice(p).numericPrice, null);
  assert.equal(p.promo, undefined);
  assert.match(p.premium_notes, /30歲.*66\.43.*43\.18.*沒有列明續保年期/);
  const byPeriod = tiers.map(tier => scopePlanText(p.premium_notes, tier, tiers, "premium-note")?.text);
  assert.match(byPeriod[0], /5\.40.*19歲.*女性.*3,000,000/);
  assert.match(byPeriod[1], /首5年.*調整/);
  assert.match(byPeriod[2], /首10年.*調整/);
  assert.doesNotMatch(byPeriod.join(" "), /43\.18|66\.43/);
  assert.doesNotMatch(byPeriod.slice(1).join(" "), /5\.40/);
  assert.ok(entries.some(e => e.review && e.page === 1 && e.quote?.includes("DS-EG-DTL-35P") && e.quote.includes("65折")));
});

test("Zurich Term Life: termination uses the anniversary and bilingual qualifications have separate anchors", () => {
  for (let i = 0; i < tiers.length; i++) {
    assert.match(benefit("末期疾病保障", i), /81歲生日.*如當日是保單週年日則當日終止,否則於緊接該生日後的首個保單週年日終止/);
    assert.match(benefit("身故賠償支付選項", i), /遺產\(estate\).*中譯稱付予其遺產繼承人/);
  }
  assert.match(p.key_terms[5], /未指定比例則平均分配.*英文列為持有人的遺產/);
  for (const [field, page, part] of [
    ["coverage[1]", 3, "samedateineachsubsequentyear"],
    ["coverage[2]", 5, "respectiveestate"],
    ["key_terms[5]", 5, "nonominatedorsurviving"],
    ["key_terms[6]", 8, "daysafterthedeath"],
    ["key_terms[6]", 8, "daysaftertheDiagnosisdate"],
    ["key_terms[8]", 6, "daysafterthepremiumduedate"],
  ]) {
    assert.ok(p.citations.some(c => c.claim_field === field && c.page === page && c.quote.replace(/\s+/gu, "").includes(part)), field + ": " + part);
  }
});
