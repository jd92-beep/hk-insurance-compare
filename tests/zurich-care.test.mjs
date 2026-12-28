import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { comparableTiers, scopePlanText } from "../src/lib/plan-scope.ts";
import { evidenceEntries } from "../src/lib/pdf-evidence.ts";
import { extractItemPrice } from "../src/lib/price-sorting.ts";

const p = JSON.parse(readFileSync(new URL("../public/data/insurance-data.json", import.meta.url)))
  .products.find(row => row.id === "critical-illness-zurich-care");
const tiers = comparableTiers(p);
const entries = evidenceEntries(p);
function benefit(item, index) {
  const row = p.coverage.find(c => c.item === item);
  assert.ok(row, item);
  return scopePlanText(row.limit, tiers[index], tiers)?.text;
}

const term = i => p.key_terms.map(t => scopePlanText(t, tiers[i], tiers, "term")?.text).join(" ");
const priced = i => scopePlanText(p.premium_notes, tiers[i], tiers, "premium-note").text;
const has = (file, page, fragment) => entries.some(e =>
  e.review && e.url.split("#")[0].endsWith(file) && e.page === page && e.quote?.includes(fragment));
const ncb = "ncb-provisions.pdf", pure = "pure-provisions.pdf";

test("Zurich Care: a single shared advance, not two additive payouts; serious cancer and aggregate caps", () => {
  assert.equal(tiers.length, 2);
  for (const i of [0, 1]) {
    assert.match(benefit("危疾保障範圍", i), /71種嚴重.*10種早期/);
    assert.match(benefit("嚴重危疾賠償", i), /一次.*身故前報告.*100%減.*預支.*欠繳.*不與身故/);
    assert.match(benefit("早期危疾或深切治療預支", i), /共用一次.*20%.*300,000.*跨.*同一事件/);
    assert.match(benefit("深切治療入住要求", i), /連續.*3日.*醫療所需.*非額外/);
    assert.match(benefit("癌症藥物賠償", i), /嚴重危疾.*24個月.*實報實銷.*10%.*120,000.*名冊/);
    assert.match(benefit("癌症藥物終止及身故恩恤", i), /最早.*24個月.*5,000.*並非一般/);
    assert.match(benefit("危疾及癌藥總賠償上限", i), /合計最多為保額110%/);
    assert.match(benefit("最高保障額", i), /下次生日.*56至60歲.*1,000,000.*61至66歲.*500,000/);
  }
  assert.ok(has(ncb, 9, "110%)oftheSumInsured"));
  assert.ok(has(pure, 9, "110%)oftheSumInsured"));
  assert.ok(entries.find(e => e.kind === "coverage" && e.item === "早期危疾或深切治療預支")
    .review.highlight_segments.includes("預支早期危疾賠償或深切治療賠償2"));
});

test("Zurich Care: identical document codes must not mix the two payout and renewal bases", () => {
  assert.match(benefit("身故賠償", 0), /繳付保費總額110%.*扣欠.*不與嚴重危疾賠償並付/);
  assert.match(benefit("身故賠償", 1), /保額5%.*扣欠.*不與嚴重危疾賠償並付/);
  assert.match(benefit("保費回贈利益", 0), /10年.*未支付亦毋須支付.*100%.*折後.*不含徵費/);
  assert.equal(benefit("保費回贈利益", 1), "不設期滿保費回贈");
  assert.match(benefit("保額及更改", 0), /30,000.*不可增減/);
  assert.match(benefit("保額及更改", 1), /100,000.*不能加額.*申請減額/);
  assert.match(term(0), /保單10年.*不續保/);
  assert.match(term(1), /86歲.*保證續保至85歲.*首個年期/);
  assert.ok(has(ncb, 39, "繳付保費總額百分之一百一十"));
  assert.ok(has(pure, 40, "保障額百分之五"));
  assert.ok(has(pure, 56, "八十六(86)歲"));
  assert.ok(has(ncb, 40, "2.6保費回贈利益"));
  assert.match(p.exclusions.join(" "), /90日等候期.*意外.*較後日起1年內自殺/);
});

