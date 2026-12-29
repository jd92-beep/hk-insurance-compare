import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { deriveKeyFacts } from "../src/components/product/vhis-utils.ts";
import { rankHomeProducts } from "../src/lib/homeRanking.ts";
import { evidenceEntries } from "../src/lib/pdf-evidence.ts";
import { extractItemPrice } from "../src/lib/price-sorting.ts";
import { deriveCardSellingPoints, deriveCompactPremium, pendingIdentity } from "../src/lib/product-card-data.ts";
import { purchaseUrl, isReferenceOnlyProduct } from "../src/lib/product-availability.ts";
import { quotePathway } from "../src/lib/quote-pathway.ts";
import { coverageSupplementLinks } from "../src/components/product/citation/clause-source.ts";
import { compareBenefits } from "../src/components/compare/benefit-sources.ts";
import { historicalTrials, premiumExamples, premiumSample } from "../src/lib/premium-sample.ts";
import { promoDisplay } from "../src/lib/premium-display.ts";
import { comparableTiers, scopePlanText } from "../src/lib/plan-scope.ts";

const { products } = JSON.parse(readFileSync(new URL("../public/data/insurance-data.json", import.meta.url)));
const product = id => products.find(p => p.id === id);

test("SmartProtect Plus separates annual tariffs and real totals including the levy", () => {
  const p = product("accident-axa");
  const tiers = comparableTiers(p);
  assert.deepEqual(tiers.map(t => extractItemPrice(p, t).numericPrice), [365, 1218, null]);
  const annual = t => premiumExamples(p, t.name, new Date('2026-12-29T00:00Z')).find(s => s.scenario.includes("年繳"));
  assert.deepEqual(tiers.map(t => annual(t).rows[0].noAge), [365.37, 1097.30, 1740.54]);
  assert.match(p.premium_sample.scenario, /18–65歲/);
  assert.match(annual(tiers[2]).conditions, /共享.*2位/);
  assert.match(annual(tiers[2]).source, /coverage=share$/);
  assert.match(p.official_buy_url, /smart-protect-plus/);
});

test("Smart Term eligibility and renewal options follow the actual four-column schedule", () => {
  const p = product("life-axa");
  const tiers = comparableTiers(p);
  const age = p.coverage.find(row => row.item === "繕發年齡");
  assert.equal(age.page, 3);
  assert.deepEqual(tiers.map(t => scopePlanText(age.limit, t, tiers).text.split("；")[0]), ["16–70歲", "16–70歲", "16–65歲", "16–65歲"]);
  assert.match(p.coverage.find(c => c.item === "指定計劃轉換").limit, /須獲公司批准/);
  assert.doesNotMatch(p.promo?.note ?? "", /15\/20|保費回贈/);
});

test("TotalAssure Plus monthly starting prices and waiting periods are not BabyPro terms", () => {
  const p = product("critical-illness-axa");
  const tiers = comparableTiers(p);
  assert.deepEqual(premiumSample(p, tiers[0].name).rows.map(r => [r.age30, r.age60]), [[1422.9, 4163.9], [1461.2, 3903.3]]);
  assert.equal(premiumSample(p, tiers[1].name), null);
  assert.equal(extractItemPrice(p).numericPrice, null);
  assert.match(scopePlanText(p.exclusions[0], tiers[0], tiers, "term").text, /保單日期或復效日期/);
  assert.match(scopePlanText(p.exclusions[0], tiers[1], tiers, "term").text, /^復效日期起60天/);
  for (const [i, term] of ["首20年愛唯守", "20年愛寶保障"].entries()) {
    const row = p.coverage.find(c => c.item.startsWith(term));
    assert.ok(scopePlanText(row.limit, tiers[i], tiers));
    assert.ok(!scopePlanText(row.limit, tiers[1 - i], tiers));
  }
});

for (const [id, status] of Object.entries({
  "pet-allianz": "unverified", "pet-avo": "unverified", "pet-zurich": "unverified",
  "high-end-zurich-medelite": "unverified",
  "domestic-helper-starr": "unverified", "home-starr": "unverified",
  // Archived references to other products/channels are not proof of withdrawal.
  "travel-manulife": "archived", "pet-bowtie": "archived", "motor-bowtie": "archived",
})) {
  test(id + ": unidentified record is not an offer, a verified policy or evidence of withdrawal", () => {
    const p = product(id);
    assert.equal(p.identity_unconfirmed, true);
    assert.equal(premiumSample(p), null);
    assert.deepEqual(comparableTiers(p), []);
    assert.ok(pendingIdentity(p));
    assert.equal(isReferenceOnlyProduct(p), status === "archived");
    assert.equal(p.record_status, status);
    assert.equal(p.premium_available, false);
    assert.equal(p.last_verified_at ?? null, null);
    const reviewed = evidenceEntries(p).filter(e => e.review);
    if (id.endsWith("-bowtie")) {
      assert.equal(reviewed.length, 1);
      assert.equal(reviewed[0].kind, "citation");
      assert.equal(reviewed[0].url, "/docs/brochures/ia-register-bowtie-2613802.pdf#page=1");
      assert.match(reviewed[0].review.scope, /並非產品條款/);
    } else {
      assert.deepEqual(reviewed, []);
    }
    const stale = { ...p, product_name_zh: "舊資料", premium_range: "每年 HK$2,600", premium_available: true, official_buy_url: "https://example.com/" };
    assert.equal(quotePathway(stale).mode, "unknown");
    assert.equal(purchaseUrl(stale), undefined);
    assert.equal(deriveCompactPremium(stale).text, "產品身份待核");
    assert.equal(extractItemPrice(stale).numericPrice, null);
    assert.deepEqual(deriveCardSellingPoints(stale), []);
  });
}

function reviewed(p, kind, index, page) {
  const entry = evidenceEntries(p).find(row => row.kind === kind && row.index === index);
  assert.ok(entry?.review, `${p.id} ${kind}[${index}] needs a reviewed excerpt`);
  assert.equal(entry.page, page);
  return entry;
}

test("iMotor medical and towing limits use different periods and policy pages", () => {
  const p = product("motor-axa");
  assert.match(p.coverage[3].limit, /每宗事故.*4,000/);
  assert.match(reviewed(p, "coverage", 3, 22).quote, /每宗事故.*4,000/);
  assert.match(p.coverage[3].limit, /網頁.*每保單年度.*差異/);
  assert.ok(p.citations.some(c => c.claim_field === "coverage[3]" && c.url.startsWith("https://www.axa.com.hk/") &&
    c.quote.includes("每個保單年度高達4,000港元")));
  const towing = p.coverage.findIndex(c => c.item === "拖車服務");
  assert.match(p.coverage[towing].limit, /每保險期.*2,000/);
  assert.match(reviewed(p, "coverage", towing, 24).quote, /置諸不理/);
  const ncd = p.coverage.findIndex(c => c.item === "無索償折扣保障");
  assert.match(p.coverage[ncd].limit, /第三者責任保險：不適用.*剛好達門檻須確認/);
  assert.match(reviewed(p, "coverage", ncd, 23).quote, /不超過.*60,000.*第99汽車類別/);
  const terms = p.citations.filter(c => c.claim_field === "coverage[" + ncd + "]");
  assert.match(terms.find(c => c.page === 9).quote, /donotexceed/);
  assert.match(terms.find(c => c.page === 13).quote, /Totalclaims</);
  assert.match(terms.find(c => c.page === 27).quote, /少於/);
  assert.ok(p.key_terms.some(t => /50%或60%.*降至20%或30%/.test(t)));
  assert.equal(p.citations.filter(c => c.page === 27 && c.claim_summary.startsWith("級別對照：")).length, p.coverage.length);
  assert.deepEqual(p.premium_sample.rows.map(r => [r.age30, r.age60]), [[7021.44,7045.16],[11000.38,9921.56]]);
});

