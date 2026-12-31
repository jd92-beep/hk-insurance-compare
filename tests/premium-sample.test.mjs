import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { historicalTrials, premiumExamples, premiumSample, sampleAmount, sampleColumns, sampleTitle, validPremiumSample } from "../src/lib/premium-sample.ts";
import { comparisonBrief } from "../src/lib/comparison-export.ts";
import { parseInsuranceData } from "../src/lib/data-integrity.ts";
import { productRevision } from "../src/lib/saved-comparisons.ts";
import { travelPreview, repeatsTravelSample } from "../src/lib/travel-plan-rows.ts";
import { premiumSourceLinks } from "../src/lib/premium-source-links.ts";
import { resolveEvidence } from "../src/lib/pdf-evidence.ts";
import { comparableTiers } from "../src/lib/plan-scope.ts";
import { extractItemPrice, extractTravelAnnualPrice, extractTravelSinglePrice } from "../src/lib/price-sorting.ts";

const raw = JSON.parse(readFileSync("public/data/insurance-data.json"));
const asia = parseInsuranceData(raw).products.find(p => p.id === "travel-asia-insurance");
const example = asia.premium_sample;

test("BOCGI: a separate direct quote cannot replace the BOCHK tariff or leak into building-only cover", () => {
  const p = structuredClone(parseInsuranceData(raw).products.find(x => x.id === "home-boc-group-insurance"));
  const [bank] = premiumExamples(p);
  const [direct] = historicalTrials(p);
  assert.deepEqual(premiumExamples(p), [bank]);
  assert.equal(bank.method, "published-table");
  assert.equal(bank.rows.length, 30);
  assert.equal(direct.method, "official-calculator");
  assert.equal(direct.source, "https://www.bocgins.com/house/");
  assert.deepEqual(direct.rows.map(r => r.noAge), [581.4, 678.3, 872.1]);
  assert.equal(premiumExamples(p, "獨立樓宇").length, 1);
  assert.deepEqual(historicalTrials(p, "獨立樓宇"), []);
  assert.equal(historicalTrials(p, "計劃2")[0].rows[0].noAge, 678.3);
  const revision = productRevision(p);
  p.premium_trials[0].source = "https://example.invalid/";
  assert.notEqual(productRevision(p), revision);
  assert.deepEqual(premiumExamples(p), [bank]);
  assert.deepEqual(historicalTrials(p), []);
  assert.throws(() => parseInsuranceData({ ...raw, products: [p] }), /試算/);
});

test("MSIG: travel sorting uses only single or annual individual rates, never the family column", () => {
  const p = structuredClone(raw.products.find(item => item.id === "travel-msig"));
  const rates = () => comparableTiers(p).map(t => [
    extractTravelSinglePrice(p, t).numericPrice, extractTravelAnnualPrice(p, t).numericPrice,
  ]);
  assert.deepEqual(rates(), [[411,2426], [308,2092], [237,1151]]);
  assert.equal(extractTravelAnnualPrice(p).priceBasis, "全年全球個人");
  assert.equal(extractTravelSinglePrice(p).priceBasis, "單次7日亞洲個人");
  p.premium_range = p.premium_range.replace("全年全球家庭 HK$6,065","全年全球家庭 HK$100");
  assert.equal(rates()[0][1], 2426);
});

test("BOCHK: single, annual and cruise options do not share tariff amounts or pages", () => {
  const p = structuredClone(raw.products.find(item => item.id === "travel-boc-group-insurance"));
  assert.deepEqual(comparableTiers(p).map(t => [
    extractTravelSinglePrice(p, t).numericPrice, extractTravelAnnualPrice(p, t).numericPrice,
  ]), [[395, 2545], [282, 2019], [227, null]]);
  const sample = travelPreview(p);
  const link = premiumSourceLinks(p, sample);
  assert.deepEqual(sample.rows.map(r => link(r, "noAge").page), [1, 1, 1, 3, 3]);
  assert.equal(repeatsTravelSample(p), true);
  p.premium_range += "；郵輪另付費";
  assert.equal(repeatsTravelSample(p), false);
  p.premium_range = p.premium_range.split("；郵輪")[0];
  p.premium_sample.rows[0].evidence.noAge = sample.rows[3].evidence.noAge;
  assert.equal(travelPreview(p), null);
});

