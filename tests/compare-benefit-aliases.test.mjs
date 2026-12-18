import { test } from "node:test";
import assert from "node:assert/strict";
import { coverageKey, resolveCoverage } from "../src/components/compare/canonical-benefits.ts";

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
  const { matched } = resolveCoverage([
    {
      category: "medical", coverage: [
        { item: "外科醫生費", limit: "標準計劃費用" },
        { item: "麻醉科醫生費", limit: "麻醉科限額" },
        { item: "手術室費", limit: "手術室限額" },
      ],
    },
    {
      category: "medical", coverage: [
        { item: "外科醫生費（更衛您）", limit: "靈活計劃費用" },
        { item: "麻醉科醫生費及手術室費", limit: "兩項各按限額35%" },
      ],
    },
  ]);
  const rows = new Map(matched.map(row => [row.key, row.limits]));
  assert.deepEqual(rows.get("surgeon-fee"), ["標準計劃費用", "靈活計劃費用"]);
  assert.deepEqual(rows.get("anaesthetist-fee"), ["麻醉科限額", undefined]);
  assert.deepEqual(rows.get("operating-theatre-fee"), ["手術室限額", undefined]);
  assert.deepEqual(rows.get("anaesthetist-and-theatre-fees"), [undefined, "兩項各按限額35%"]);
});