test("S00016 displays a non-smoker price, not a universal quote", () => {
  const p = product("medical-china-taiping");
  assert.deepEqual(deriveKeyFacts(p).premium30, { male: "2,666", female: "3,896" });
  const price = extractItemPrice(p);
  assert.equal(price.numericPrice, 2666);
  assert.match(price.priceDisplay, /非吸煙者/);
  const ix = p.citations.findIndex(c => c.claim_field === "premium_range" && c.claim_summary.includes("30歲"));
  assert.match(reviewed(p, "citation", ix, 1).quote, /2,666.*3,102.*3,896.*4,540/);
  assert.match(p.citations[ix].claim_summary, /吸煙者男.*3,102.*4,540/);
});

test("Zurich reimbursement is plan-specific, with separate annual and lifetime limits", () => {
  const p = product("medical-zurich");
  const find = name => reviewed(p, "coverage",
    p.coverage.findIndex(c => c.item === name + "（F00036-01-000-02）"), 44);
  const annual = find("每年保障限額"), life = find("終身保障限額");
  assert.match(annual.url, /f00036-01-000-02/);
  assert.equal(annual.url, life.url);
  assert.match(annual.quote, /每年保障限額.*6,000,000$/);
  assert.match(life.quote, /終身保障限額.*25,000,000$/);
  const index = p.citations.findIndex(c => c.claim_summary.includes("100% 實報實銷"));
  const claim = p.citations[index];
  assert.match(claim.claim_summary, /只指「智選無憂\+」.*每年、終身及指定項目/);
  assert.match(reviewed(p, "citation", index, 6).quote, /「智選無憂\+」會全額支付5.*以每年保障限額為限/);
  assert.match(reviewed(p, "citation", index + 1, 6).quote, /5受每年保障限額、終身保障限額及自付費/);
});

test("Breezy Householder: apply area bands, age and optional scopes, not the comparison site typo", () => {
  const p = product("home-zurich");
  const plans = comparableTiers(p);
  const coverage = name => p.coverage.find(row => row.item === name);
  const byPlan = name => plans.map(plan => scopePlanText(coverage(name).limit, plan, plans).text);
  assert.match(p.source_document_version, /ZHM-DIR-002-07-2025/);
  const bands = p.coverage.filter(r => r.item.startsWith("建築 "));
  assert.deepEqual(bands.map(r => byPlan(r.item)[1].match(/HK\$[\d,]+/)[0]),
    ["HK$750,000", "HK$1,000,000", "HK$1,250,000"]);
  assert.ok(bands.every(r => byPlan(r.item)[0].includes("600,000") && r.source_url === p.official_buy_url));
  assert.equal(extractItemPrice(p).numericPrice, null);
  for (const text of byPlan("意外身故")) {
    assert.match(text, /滿16歲.*年屆65歲.*保障即終止/);
    assert.match(text, /保障期內意外.*暴力、外來及可見.*12個月內身故.*唯一兼直接原因/);
  }
  const deathRef = `coverage[${p.coverage.indexOf(coverage("意外身故"))}]`;
  assert.ok(p.citations.some(c => c.claim_field === deathRef && c.page === 12 &&
    /年滿十六\(16\)歲.*少於六十五\(65\)歲/.test(c.quote)));
  assert.ok(p.citations.some(c => c.claim_field === deathRef &&
    c.page === 3 && /soleanddirectresult/.test(c.quote.replace(/\s/g, ""))));
  assert.ok(byPlan("全球個人物品")[0].startsWith("不適用"));
  assert.match(byPlan("全球個人物品")[1], /自選.*50,000.*10,000/);
  assert.match(coverage("家傭工作引致第三者損害").limit, /全職同住.*非家傭工傷/);
  const entries = evidenceEntries(p);
  for (const [kind, phrase, page] of [["tenant", "租客責任", 11], ["pet", "寵物主人法律責任", 11], ["helper", "家傭", 11]]) {
    const rank = rankHomeProducts([p], kind)[0];
    assert.ok(rank.rows.some(({ evidence }) => evidence?.evidenceHref && entries.some(entry =>
      entry.review && entry.page === page && entry.quote.includes(phrase) && evidence.evidenceHref.includes(entry.fingerprint))));
  }
});

test("water damage ranking does not transfer deductibles between perils or editions", () => {
  const leaks = rankHomeProducts(products.filter(p => p.category === "home"), "leaks");
  const zurich = leaks.find(r => r.product.id === "home-zurich");
  const excess = zurich.rows.find(row => row.evidence?.id === "excess").evidence;
  assert.equal(excess.value, 1000);
  assert.equal(excess.page, 20);
  assert.ok(zurich.score != null);
  const index = zurich.product.citations.findIndex(c => c.page === 20 && c.claim_summary.includes("第1節家居財物每次損失自負額"));
  const terms = reviewed(zurich.product, "citation", index, excess.page);
  assert.ok(excess.evidenceHref.includes(terms.fingerprint));
  assert.ok(terms.review.highlight_segments.some(s => /水濕.*1,000.*其他.*500/.test(s)));
  const taiping = leaks.find(r => r.product.id === "home-china-taiping");
  assert.equal(taiping.score, null);
  const leaflet = reviewed(taiping.product, "coverage", 0, 2);
  assert.match(taiping.product.coverage[0].limit, /水損自付HK\$500/);
  const bank = taiping.product.citations.findIndex(c => c.url.includes("icbc") && c.claim_summary.includes("水損"));
  assert.match(reviewed(taiping.product, "citation", bank, 1).quote, /1,000/);
  const helper = rankHomeProducts([taiping.product], "helper")[0];
  assert.equal(helper.score, null);
  assert.ok(leaflet.review.scan_regions.length);
  assert.match(leaflet.quote, /水損:500/);
  const [point] = deriveCardSellingPoints(taiping.product);
  assert.match(point.label, /工銀.*2021/);
  assert.match(point.text, /水損.*1,000/);
  assert.match(point.source, /icbc/);
});

test("written consent thresholds are not limits; helper liability links to the benefits table", () => {
  const home = product("home-qbe");
  assert.match(home.coverage[6].limit, /10,000.*2,000.*書面同意.*並非/);
  assert.match(reviewed(home, "coverage", 6, 13).quote, /written\s*consent/);
  const helper = product("domestic-helper-qbe");
  assert.match(reviewed(helper, "coverage", 0, 3).quote, /100,000,000/);
  assert.match(reviewed(helper, "coverage", 2, 3).quote, /30,000/);
});