test("a posted web price is neither a personalised calculator run nor a PDF rate", () => {
  const sample = { ...example, method: "official-display", rows: [{plan:"1年",noAge:642.81}] };
  assert.equal(validPremiumSample(sample, asia.source_urls), true);
  assert.equal(sampleTitle(sample), "官網標示保費");
  assert.equal(validPremiumSample({...sample,rows:[{plan:"1年",age60:642.81}]}, asia.source_urls), false);
  assert.equal(premiumSourceLinks(asia,sample)(sample.rows[0],"noAge"), undefined);
});

test("Smart Start prices target the full package in the correct age and issuance column", () => {
  const p = raw.products.find(p => p.id === "topup-axa-smart-excess");
  const sample = premiumSample(p);
  const link = premiumSourceLinks(p, sample);
  const prices = [[2466,9914],[3455,10248],[2366,9814],[3355,10148]];
  for (const [idx, row] of sample.rows.entries()) {
    assert.deepEqual([row.age30, row.age60], prices[idx]);
    for (const column of ["age30", "age60"]) {
      const page = idx < 2 ? 2 : 4;
      const ref = link(row, column);
      assert.equal(ref.page, page);
      const {entry} = resolveEvidence(p, new URL(ref.href, "https://site.test").searchParams);
      assert.ok(entry.review);
      assert.ok(entry.quote.startsWith(column.slice(3) + " "));
      assert.equal(entry.page, page);
      assert.equal(link({...row, [column]:998877},column), undefined);
      assert.equal(link({...row, source:p.official_buy_url},column), undefined);
    }
  }
  const [basic, rider] = comparableTiers(p);
  assert.equal(extractItemPrice(p, basic).numericPrice, 2466);
  assert.equal(extractItemPrice(p, rider).numericPrice, null);
  assert.match(extractItemPrice(p, rider).priceDisplay, /2,366.*另付/);
  assert.equal(premiumSample(p, rider.name).rows.length, 2);
  assert.equal(premiumSourceLinks(p, {...sample, method:"official-calculator"})(sample.rows[0],"age30"), undefined);
});

test("WiseChoice: retain 72 original calculator amounts under the correct renewal term and age", () => {
  const p = parseInsuranceData(raw).products.find(p => p.id === "life-chubb-life");
  const trials = premiumExamples(p);
  assert.equal(trials.length, 2);
  assert.ok(trials.every(s => s.method === 'official-calculator' && s.checked === '2026-12-24' && s.currency === 'HKD'));
  assert.deepEqual(trials.map(sampleColumns), [['age30','age60'],['age30']]);
  const amounts = [];
  for (const age of [30, 60]) {
    for (const profile of ['男非吸煙', '女非吸煙', '女吸煙', '男吸煙']) {
      for (const term of [1, 5, 10]) {
        const tier = term + "年期";
        const rows = premiumExamples(p, tier).flatMap(sample => sample.rows);
        assert.equal(rows.length, 16);
        for (const amount of [50,100,200,400]) {
          const row = rows.find(r => r.plan === tier + ' · ' + amount + '萬 · ' + profile);
          if (age === 60 && amount > 100) assert.equal(row.age60, undefined);
          else amounts.push(row['age' + age]);
        }
      }
    }
  }
  // Anonymous observations, no promotion: same order as the verified browser runs.
  assert.deepEqual(amounts, [
    590,985,1775,3355,615,1035,1875,3555,625,1055,1915,3635,
    545,895,1595,2995,550,905,1615,3035,575,955,1715,3235,
    675,1155,2115,4035,690,1185,2175,4155,700,1205,2215,4235,
    740,1285,2375,4555,785,1375,2555,4915,820,1445,2695,5195,
    4285,8375,5160,10125,6735,13275,2530,4865,2995,5795,4130,8065,
    4885,9575,6235,12275,8220,16245,7195,14195,8400,16605,10790,21385,
  ]);
  assert.equal(p.premium_available, false);
  assert.equal(p.promo, undefined);
  assert.equal(p.coverage.filter(c => /免可保證明轉換/.test(c.item) && /滿5個保單年度/.test(c.limit)).length, 2);
  assert.ok(p.coverage.some(c => /續保條件/.test(c.item) && /期末至屆滿短過原年期/.test(c.limit)));
});

test("all linked premium cells resolve to this product’s reviewed PDF rates", () => {
  for (const product of raw.products) {
    const sample = premiumSample(product);
    if (!sample) continue;
    const resolve = premiumSourceLinks(product, sample);
    for (const row of sample.rows) for (const col of Object.keys(row.evidence ?? {})) {
      assert.ok(resolve(row,col), product.id + " " + row.plan + " " + col);
    }
  }
});