test("Zurich Care: jump to the printed lists, not the erroneous references in the introduction", () => {
  assert.ok(has(ncb, 41, "2.9受保早期危疾列表"));
  assert.ok(has(ncb, 43, "2.10受保嚴重危疾列表"));
  assert.ok(has(pure, 42, "2.8受保早期危疾列表"));
  assert.ok(has(pure, 43, "2.9受保嚴重危疾列表"));
  assert.ok(has(pure, 44, "非黑色素瘤的皮膚癌"));
  assert.ok(has(ncb, 51, "七十(70)歲"));
  assert.ok(has(pure, 53, "六十五(65)歲"));
  assert.ok(has("hospitals-00720-t-1121.pdf", 2, "2021年10月31日"));
  assert.match(term(1), /原位癌.*早期原位癌.*4星期.*70歲.*65歲.*2021年10月31日/);
});

test("Zurich Care: comparable prices exclude examples, levies and three-month promotional totals", () => {
  assert.equal(p.premium_available, false);
  assert.equal(extractItemPrice(p).numericPrice, null);
  assert.match(priced(0), /30歲非吸煙女性.*200,000.*7,041\.72.*27,160\.92.*253\/336\/512.*10年供款首3個月合共.*10.*整付減1%/);
  assert.match(priced(1), /30歲非吸煙男性.*1,000,000.*10年保費續保.*113\.03.*6\/11\/28.*首3個月合共.*10/);
  assert.doesNotMatch(priced(0), /113\.03/);
  assert.doesNotMatch(priced(1), /7,041\.72|整付減1%/);
  for (const f of ["DCA10", "DCA", "DCB"])
    assert.ok(has("care-" + f.toLowerCase() + "-26-01.pdf", 1, "DS-EG-" + f + "-26-01"));
  assert.ok(has("01981-t-1124.pdf", 6, "113.03港元"));
  assert.ok(has("01981-t-1124.pdf", 7, "27,160.92港元"));
});

test("Zurich Care: one-year suicide clause and separate notice and proof clocks for both options", () => {
  for (const [i, file, page] of [[0, ncb, 57], [1, pure, 58]]) {
    assert.match(benefit(p.coverage[7].item, i), /即時書面通知.*較後日起1年內自殺.*無息退保費.*預支/);
    assert.match(benefit("早期危疾或深切治療預支", i), /付予保單持有人.*次序由公司決定/);
    assert.match(term(i), /T值小於\s*-2\.5.*股骨、手腕或椎骨骨折至少3次/);
    assert.match(term(i), /90日文件期限.*由索償人負責.*指定檢驗費由公司負責/);
    assert.ok(has(file, page + 2, "7.15自殺"));
    for (const phrase of ["6.1索償通知", "i.身故索償", "ii.危疾索償", "iii.深切治療索償", "iv.癌症藥物賠償索償"]) {
      assert.ok(entries.some(e => e.review && e.url.split("#")[0].endsWith(file) &&
        e.page === page && e.quote?.startsWith(phrase)), file + " " + phrase);
    }
  }
});

test("Zurich Care: definition thresholds, equipment and ICU exclusions are supported in both contracts", () => {
  for (const [i, file] of [[0, ncb], [1, pure]]) {
    const terms = term(i);
    assert.match(terms, /即使使用專用設備仍完全不能完成至少3項.*全程.*連續最少6個月.*無復原希望/);
    assert.match(terms, /6項日常生活活動.*洗澡.*更衣.*進食.*如廁.*椅子.*另一個房間/);
    assert.match(priced(i), /保額 HK\$100,000.*25\/35\/45歲/);
    const condition = scopePlanText(p.exclusions[4], tiers[i], tiers, "term")?.text;
    assert.match(condition, /代孕.*不育.*人工輔助生殖.*絕育.*主要為物理治療.*primarily/);
    for (const [page, words] of [[22, "three(3)ormoreosteoporoticfractures"], [24, "evenwiththeaidofspecialequipment"], [8, "Stayprimarilyforphysiotherapy"], [36 + i, "自行進食已預備好之食物"]]) {
      assert.ok(entries.some(e => e.review && e.url.split("#")[0].endsWith(file)
        && e.page === page && e.quote?.replace(/\s+/gu, "").includes(words)), words);
    }
  }
});