test("direct travel: distinct limits, incidental conditions and their sources stay together under each level", () => {
  const rows = compareBenefits([product("travel-allianz")]);
  const get = key => rows.find(row => row.key === key);
  const accident = get("personal-accident");
  assert.deepEqual(accident.tiers[0].rows.map(r => r.label), ["銅計劃（只限單次）", "銀計劃（單次／全年）", "金計劃（單次／全年）"]);
  assert.match(accident.tiers[0].rows[1].value, /公共交通工具個人意外：HK\$750,000.*其他個人意外：HK\$375,000/);
  assert.equal(accident.entries[0].length, 2);
  assert.ok(accident.tiers[0].notes.some(note => note.includes("只賠最高一項")));
  assert.deepEqual(get("cancellation-cfur").tiers[0].rows.map(r => r.value), ["不適用", "不適用", "HK$20,000"]);
  assert.ok(!get("cancellation-cfar"));
  assert.deepEqual(get("cancellation").tiers[0].rows.map(r => r.value), ["不適用", "HK$20,000", "HK$40,000"]);
});

test("lower tiers cannot inherit another tier's benefit", () => {
  const allianz = product("travel-allianz");
  assert.match(allianz.coverage.find(c => c.item === "普通旅程取消").limit, /銅計劃：不適用.*銀計劃：HK\$20,000.*金計劃：HK\$40,000/);
  const helper = product("domestic-helper-blue-cross");
  const tiers = comparableTiers(helper);
  assert.deepEqual(tiers.map(t => t.name), ["計劃A", "計劃B", "計劃C"]);
  const limits = item => tiers.map(t => scopePlanText(helper.coverage.find(c => c.item === item).limit, t, tiers)?.text);
  const outpatient = limits("門診保障");
  assert.equal(outpatient[0], "不適用");
  assert.match(outpatient[1], /每日HK\$150.*每年HK\$3,000/);
  assert.match(outpatient[2], /每日HK\$200.*每年HK\$3,000/);
  const fidelity = limits("家傭誠信保障");
  assert.equal(fidelity[0], "不適用");
  assert.match(fidelity[1], /3,000.*24小時.*定罪/);
  assert.match(fidelity[2], /6,000.*24小時.*定罪/);
  assert.deepEqual(limits("個人責任").slice(0, 2), ["不適用", "不適用"]);
  assert.match(limits("個人責任")[2], /200,000.*住所內/);
  const waiting = helper.key_terms.find(t => t.includes("相同保障轉保"));
  assert.deepEqual(tiers.map(t => !!scopePlanText(waiting, t, tiers, "term")), [false, true, true]);
  const date = new Date('2026-12-29T00:00Z');
  assert.deepEqual(premiumExamples(helper, undefined, date), []);
  assert.deepEqual(tiers.map(t => historicalTrials(helper, t.name, date)[0].rows[0].noAge), [315, 422.5, 487.5]);
});

test("AXA: newborn cutoffs are BabyPro only; paid, payable and anniversary are different triggers", () => {
  const p = product("critical-illness-axa");
  const tiers = comparableTiers(p);
  const rendered = (i, tier) => scopePlanText(p.coverage[i].limit, tiers[tier], tiers).text;
  for (const i of [1, 2, 3, 6, 7, 8, 10, 11, 17, 20]) {
    assert.doesNotMatch(rendered(i, 0), /活產後|出生後|初生/);
    assert.match(rendered(i, 1), /活產後|出生後/);
  }
  for (const tier of [0, 1]) {
    assert.match(rendered(5, tier), /任何癌症均不可再獲.*末期癌症確認的例外只涉及每6個月的專科證明/);
    assert.match(rendered(8, tier), /賠償已支付.*應付日後一年.*1個月.*2個月/);
  }
  assert.match(rendered(24, 0), /首次確診受保嚴重疾病或身故須在第20個保單週年日.*較早者之前/);
  assert.match(rendered(25, 1), /首個週年日.*包括.*第21個週年日前.*賠償應付/);
  const sources = evidenceEntries(p);
  for (const i of [4, 5, 6, 7, 8, 9, 10, 18, 23]) {
    const age = sources.find(e => e.kind === "citation" && e.page === 40 && e.quote.includes("policyanniversary") &&
      p.citations[e.index].claim_field === "coverage[" + i + "]");
    assert.ok(age?.review, p.coverage[i].item);
  }
});

test("AXA accident: English section 7.2 controls the transition to permanent disability; optional cover is not Lite", () => {
  const p = product("accident-axa");
  const tiers = comparableTiers(p);
  const payment = p.coverage.findIndex(c => c.item === "自選付款保障");
  const scoped = tiers.map(t => scopePlanText(p.coverage[payment].limit, t, tiers)?.text);
  assert.equal(scoped[0], "不適用");
  for (const text of scoped.slice(1)) {
    assert.match(text, /意外後到期.*不計罰款或利息/);
    assert.match(text, /每連續30日.*平均月入80%取低.*第7個月或以後整筆支付/);
    assert.match(text, /不足6期.*按永久一項計,不兼賠/);
  }
  const supplements = evidenceEntries(p).filter(e => e.kind === "citation" && e.review &&
    p.citations[e.index].claim_field === "coverage[" + payment + "]");
  assert.ok(supplements.some(e => e.page === 9 && e.quote.includes("onlypayfortheSumInsuredforPermanentTotalDisablement")));
  assert.ok(supplements.some(e => e.page === 24 && e.quote.includes("只會按暫時完全傷殘")));
  assert.ok(supplements.some(e => e.page === 31 && e.quote.includes("英文版本為準")));
  for (const [index, page, term] of [[0, 19, "十二(12)個月"], [1, 20, "四十八(48)小時"], [4, 21, "十二(12)個月"]]) {
    assert.ok(p.citations.some(c => c.claim_field === "coverage[" + index + "]" && c.page === page && c.quote.includes(term)));
  }
});

test("SmartHelper Plus separates contract language, authority, age and cardiac limits across both terms", () => {
  const p = product("domestic-helper-axa");
  const tiers = comparableTiers(p);
  assert.equal(tiers.length, 2);
  for (const tier of tiers) {
    const extra = scopePlanText(p.coverage[12].limit, tier, tiers).text;
    assert.match(extra, /70,000.*非確診即付.*泌尿及膽道.*心臟病.*續保日18至59歲.*60歲須另確認/);
    assert.match(scopePlanText(p.coverage[9].limit, tier, tiers).text, /按英文.*家傭在香港.*法律責任.*僱主家中/);
  }
  assert.match(p.key_terms[1], /英文不包括駕駛.*中文另列園藝及產後/);
  assert.match(reviewed(p, "citation", 1, 3).quote, /excludingdrivingvehiclesduty.*byblood/);
  assert.match(reviewed(p, "citation", 15, 9).quote, /heartdisease.*Section2Hospital/);
  assert.ok(p.citations.some(c => c.claim_field === "coverage[12]" && c.page === 6 && c.quote.includes("18至59歲")));
});