test("a travel calculator replaces only an exact tier-for-tier schedule in the same channel", () => {
  const axa = raw.products.find(p => p.id === "travel-axa");
  assert.deepEqual(travelPreview(axa).rows.map(r => [r.plan, r.noAge]), [
    ["至尊",456], ["至悠",292], ["至樂",180],
  ]);
  const examples = premiumExamples(axa);
  assert.equal(examples.length, 2);
  assert.match(examples[0].scenario, /直銷單次.*7日折前/);
  assert.match(examples[1].scenario, /直銷全年.*預設折前/);
  assert.match(examples[1].conditions, /未填生效日.*年齡.*並非單次旅程或香港寬頻/);
  assert.deepEqual(examples[1].rows.map(r => [r.plan, r.noAge]), [
    ["至尊",2936], ["至悠",2180], ["至樂",1386],
  ]);
  assert.ok(examples.every(s => s.source === "https://www.axa.com.hk/en/travel-insurance-protection"));
  assert.equal(travelPreview(asia), null);
  const changed = structuredClone(axa);
  changed.premium_sample.rows[0].noAge = 123;
  assert.equal(travelPreview(changed), null);
  changed.premium_sample.rows.shift();
  assert.equal(travelPreview(changed), null);
});

test("a variant can only redirect to an approved quotation page for this product", () => {
  const link = "https://example.test/landlord";
  const source_urls = [...asia.source_urls, link, "javascript:alert(1)"];
  const form = { ...example, method: "form-default", rows: [
    {plan: "自住", noAge: 500}, {plan: "出租基本", tier: "出租", noAge: 600, source: link},
  ] };
  const p = {...asia, source_urls, premium_sample: form};
  assert.equal(premiumSample(p, "出租").source, link);
  assert.equal(premiumSample(p, "自住").source, example.source);
  assert.equal(validPremiumSample(form, asia.source_urls), false);
  assert.equal(validPremiumSample({...form, rows:[{...form.rows[0],source:"javascript:alert(1)"}]},source_urls), false);
  assert.doesNotMatch(sampleTitle(form), /行程/);
});

test("Japan 7 days is an adult tariff, not an observed online quote", () => {
  assert.equal(sampleTitle(example), "公開保費表例子");
  assert.match(example.scenario, /日本.*7 日/);
  assert.deepEqual(example.rows.map(r => [r.plan, r.age30, r.age60]), [["計劃A",213,213],["計劃B",333,333]]);
  assert.ok(asia.citations.some(c => c.page === 8 && /7\s+213\s+333\s+246\s+373/.test(c.quote)));
  assert.equal(premiumSample(asia, "計劃A").rows.length, 1);
  assert.equal(premiumSample(asia, "其他"), null);
  assert.equal(premiumSample({...asia, record_status:"unverified"}), null);
  assert.equal(premiumSample({...asia, premium_sample:{...example, checked:"2999-01-01"}}), null);
});

test("form without age inputs must not be turned into two age-specific quotes", () => {
  const form = { ...example, method:"official-calculator", rows:[{plan:"單次",noAge:109.2}] };
  assert.equal(sampleTitle(form), "官網試算例子");
  assert.ok(validPremiumSample(form, asia.source_urls));
  assert.equal(sampleAmount(form, form.rows[0].noAge), "HK$109.20");
  assert.equal(sampleAmount(form, form.rows[0].age60), "未取得");
  assert.notEqual(productRevision(asia),productRevision({...asia,premium_sample:form}));
  for (const row of [{noAge:9,age30:9},{age60:-1},{age30:0},{noAge:4.001},{age30:"30"},{}]) {
    assert.ok(!validPremiumSample({...form, rows:[{plan:"單次",...row}]}, asia.source_urls));
  }
  for(const patch of [{source:"https://unknown.invalid"}, {scenario:""}, {checked:"2026-02-29"}, {rows:[]}, {method:"estimate"}]) {
    assert.ok(!validPremiumSample({...form,...patch}, asia.source_urls));
  }
  assert.ok(!validPremiumSample({...form,source:"javascript:alert(1)"}, ["javascript:alert(1)"]));
});

