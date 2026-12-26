import { test } from "node:test";
import assert from "node:assert/strict";
import { coverageKey, resolveCoverage } from "../src/components/compare/canonical-benefits.ts";
import { compareBenefits } from "../src/components/compare/benefit-sources.ts";
import { readFileSync } from "node:fs";

test("ChampCare shared surgical limits retain a link to each individual PDF heading", () => {
  const plan = JSON.parse(readFileSync('public/data/insurance-data.json')).products.find(p => p.id === 'medical-chow-tai-fook-life');
  const entries = compareBenefits([plan]).flatMap(row => row.entries[0]);
  for (let i = 1; i <= 14; i++) {
    const cert = 'F00077-' + String(i).padStart(2, '0') + '-000-01';
    const pair = entries.filter(e => e.item.includes(cert) && /^基本：(麻醉科醫生費|手術室費)/.test(e.item));
    assert.equal(pair.length, 2, cert);
    assert.equal(pair[0].quote, pair[1].quote);
    assert.notEqual(pair[0].fingerprint, pair[1].fingerprint);
    assert.ok(pair.every(e => e.review && e.item.includes(e.review.coverage_heading.replace(/^\([gh]\)\s*/, '').replace(/\s/g, ''))));
  }
});

test("combined comparisons keep separate same-page highlights for death and disability", () => {
  const p = JSON.parse(readFileSync('public/data/insurance-data.json')).products.find(p => p.id === 'accident-aia');
  const row = compareBenefits([p]).find(r => r.key === 'death');
  const entries = row.entries[0];
  assert.equal(entries.length, 2);
  assert.ok(entries.every(e => e.page === 5 && e.review));
  assert.equal(new Set(entries.map(e => e.fingerprint)).size, 2);
  assert.match(entries[0].quote, /意外死亡及斷肢賠償/);
  assert.match(entries[1].quote, /永久完全殘廢賠償/);
});

test("top-up limits only compare amounts on the same benefit and time basis", () => {
  const key = item => coverageKey("top-up-medical", item);
  assert.equal(key("每病症保障限額"), "per-disability");
  assert.equal(key("網絡專用額外每病症限額"), "network-disability-extra");
  assert.equal(key("癌症及腎透析合計每年限額"), "cancer-dialysis-annual");
  assert.equal(key("每年保障限額"), "annual-limit");
  assert.notEqual(key("最高保障限額"), "annual-limit");
  assert.notEqual(key("一般網絡及非網絡賠償比例"), "smm-ratio");
  assert.notEqual(key("住院現金惠益"), key("住院費用"));
  assert.notEqual(key("日間手術現金惠益"), key("指定網絡日間手術"));
});

test("AIA annual and lifetime limits reference separate rows of the right schedule", () => {
  const product = JSON.parse(readFileSync('public/data/insurance-data.json')).products.find(p => p.id === 'medical-aia');
  const result = compareBenefits([product]);
  const annual = result.find(x => x.key === 'annual-limit');
  const life = result.find(x => x.key === 'lifetime-limit');
  for (const [row, type, absent, amounts] of [[annual, "每年", "終身", /12,000,000/], [life, "終身", "每年", /60,000,000/]]) {
    for (const code of ['F00022','F00074','F00081']) {
      const entries = row.entries[0].filter(e => e.limit.includes(code));
      assert.ok(entries.length > 0, code);
      for (const e of entries) {
        assert.ok(e.review && e.review.source.includes(code), e.item);
        assert.ok(e.quote.replace(/\s/g, '').includes(type + '保障限額'), e.quote);
        assert.ok(!e.quote.includes(absent), e.quote);
      }
    }
    assert.match(row.limits[0], amounts);
  }
  assert.ok(!life.limits[0].includes('420,000'));
});

test("AIA pre/post outpatient care remains separate from hospital surgery and keeps its source", () => {
  const data = JSON.parse(readFileSync('public/data/insurance-data.json', 'utf8'));
  const product = data.products.find(p => p.id === 'medical-aia');
  const item = '住院／日間手術前後門診';
  assert.equal(coverageKey('medical', item), 'prepost');
  assert.equal(coverageKey('medical', '住院及手術費用'), 'main-medical');
  assert.equal(coverageKey('travel', item), 'medical');
  const row = compareBenefits([product]).find(x => x.key === 'prepost');
  assert.match(row.limits[0], /580/);
  assert.equal(row.entries[0].some(e => e.item === item && e.page === 29 && /s00013/i.test(e.url)), true);
  assert.ok(!compareBenefits([product]).find(x => x.key === 'main-medical')?.limits[0]?.includes('每次 HK$580'));
});

test("motor wording variants align with own damage, alternative cars and third-party property only", () => {
  for (const item of ["自身車輛損毀、火險及盜竊險", "自身車輛損毀", "受保汽車損失或損毀"]) {
    assert.equal(coverageKey("motor", item), "own-damage");
  }
  for (const item of ["後備/替代車輛", "後備車輛", "代步車"]) {
    assert.equal(coverageKey("motor", item), "rental-car");
  }
  assert.equal(coverageKey("motor", "第三者責任 - 財物損失"), "tp-property");
  assert.equal(coverageKey("motor", "第三者責任 - 身體傷亡"), "tp-injury");
  assert.equal(coverageKey("motor", "電動車充電器第三者責任"), "other-電動車充電器第三者責任");
});

test("helper and home aliases preserve the scope of each benefit", () => {
  assert.equal(coverageKey("domestic-helper", "診療費用"), "outpatient");
  assert.equal(coverageKey("domestic-helper", "牙齒護理費用"), "dental");
  assert.equal(coverageKey("domestic-helper", "遣送費用"), "repatriation");
  assert.equal(coverageKey("domestic-helper", "重新聘用家傭費用"), "replacement");
  assert.equal(coverageKey("domestic-helper", "改聘費用"), "replacement");
  assert.equal(coverageKey("home", "額外住宿開支（第3部份）"), "accommodation");
  assert.equal(coverageKey("home", "家傭個人財物（Plan A／B）"), "helper-belongings");
  assert.equal(coverageKey("home", "全球性個人財物（計劃B/C）"), "worldwide");
});

test("VHIS surgery terms align across plan suffixes without merging distinct fee types", () => {
  const source = { source_url: "https://example.org/benefit", quote: "公開保障摘要與限額" };
  const { matched } = resolveCoverage([
    {
      category: "medical", coverage: [
        { item: "外科醫生費", limit: "標準計劃費用", ...source },
        { item: "麻醉科醫生費", limit: "麻醉科限額", ...source },
        { item: "手術室費", limit: "手術室限額", ...source },
      ],
    },
    {
      category: "medical", coverage: [
        { item: "外科醫生費（更衛您）", limit: "靈活計劃費用", ...source },
        { item: "麻醉科醫生費及手術室費", limit: "兩項各按限額35%", ...source },
      ],
    },
  ]);
  const rows = new Map(matched.map(row => [row.key, row.limits]));
  assert.deepEqual(rows.get("surgeon-fee"), ["標準計劃費用", "靈活計劃費用"]);
  assert.deepEqual(rows.get("anaesthetist-fee"), ["麻醉科限額", undefined]);
  assert.deepEqual(rows.get("operating-theatre-fee"), ["手術室限額", undefined]);
  assert.deepEqual(rows.get("anaesthetist-and-theatre-fees"), [undefined, "兩項各按限額35%"]);
});