test("Travel Smart uses English age boundaries, actual sporting conditions and policy pages alongside the schedule", () => {
  const p = product("travel-blue-cross");
  const rows = compareBenefits([p]);
  const get = key => rows.find(row => row.key === key);
  assert.deepEqual(get("medical").tiers[0].rows.map(r => r.value), ["HK$1,200,000","HK$600,000","HK$1,200,000"]);
  assert.match(get("medical").tiers[0].notes.join(""), /超過70歲.*50%/);
  assert.match(get("money-passport").tiers[0].notes.join(""), /未滿10歲/);
  assert.match(get("rental-car").tiers[0].notes.join(""), /9座或以上/);
  assert.ok(get("medical").supplemental[0].some(link => link.page === 6 && /年逾70/.test(link.summary)));
  assert.ok(get("liability").supplemental[0].some(link => link.page === 35));
  assert.match(p.key_terms[1], /獲批准及繳清.*超過80歲/);
  assert.match(p.key_terms[6], /頭部表面積5%或以上或全身表面積10%或以上/);
  assert.match(p.coverage[22].limit, /指導和監督.*授權.*5,000米.*45米/);
  assert.ok(get("activities").supplemental[0].some(link => link.page === 20));
  assert.match(reviewed(p, "citation", 35, 36).quote, /9個座位或以上/);
});


test("Blue Cross HomeSafe distinguishes item/set caps, deductibles and the age of the property", () => {
  const p = product("home-blue-cross");
  for (const i of [2,3,7,12,13,14,16,17,19,20,29]) {
    assert.match(p.coverage[i].limit, /每件／組HK\$/);
    assert.match(p.coverage[i].quote, /每件\s*[／/]\s*(?:每)?組/);
    assert.doesNotMatch(p.coverage[i].limit, /每件HK\$/);
  }
  assert.match(p.key_terms[2], /矮房.*不計天台.*3層/);
  assert.match(p.key_terms[14], /超過60年須由藍十字批核/);
  assert.match(p.coverage[29].limit, /只有首3級.*非指定HK\$500.*指定HK\$1,500.*15%/);
  assert.ok(coverageSupplementLinks(p).get(29).some(x => x.page === 11));
});

test("Blue Cross optional accidental death amounts are calculations, not unconditional sums", () => {
  const p = product("accident-blue-cross");
  const row = p.coverage[1];
  assert.equal(row.limit.match(/基本額加相等額推算合計/g)?.length, 4);
  assert.match(row.limit, /自選保障.*總額限制.*待公司確認/);
  assert.match(p.key_terms[0], /上次生日.*超過65歲/);
  assert.match(reviewed(p, "citation", 22, 4).quote, /OPTIONALBENEFITS/);
  assert.match(reviewed(p, "citation", 23, 5).quote, /anyoneinjury/);
});

test("MaidSafe: two reporting clocks, separate waiting periods and a three-day hospital exclusion", () => {
  const p = product("domestic-helper-blue-cross");
  const links = coverageSupplementLinks(p);
  const has = (index, page, text) => links.get(index)?.some(x => x.page === page && text.test(x.summary));
  assert.match(p.coverage[9].limit, /損失發生後24小時.*揭發後24小時.*定罪/);
  assert.ok(has(9,16,/損失發生後/));
  assert.ok(has(9,17,/揭發後/));
  assert.match(p.coverage[4].limit, /連續住院首3日.*第4日.*15日.*翌日/);
  assert.ok(has(4,4,/首3日/));
  for (const i of [1,2,3,4,5]) assert.ok(has(i,17,/15日/));
  for (const i of [11,12]) assert.ok(has(i,5,/自選保障生效日/));
  assert.ok(has(5,15,/牙科/));
});

test("LovePet: renewal above 13, written notice for section 2 and precise benefit table links", () => {
  const p = product("pet-blue-cross");
  const supp = coverageSupplementLinks(p);
  assert.match(p.key_terms[1], /收妥保費.*超過13歲續保須核保/);
  assert.match(p.key_terms[7], /第1、3、4、5部分.*30日內書面.*第2部分.*立即書面/);
  assert.match(p.exclusions[2], /已知或應合理知悉/);
  const links = evidenceEntries(p).filter(e => e.review && e.kind === "citation");
  assert.ok(links.some(e => e.page === 7 && e.quote.includes("aboveage13")));
  for (const n of [6,7]) {
    assert.ok(supp.get(n).some(x => x.page === 8 && /立即書面/.test(x.summary)));
    assert.ok(supp.get(n).some(x => x.page === 3 && /每宗意外及每個受保期/.test(x.summary)));
  }
  for (let i = 0; i <= 5; i++) {
    assert.ok(supp.get(i).some(x => x.page === 2 && /醫療分項/.test(x.summary)));
  }
  assert.match(p.coverage[7].limit, /並非另加HK\$1,500,000/);
});

test("all signed cross-file supplements remain accessible from the reviewed coverage row after edits", () => {
  let count = 0;
  for (const p of products) {
    const entries = evidenceEntries(p);
    const map = coverageSupplementLinks(p, entries);
    for (const entry of entries) {
      if (!entry.review?.related_coverage) continue;
      const ref = p.citations[entry.index].claim_field.match(/^coverage\[(\d+)\]$/);
      assert.ok(ref);
      const found = map.get(Number(ref[1]))?.some(x => {
        const params = new URL(x.href, "https://example.test").searchParams;
        return params.get("ref") === entry.fingerprint && params.get("product") === p.id &&
          params.get("kind") === "citation" && params.get("entry") === String(entry.index) &&
          x.page === entry.page;
      });
      assert.ok(found, p.id + " citation[" + entry.index + "] requires a current coverage binding");
      count++;
    }
  }
  assert.ok(count > 0);
});

test("SmartPro Drive: distinct fee caps, EV owner conditions and signed A/B endorsements", () => {
  const p = product("motor-blue-cross");
  const supp = coverageSupplementLinks(p);
  assert.match(p.key_terms[1], /未滿25歲/);
  assert.match(p.coverage[1].quote, /2,000,000.*7,500,000.*10,000,000/);
  assert.match(p.coverage[3].limit, /上限.*20%/);
  assert.match(p.coverage[4].limit, /預計費用上限.*並非車損總上限/);
  assert.match(p.coverage[8].limit, /36個月.*首次或第二次登記.*12個月/);
  const tiers = comparableTiers(p);
  const [comprehensive, thirdParty] = tiers.map(t => scopePlanText(p.coverage[10].limit, t, tiers).text);
  assert.match(comprehensive, /不包零件.*停車場.*無法即場修理/);
  const details = index => scopePlanText(p.coverage[index].limit, tiers[0], tiers).text;
  assert.match(details(7), /玻璃、充電器本身及車匙.*不計入.*不適用網約車/);
  assert.match(details(9), /車窗玻璃/);
  assert.match(details(11), /事故發生後超過48小時.*發現被盜後48小時/);
  for (const tier of tiers) {
    assert.match(scopePlanText(p.key_terms[16], tier, tiers, 'term').text, /25至69歲.*視聽要求/);
  }
  for (const page of [2, 32, 34]) assert.ok(supp.get(7).some(x => x.page === page));
  assert.match(thirdParty, /熱線服務.*不含維修及拖車費用保障/);
  assert.doesNotMatch(thirdParty, /不包零件|停車場|無法即場修理/);
  assert.match(p.coverage[13].limit, /公共或私人/);
  assert.match(p.coverage[14].limit, /受保人擁有.*私人充電器/);
  for (const index of [0,1]) {
    assert.match(p.coverage[index].limit, /同一事故多名索償人共用/);
    assert.equal(supp.get(index).filter(x => x.page === 15 && /責任限額/.test(x.summary)).length, 2);
  }
  assert.ok(supp.get(13).some(x => x.page === 33 && /VAP2510A/.test(x.summary)));
  assert.ok(supp.get(13).some(x => x.page === 28 && /VAP2510B/.test(x.summary)));
});