test("Touch Wood: age 55 must not be rendered or linked as a 60-year-old new applicant", () => {
  const p = parseInsuranceData(raw).products.find(p => p.id === "accident-bowtie");
  // Check both sides of the Hong Kong expiry, not the machine's current date.
  const [standard, promotion] = premiumExamples(p, undefined, new Date("2026-12-30T15:59:59.999Z"));
  assert.deepEqual(premiumExamples(p, undefined, new Date("2026-12-30T16:00:00Z")), [standard]);
  assert.deepEqual(sampleColumns(standard), ["age30", "age55"]);
  assert.deepEqual(sampleColumns(promotion), ["age30", "age55"]);
  assert.deepEqual(standard.rows.map(r => [r.age30, r.age55, r.age60]), [[62, 92, undefined], [48, 63, undefined]]);
  assert.deepEqual(promotion.rows.map(r => [r.age30, r.age55]), [[47, 69], [36, 47]]);
  assert.equal(premiumSourceLinks(p, standard)(standard.rows[0], "age55"), undefined);
  assert.deepEqual(sampleColumns({rows:[{age55:5}, {age60:8}]}), ["age55", "age60"]);
  for (const row of [{age55:-1}, {age55:2, noAge:4}, {age30:4, age75:9}, {age55:1.239}]) {
    assert.equal(validPremiumSample({...standard, rows:[{plan:"test", ...row}]}, p.source_urls), false);
  }
});

test("Allianz direct offer: totals are not individual quotes, expire on Hong Kong midnight and never set the sort key", () => {
  const p = parseInsuranceData(raw).products.find(p => p.id === "travel-allianz");
  const [bronze, silver, gold] = p.plan_tiers;
  const last = new Date("2027-01-06T15:59:59.999Z");
  const ended = new Date("2027-01-06T16:00:00.000Z");
  const s = premiumSample(p, undefined, last);
  assert.equal(s.source, "https://www.allianz-travel.com.hk/zh_HK/promotions.html");
  assert.equal(s.method, "official-display");
  assert.equal(s.groupOfferUntil, "2027-01-06");
  assert.match(sampleTitle(s), /全單總額/);
  assert.deepEqual(sampleColumns(s), ["noAge"]);
  assert.deepEqual(premiumSample(p, bronze, last).rows.map(r => r.noAge), [149, 99, 74]);
  assert.deepEqual(premiumSample(p, silver, last).rows.map(r => r.noAge), [1878]);
  assert.deepEqual(premiumExamples(p, gold, last), []);
  assert.deepEqual(premiumExamples(p, undefined, ended), []);
  assert.equal(premiumSample(p, bronze, new Date("2026-12-26T15:59:59.000Z")), null);
  assert.equal(travelPreview(p), null);
  for (const t of comparableTiers(p)) {
    assert.equal(extractTravelSinglePrice(p, t).numericPrice, null);
    assert.equal(extractTravelAnnualPrice(p, t).numericPrice, null);
  }
  for (const alt of [
    { method: "official-calculator" }, { groupOfferUntil: "2027-02-29" },
    { groupOfferUntil: "2026-12-26" }, { rows: [{ plan: "同單", noAge: 100 }] },
    { rows: [{ plan: "同單", tier: bronze, age60: 100 }] },
  ]) assert.equal(validPremiumSample({ ...s, ...alt }, p.source_urls), false);
  const exported = moment => comparisonBrief([p], {
    origin: "https://example.test", snapshotDate: "2026-12-27", exportedAt: moment.toISOString(), version: "test",
  }).content;
  assert.match(exported(last), /全單總額/);
  assert.match(exported(last), /WINTER45/);
  assert.doesNotMatch(exported(ended), /全單總額|WINTER45/);
});

test("Asia Superior: day 7 and the selected adult Asia column bind both age examples", () => {
  const link = premiumSourceLinks(asia, example);
  for (const [i, row] of example.rows.entries()) {
    const other = example.rows[1 - i];
    const first = link(row, "age30");
    assert.equal(first.page, 8);
    assert.equal(link(row, "age60").href, first.href);
    assert.notEqual(first.href, link(other, "age30").href);
    assert.ok(first.summary.startsWith(row.plan + "："));
    assert.equal(link({...row, plan:other.plan}, "age30"), undefined);
    assert.equal(link({...row, age30:other.age30}, "age30"), undefined);
    assert.equal(link({...row, age30:[246,373][i]}, "age30"), undefined);
    assert.equal(link({...row, evidence:other.evidence}, "age60"), undefined);
    const changedTrip = premiumSourceLinks(asia, {...example, scenario:"單次日本旅遊 5 日"});
    assert.equal(changedTrip(row, "age60"), undefined);
  }
});