test("BOCHK travel: V06 cancellation and delay clocks do not leak into each other", () => {
  const p = product("travel-boc-group-insurance");
  const c = p.coverage;
  const links = coverageSupplementLinks(p);
  assert.equal(c.length, 39);
  const tiers = comparableTiers(p);
  assert.match(c[12].limit, /額外費用不包括補領駕駛執照及公共交通票據/);
  assert.ok(links.get(12).some(x => x.page === 58 && /駕駛執照/.test(x.summary)));
  assert.match(c[13].limit, /冬季運動、水上運動/);
  const child = p.key_terms.find(t => t.includes("非全家免費"));
  for (const [index, tier] of tiers.entries()) {
    assert.equal(!!scopePlanText(child, tier, tiers, "term"), index < 2);
    assert.match(scopePlanText(p.premium_notes, tier, tiers, "premium-note").text, /25%.*50%.*登入後/);
  }
  assert.doesNotMatch(p.premium_notes, /MERRY|6折/);
  assert.equal(promoDisplay(p, new Date("2026-12-31T15:59:59Z")).code, "MERRY");
  assert.equal(promoDisplay(p, new Date("2026-12-31T16:00:00Z")).present, false);
  assert.match(c[0].limit, /至少佔全身表面積10%.*並非一律賠100%/);
  assert.match(c[3].limit, /12個月.*超過80歲.*6星期至17歲.*全程由成人/);
  assert.ok(links.get(3).some(x => x.page === 13 && /獨立投保/.test(x.summary)));
  assert.match(c[7].limit, /超過24小時/);
  assert.match(c[14].limit, /完整連續6小時.*紅色.*不可累加/);
  assert.match(c[17].limit, /最少連續6小時.*未獲提供住宿或相關補償/);
  assert.match(c[18].limit, /24小時.*意外直接引致除外.*通知須.*24小時後.*出發前7天/);
  assert.match(c[21].limit, /超過9座/);
  assert.match(c[26].limit, /同行夥伴.*7天.*24小時/);
  assert.match(c[27].limit, /香港出發.*被取消.*最早替代交通.*超過連續48小時.*未用機票/);
  assert.ok(links.get(27).some(x => x.page === 26 && /48小時/.test(x.summary)));
  assert.match(c[28].limit, /返港後7日內.*每程只申領一次/);
  assert.match(c[29].limit, /至少連續6小時.*較遲者/);
  assert.match(c[31].limit, /出發前7天/);
  assert.match(c[32].limit, /最少連續8小時.*兩項擇一/);
  for (const [i, row] of c.entries()) {
    assert.ok(links.get(i)?.length, row.item);
  }
});

test('BOCGI F00028: age gates and psychiatric carve-out remain scoped to all eight contracts', () => {
  const p = product('medical-boc-group-insurance');
  const links = coverageSupplementLinks(p);
  const find = label => p.coverage.flatMap((x, i) => x.item.startsWith(label + '（F00028-') ? [i] : []);
  const psych = find('精神科治療');
  assert.equal(psych.length, 8);
  for (const i of psych) {
    assert.match(p.coverage[i].quote, /精神科治療.*40,000/);
    assert.ok([13, 15].every(n => links.get(i)?.some(link => link.page === n)));
  }
  for (const i of find('每年保障限額')) {
    assert.match(p.coverage[i].limit, /實際年齡.*76歲以下不設每年保障限額.*76歲或以上.*450,000/);
    assert.ok(links.get(i).some(l => l.page === 19));
  }
  assert.equal(find('附加重症住院保障').length, 4);
  for (const i of find('附加重症住院保障')) {
    assert.match(p.coverage[i].limit, /1,450除以上述日均費.*80%.*深切治療部/);
    assert.ok(links.get(i).some(l => l.page === 29));
  }
});

test('BOCGI Home separates notice from full particulars and English conditions from translated summaries', () => {
  const p = product('home-boc-group-insurance');
  const links = coverageSupplementLinks(p);
  const limits = i => p.coverage[i].limit;
  assert.match(limits(3), /颱風或暴雨.*typhoon and rainstorm/);
  assert.match(limits(4), /少於連續兩個月.*剛好兩個月/);
  assert.match(limits(5), /易碎物品.*獨立包裝/);
  assert.match(limits(16), /非由蓄意行為.*未事先通知/);
  for (const [i, page] of [[3,26],[4,4],[4,26],[13,28],[16,5],[16,8],[23,9],[24,10],[26,2]]) {
    assert.ok(links.get(i)?.some(v => v.page === page), i + ' -> p' + page);
  }
  assert.ok(p.key_terms.some(z => /盡快書面通知.*立即報警.*30日.*個別章節/.test(z)));
});

test('BOCGI personal accident separates vehicle licensing, medical and emergency time limits', () => {
  const p = product('accident-boc-group-insurance');
  assert.match(p.coverage[1].limit, /私家車.*收費載客.*須確認/);
  assert.match(p.coverage[11].limit, /每日HK\$1,200最多連續5天.*連續住院超過7天/);
  assert.ok(p.key_terms.some(z => /意外後30天.*收據/.test(z)));
  assert.ok(p.key_terms.some(z => /先緊急送院.*併發症.*3日內/.test(z)));
  const links = coverageSupplementLinks(p);
  for (const [i,n] of [[1,3],[1,6],[5,2],[9,1],[9,17],[14,17]]) {
    assert.ok(links.get(i)?.some(v => v.page === n), i+' -> p'+n);
  }
});

test('BOCGI scanned motor clauses retain the deductible exception and distinct P38 / P49 / P84 links', () => {
  const p = product('motor-boc-group-insurance');
  assert.match(p.coverage[1].limit, /2,000,000.*未滿25歲.*正式駕駛牌照不足兩年/);
  assert.match(p.coverage[2].limit, /第8.*獨立發生.*自燃/);
  assert.match(p.coverage[7].limit, /超過公司賠款85%.*低於.*諮詢/);
  const map = coverageSupplementLinks(p);
  for (const [i,page] of [[1,2],[1,3],[2,2],[6,5],[7,5],[8,5]]) {
    assert.ok(map.get(i)?.some(v => v.page === page), i+' -> p'+page);
  }
});

test('BOCGI helper: employer liability, fidelity discovery, termination and CI use distinct tests', () => {
  const p = product('domestic-helper-boc-group-insurance');
  const links = coverageSupplementLinks(p);
  assert.match(p.coverage[12].limit, /發現.*24小時內報警.*終止合約後7天內/);
  assert.match(p.coverage[14].limit, /扣除第2項已賠款.*受保人生效日期或保單最後復效日期較後者首90日/);
  for (const i of [1, 2, 3]) {
    assert.match(p.coverage[i].limit, /保單生效日（首個保險期起始日）起等候15天.+意外/);
    assert.ok(links.get(i)?.some(x => x.page === 50));
  }
  assert.match(p.coverage[13].limit, /75歲或以上.+75歲以上/);
  assert.match(p.coverage[7].limit, /連續超過30天無人居住/);
  assert.ok(links.get(7)?.some(v => v.page === 11));
  assert.ok(links.get(13)?.some(v => v.page === 78));
  assert.equal(p.exclusions[6].match(/駕駛/g)?.length, 2);
  assert.doesNotMatch(p.coverage[0].limit, /駕駛/);
  assert.match(p.coverage[15].limit, /同一保單年度內.*兩次後.*入境處.*60天/);
  for (const [i,n] of [[0,55],[1,52],[5,10],[8,54],[12,58],[13,16],[15,24]]) {
    assert.ok(links.get(i)?.some(v => v.page === n), i+' -> p'+n);
  }
  assert.ok(!p.coverage.some(o => o.limit.includes('。，')));
});

test('BOC Life: source-specific no-claim discount and four independent SmartViva wordings', () => {
  const p = product('medical-boc-life');
  assert.match(p.key_terms[11], /已付賠償.*15%.*退還折扣/);
  assert.match(p.key_terms[13], /已付或應付賠償.*有別/);
  const links = coverageSupplementLinks(p);
  for (const n of [1,2,3,4]) {
    const cert = 'F00057-0'+n+'-000-02';
    assert.ok(p.key_terms.some(t => t.includes(cert) && /意外或急症受傷.*48小時/.test(t)));
    assert.ok(p.key_terms.some(t => t.includes(cert) && /之前兩個保單年度.*85歲/.test(t)));
    for (const [label, restriction, page] of [
      ['海外器官移植限額', /1,650,000.*未獲預先批准.*不賠/, 34],
      ['私家看護費', /90日.*180日.*書面建議/, 27],
      ['日症病人洗腎', /不可復原.*血液或腹膜透析/, 27],
      ['善終及緩和治療', /末期.*12個月/, 28],
      ['身體檢查保障', /相應續保日年滿18.*4,500.*不限年齡/, 32],
    ]) {
      const i = p.coverage.findIndex(z => z.item === label + '（' + cert + '）');
      assert.match(p.coverage[i].limit, restriction);
      assert.ok(links.get(i)?.some(v => v.page === page));
      assert.ok(p.citations.filter(c => c.claim_field === 'coverage['+i+']').every(c => c.url.includes(cert.toLowerCase())));
    }
  }
});

test('BOC Life term conversion links both languages and does not carry over the premium waiver', () => {
  const p = product('life-boc-life');
  assert.match(p.coverage[7].limit, /70歲前.*英文備註.*保單週年日/);
  assert.match(p.key_terms[1], /保費.*不會承接該豁免/);
  const links = coverageSupplementLinks(p).get(7);
  assert.equal(links.filter(z => z.page === 3).length, 2);
  assert.equal(new Set(p.citations.filter(z => z.claim_field === 'coverage[7]').map(z => z.url)).size, 2);
});

test("Bupa Hero 60-year-old new entrants read the second table, not the 60* renewal row", () => {
  const p = product("medical-bupa");
  const pdf = evidenceEntries(p).filter(x => x.kind === "citation" && x.url.includes("f00040-05-000-05") &&
    x.review?.premium_cells && /新投保[年月]繳標準保費/.test(p.citations[x.index].claim_summary));
  assert.equal(pdf.length, 4);
  const seen = new Set();
  for (const e of pdf) {
    const cell = e.review.premium_cells;
    const amount = e.quote.trim().split(/\s+/)[cell.firstCell];
    const age = e.quote.trim().split(/\s+/)[cell.firstCell + 1];
    const mode = cell.firstCell === 0 ? "年" : "月";
    assert.equal(cell.cellCount, 2);
    const key = age + "歲新投保" + mode + "繳標準保費 HK$" + amount.replace(/\.00$/, "");
    assert.ok(p.citations[e.index].claim_summary.includes(key), key);
    seen.add([e.page, age, mode, amount].join(":"));
  }
  assert.deepEqual(seen, new Set(["1:30:年:20,570.00", "1:30:月:1,851.00", "2:60:年:100,565.00", "2:60:月:9,051.00"]));
});


test("AIG named-driver relief and Asia Insurance travel alerts point beyond the heading", () => {
  const aig = product('motor-aig');
  const own = aig.citations.find(c => c.claim_summary.includes('第13(e)條'));
  const text = own.quote.replace(/\s/g, '');
  assert.match(text, /under25yearsofage.*1consecutiveyear.*cumulatively.*NamedDrivers/s);
  assert.ok(aig.citations.some(c => c.claim_field === 'coverage[1]' && c.quote === own.quote));
  const travel = product('travel-asia-insurance');
  for (const section of ['取消行程','縮短行程']) {
    const index = travel.coverage.findIndex(c => c.item === section);
    const row = travel.coverage[index];
    for (const tier of comparableTiers(travel)) {
      const scoped = scopePlanText(row.limit, tier, comparableTiers(travel));
      assert.match(scoped.text, /紅色.*50%.*黑色.*100%.*全球大流行疫症/);
    }
    const refs = travel.citations.filter(c => c.claim_field === 'coverage[' + index + ']');
    assert.ok(refs.some(c => c.page === 7 && c.quote.replace(/\s/g, '').includes('最多300港元')));
    assert.ok(refs.some(c => c.page === 4 && c.quote.replace(/\s/g, '').includes('RedorBlackOTA')));
  }
});

test("Pet Care excess is not followed by the next row’s item number in the visible citation", () => {
  const pet = product("pet-bolttech");
  const c = pet.citations.find(c => c.claim_field === 'key_terms[1]');
  assert.ok(c.quote.endsWith('HK$3,000'));
  assert.ok(pet.coverage.slice(5,10).every(row => !/\n\d\s*$/.test(row.quote)));
});

test("fixed card summaries link to the matching version and disappear when their reviewed text changes", () => {
  for (const [id, doc] of [
    ["medical-bolttech", "vhis-s00012-01-000-03-zh.pdf#page=11"],
    ["travel-cntaiping", "comprehensive-travel-2019-policy.pdf#page=10"],
    ["home-china-taiping", "icbc-domestic-care-2021-leaflet.pdf#page=1"],
    ["motor-china-taiping", "motor-072019.pdf#page=2"],
  ]) {
    const p = product(id);
    const [first, second] = deriveCardSellingPoints(p);
    const ref = new URL(first.evidenceLink, "https://example.invalid").searchParams.get("ref");
    const anchor = evidenceEntries(p).find(e => e.fingerprint === ref);
    assert.ok(anchor?.review && anchor.kind === "citation" && anchor.url.endsWith(doc), id);
    assert.equal(first.source, anchor.url);
    if (id === "home-china-taiping") {
      assert.match(first.label, /工銀/);
      assert.match(second.label, /太平公司.*1 月/);
      assert.match(second.text, /水損自付HK\$500/);
    }
    const changed = structuredClone(p);
    changed.citations[anchor.index].quote += " revised";
    assert.ok(!deriveCardSellingPoints(changed).some(point => point.text === first.text), id);
  }
});

test('Asia Superior: language, age and coverage boundaries stay separate by tier', () => {
  const p = product('travel-asia-insurance');
  const tiers = comparableTiers(p);
  assert.equal(tiers.length, 2);
  const byItem = name => p.coverage.find(c => c.item === name).limit;
  for (const [i, tier] of tiers.entries()) {
    const medical = scopePlanText(byItem('海外醫療費用及回港覆診'), tier, tiers).text;
    assert.match(medical, /未滿18歲或超過70歲.*海外醫療最高/);
    assert.match(medical, /會否連回港覆診合計.*核對/);
    assert.ok(medical.includes(['250,000','350,000'][i]));
    assert.ok(!medical.includes(['350,000','250,000'][i]));
    assert.match(scopePlanText(byItem('行李延誤'), tier, tiers).text, /香港境外目的地.*至少.*超過6小時/);
  }
  assert.match(byItem('單人啟程'), /與取消行程二選一/);
  assert.match(byItem('取消行程'), /與單人啟程二選一/);
  assert.match(byItem('外遊警示行政費或簽證費'), /300.*出發前7日內發出/);
  assert.match(byItem('個人法律責任'), /車輛、無人機/);
  assert.ok(p.key_terms.some(t => /離開.*前4小時.*後4小時/.test(t)));
  assert.ok(p.key_terms.some(t => /文職.*不適用於探險/.test(t)));
  assert.ok(p.key_terms.some(t => /三／兩／一節指骨分別10%／8%／4%/.test(t)));
  assert.ok(p.exclusions.some(t => /拒乘.*替代交通工具/.test(t)));
});

test("Smart Term voucher is separate from prices, has a reviewed schedule and expires at Hong Kong midnight", () => {
  const p = product("life-axa");
  assert.equal(p.premium_available, false);
  assert.ok(!p.premium_sample);
  const proofs = evidenceEntries(p).filter(e => e.kind === "citation" && p.citations[e.index].claim_field === "promo");
  assert.deepEqual(new Set(proofs.map(e => e.page)), new Set([7, 8]));
  assert.ok(proofs.every(e => e.review?.source === p.promo.source_url));
  assert.match(p.promo.conditions, /年繳.*5,000.*不含徵費.*500.*五張/);
  assert.equal(promoDisplay(p, new Date("2026-12-31T15:59:59Z")).present, true);
  assert.equal(promoDisplay(p, new Date("2026-12-31T16:00:00Z")).present, false);
  const tiers = comparableTiers(p), terms = p.coverage.find(t => t.item === "保費調整");
  for (const [i,t] of tiers.entries()) {
    const {text} = scopePlanText(terms.limit,t,tiers);
    assert.match(text, /非保證/);
    if (i < 3) assert.match(text,/續保時按已屆年齡遞增/);
    else assert.match(text,/不按已屆年齡調整.*保單週年日/);
  }
});

test("TotalAssure Plus separates the newborn ICU footnote, shared limits and annual reward from monthly examples", () => {
  const p = product("critical-illness-axa");
  const tiers = comparableTiers(p);
  const rendered = (index, tier) => scopePlanText(p.coverage[index].limit, tiers[tier], tiers).text;
  for (const i of [0, 1]) {
    assert.match(rendered(4, i), /癌症5次.*各2次.*1次.*合共2次.*1,200%/);
    assert.match(rendered(18, i), /50歲.*兩年.*75歲.*18歲.*不.*超過.*100%.*下一到期日.*25歲/);
    assert.match(rendered(21, i), /120小時.*範圍未明.*不能當作通用上限/);
  }
  assert.doesNotMatch(rendered(21, 0), /40,000|20,000|活產/);
  assert.match(rendered(21, 1), /活產後60天.*40,000.*20,000/);
  const refs = field => evidenceEntries(p).filter(e => e.kind === "citation" && e.review &&
    p.citations[e.index].claim_field === field);
  assert.ok(refs("coverage[21]").some(e => e.page === 29 && e.quote.endsWith("※")));
  assert.ok(refs("coverage[21]").some(e => e.page === 33 && e.quote.includes("40,000")));
  assert.equal(refs("promo").length, 8);
  assert.ok(refs("promo").every(e => e.review.source === p.promo.source_url));
  assert.match(p.promo.conditions, /年繳.*16.66%.*41.67%.*不含徵費.*不可從月繳示例扣減/);
  assert.equal(promoDisplay(p, new Date("2026-12-31T15:59:59Z")).present, true);
  assert.equal(promoDisplay(p, new Date("2026-12-31T16:00:00Z")).present, false);
});

test("SmartProtect Plus keeps accident location, per-person sublimits and shared caps in their own clauses", () => {
  const p = product("accident-axa");
  const tiers = comparableTiers(p);
  const limit = (i, tier) => scopePlanText(p.coverage[i].limit, tiers[tier], tiers).text;
  assert.match(limit(0, 0), /第7項.*英文比例欄空白.*中文列100%.*確認/);
  assert.match(limit(2, 0), /付費乘客.*私人或租用汽車.*企圖搶劫/);
  assert.match(limit(10, 0), /直系家人.*不付諮詢費.*同住外傭/);
  assert.equal(limit(4, 0), "不適用");
  for (const i of [1, 2]) {
    assert.match(limit(4, i), /英文版.*食物中毒事件須在香港發生.*中文版.*在港產生的醫療費/);
    assert.match(limit(7, i), /每人每日HK\$200.*剛好5日條文未明列/);
    assert.match(limit(15, i), /除住屋租金外.*受保人全名.*香港持牌/);
    assert.match(limit(16, i), /器材須自有.*電子及摩打.*服裝包括鞋履/);
  }
  assert.match(limit(7, 2), /共享HK\$10,000.*差額至合計HK\$20,000/);
  assert.doesNotMatch(limit(7, 1), /共享HK/);
  const entries = evidenceEntries(p);
  for (const [field, page, fragment] of [
    ["coverage[4]", 6, "foodpoisoningeventhappenedinHongKongSAR"],
    ["coverage[7]", 12, "perdayperInsuredPerson"],
    ["coverage[10]", 7, "theabusedInsuredPerson’simmediatefamilymember"],
    ["coverage[16]", 3, "nothiredby,loaned"],
  ]) {
    assert.ok(entries.some(e => e.kind === "citation" && e.review && e.page === page &&
      p.citations[e.index].claim_field === field && e.quote.replace(/\s/g, "").includes(fragment)), field);
  }
  const monthly = p.premium_trials.find(s => s.scenario.includes("月繳連徵費"));
  assert.equal(monthly.rows[0].noAge, 91.44);
  assert.match(monthly.conditions, /不能乘12/);
  assert.ok(p.key_terms.some(t => t.includes("持有人身故時整份保單立即終止")));
});

test("iMotor distinguishes claim notice, eligibility and statutory exclusions from its quote preview", () => {
  const p = product("motor-axa");
  const tiers = comparableTiers(p);
  const text = (v, i) => scopePlanText(v, tiers[i], tiers, "term")?.text;
  const notice = p.key_terms.find(t => t.includes("可能索償須立即"));
  const count = p.key_terms.find(t => t.includes("不駕駛時最多填"));
  const battery = p.exclusions[1];
  const links = coverageSupplementLinks(p).get(3);
  assert.ok(links.some(link => link.external && link.summary.includes("每保單年度")));
  assert.ok(links.some(link => !link.external && link.page === 8 && link.summary.includes("Any One Event")));
  for (const i of [0, 1]) {
    assert.match(text(notice, i), /立即書面通知.*即時報警.*七天.*不能/);
    assert.match(text(count, i), /4名.*再加3名.*不駕駛時最多填4名/);
    assert.match(text(p.key_terms[8], i), /身份證.*駕駛執照.*14天/);
  }
  assert.equal(text(battery, 0), undefined); // Not a third-party plan exclusion.
  assert.match(text(battery, 1), /清潔.*修理或保養.*不限於不當維修/);
  assert.match(p.coverage[10].limit, /20%.*修妥或完好尋回.*燃油/);
  const workshop = i => scopePlanText(p.coverage[13].limit, tiers[i], tiers, "coverage").text;
  assert.equal(workshop(0), "不適用");
  assert.match(workshop(1), /300交通津貼.*意外後區內.*拖車.*零件6個月.*盜竊及企圖盜竊不適用/);
  assert.doesNotMatch(text(p.key_terms[1], 0), /廣東/);
  assert.match(text(p.key_terms[1], 1), /廣東.*第三方責任不延伸.*香港海域/);
  assert.match(p.coverage[14].limit, /不延伸第三者責任.*追討.*路邊協助.*拖車地區加廣東/);
  const terms = evidenceEntries(p).filter(e => e.kind === "citation" && e.review && e.item === notice);
  assert.ok(terms.some(e => e.page === 8 && /immediately give notice/.test(e.quote)));
  assert.ok(terms.some(e => e.page === 5 && e.quote.includes("七天內")));
  assert.deepEqual(p.premium_sample.rows.map(r => [r.age30, r.age60]), [[7021.44, 7045.16], [11000.38, 9921.56]]);
  assert.deepEqual(p.premium_trials[0].rows.map(r => [r.age30, r.age60]), [[6810.32, 6833.33], [10669.62, 9623.24]]);
  assert.match(p.premium_trials[0].conditions, /不可跟連徵費總額相加/);
});

test("SmartHelper keeps employment duties separate from reimbursable amounts for both foreign-helper durations", () => {
  const p = product("domestic-helper-axa");
  const tiers = comparableTiers(p);
  for (const tier of tiers) {
    const read = i => scopePlanText(p.coverage[i].limit, tier, tiers).text;
    assert.match(read(0), /100,000,000.*普通法.*Legislation.*確認/);
    assert.match(read(1), /超過24小時.*日間手術.*不過夜.*5,000/);
    assert.match(read(2), /表列中醫.*物理治療師.*確認/);
    assert.match(read(4), /休息日.*保單年度.*家傭或其遺產.*100%.*50%.*跨年度/);
    assert.match(read(9), /食物及飲品中毒/);
  }
  assert.match(reviewed(p, "citation", 74, 4).quote, /and Common Law/);
  assert.match(reviewed(p, "citation", 76, 4).quote, /Employees. Compensation Ordinance/);
  assert.match(reviewed(p, "citation", 77, 4).quote, /more than 24 hours/);
  assert.match(reviewed(p, "citation", 82, 6).quote, /rest days.*one Policy Year.*or her legal estate/);
  assert.match(p.key_terms[9], /30天.*3個月.*24小時/);
  assert.match(p.key_terms[12], /7天.*500.*不退/);
  assert.match(p.key_terms[17], /法定最低投保額.*不代表/);
  assert.match(p.key_terms[18], /免費醫療.*私人理由/);
  assert.match(p.key_terms[19], /2、2A或2B.*14天.*7天.*知悉/);
  assert.ok(p.citations.some(c => c.claim_field === "key_terms[19]" && c.url === "https://www.labour.gov.hk/tc/faq/cap282b_whole.htm"));
  assert.equal(p.premium_sample.method, "official-display");
  assert.deepEqual(p.premium_sample.rows.map(r => [r.noAge, r.age30, r.age60]), [
    [642.81, undefined, undefined], [1149.62, undefined, undefined],
  ]);
  assert.match(p.premium_sample.conditions, /未拆分.*兩年金額為整期/);
});

test("Breezy Householder: temporary removal is not a new-home move and building cover is opt-in", () => {
  const p = product("home-zurich");
  const benefit = name => p.coverage.find(v => v.item === name);
  const hasPage = (name, page, re) => p.citations.some(c =>
    c.claim_field === "coverage[" + p.coverage.indexOf(benefit(name)) + "]" &&
    c.page === page && re.test(c.quote.replace(/\s/g, "")));
  const temporary = "清理碎礫及暫時搬離";
  assert.match(benefit(temporary).limit, /中文.*香港.*英文.*其他場所.*確認/);
  assert.ok(hasPage(temporary, 2, /toanyotherpremisesandwhileintransit/));
  assert.ok(hasPage(temporary, 10, /香港境內運輸途中/));
  assert.match(benefit("搬遷新居及室內裝修").limit, /專業搬運公司運送途中/);
  assert.match(benefit("臨時居所及膳食費用").limit, /及／或膳食費.*適宜居住.*50,000.*非每日/);
  assert.ok(hasPage("樓宇意外損毀", 9, /額外保費/));
  assert.ok(hasPage("全球個人物品", 1, /additionalpremium/));
  assert.ok(hasPage("樓宇意外損毀", 8, /SolarPVSystemorelectricvehiclecharger/));
  assert.match(benefit("樓宇意外損毀").limit, /基本計劃：不適用.*綜合計劃：第5節自選.*若不修理或重建.*太陽能光伏系統/);
});

test("Zurich: a scoped comprehensive quote retains actual-cost and no-rebuild qualifications", () => {
  for (const [id, name, re] of [
    ["home-zurich", "樓宇意外損毀", /若不修理或重建.*太陽能光伏系統.*不當作一般家居財物/],
    ["motor-zurich", "汽車個人意外保障", /同一宗事故的總限額須按附表/],
  ]) {
    const p = product(id);
    const tiers = comparableTiers(p);
    const limit = p.coverage.find(v => v.item === name).limit;
    assert.equal(scopePlanText(limit, tiers[0], tiers).text, "不適用");
    assert.match(scopePlanText(limit, tiers[1], tiers).text, re);
  }
  const car = product("motor-zurich");
  const tiers = comparableTiers(car);
  assert.match(scopePlanText(car.key_terms[4], tiers[1], tiers, "term").text, /第8\(e\).*自負額不適用/);
});
