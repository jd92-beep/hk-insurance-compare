import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { explicitBenefitTiers } from "../src/lib/explicit-benefit-tiers.ts";

const { products } = JSON.parse(readFileSync(new URL("../public/data/insurance-data.json", import.meta.url)));
const get = id => products.find(product => product.id === id);

test("FWD explicit tiers retain the second age band and shared room limit", () => {
  assert.deepEqual(explicitBenefitTiers(get("travel-fwd"), get("travel-fwd").coverage[0].limit), {
    rows: [
      { label: "經濟計劃", value: "60日至70歲 HK$500,000", detail: "71至80歲 HK$250,000" },
      { label: "特選計劃", value: "60日至70歲 HK$1,000,000", detail: "71至80歲 HK$500,000" },
      { label: "頭等計劃", value: "60日至70歲 HK$1,500,000", detail: "71至80歲 HK$750,000" },
    ],
    notes: ["適用條件：每人每次旅程，首次受傷或患病起180天內、返港前的合理慣常及醫療所需費用", "病房及膳食每日HK$3,000，未能提供醫院收費明細時，合資格住院總費用連房膳每日上限HK$10,000"],
  });
  assert.equal(explicitBenefitTiers(get("travel-fwd"), "經濟／特選／頭等：HK$100／200") , null);
  assert.equal(explicitBenefitTiers(get("travel-fwd"), "經濟／特選／頭等：HK$100／200／300；71至80歲 HK$50／100"), null);
});

test("an explicitly shared inline group preserves its own restriction and explicit exclusions", () => {
  const limit = "經濟HK$3,000（每日HK$300）；特選／頭等HK$5,000（每日HK$500）；適用意外強制隔離或指定延伸條款，按每完整連續24小時計";
  assert.deepEqual(explicitBenefitTiers(get("travel-fwd"), limit), {
    rows: [
      { label: "經濟計劃", value: "HK$3,000（每日HK$300）" },
      { label: "特選計劃", value: "HK$5,000（每日HK$500）" },
      { label: "頭等計劃", value: "HK$5,000（每日HK$500）" },
    ],
    notes: ["適用意外強制隔離或指定延伸條款，按每完整連續24小時計"],
  });
  const isolated = explicitBenefitTiers(get("travel-fwd"), get("travel-fwd").coverage[3].limit);
  assert.deepEqual(isolated.rows.map(r => r.value), ["HK$3,000，每日HK$300", "HK$5,000，每日HK$500", "HK$5,000，每日HK$500"]);
  assert.match(isolated.notes.join("。"), /完整連續24小時.*1\.8.*1\.7/);
  const remaining = get("travel-fwd").coverage.find(row => row.item.includes("行李及個人財物")).limit;
  assert.deepEqual(explicitBenefitTiers(get("travel-fwd"), remaining), {
    rows: [
      { label: "經濟計劃", value: "不適用" },
      { label: "特選計劃", value: "HK$10,000" },
      { label: "頭等計劃", value: "HK$20,000" },
    ],
    notes: ["適用條件：每套／對／件最多HK$3,000，按適用較低價值及折舊計", "須於事發24小時內向當地警方報案並取得報告，航空公司事故另須事故報告，流動裝置、金錢、證件等另按個別項目"],
  });
});

test("named home tiers keep the exact per-item limit on its own tier", () => {
  const { rows, notes } = explicitBenefitTiers(get("home-dah-sing"), get("home-dah-sing").coverage[0].limit);
  assert.deepEqual(rows.map(row => row.label), ["計劃A", "計劃B", "計劃C"]);
  assert.deepEqual(rows.map(row => row.value), ["HK$300,000（每件或每組 HK$30,000）",
    "HK$600,000（每件或每組 HK$60,000）", "HK$1,200,000（每件或每組 HK$120,000）"]);
  assert.deepEqual(notes, []);
});

test("single-trip scope remains on each explicitly stated Hang Seng tier", () => {
  const { rows, notes } = explicitBenefitTiers(get("travel-hang-seng"), get("travel-hang-seng").coverage[0].limit);
  assert.deepEqual(rows.map(row => row.value), ["單次旅程：HK$1,000,000", "單次旅程：HK$600,000"]);
  assert.match(notes[0], /須立刻通知授權支援服務供應商/);
});

test("dates, trip durations, bare regions, age-only limits and unlabeled ranges never establish tier rows", () => {
  const product = get("travel-fwd");
  for (const text of [
    "2026/12/18；200／300／400",
    "單次旅程／全年旅程：HK$100／200",
    "亞洲／全球：HK$100／200",
    "18至65歲 HK$100／200",
    "HK$500–1,000（視乎所選計劃）",
    "經濟／特選：HK$500–1,000／HK$2,000",
    "經濟／特選：HK$100",
    "經濟 HK$100；經濟 HK$200；特選 HK$300",
  ]) {
    assert.equal(explicitBenefitTiers(product, text), null, text);
  }
});

test("unknown secondary vectors and mixed restrictions remain as literal notes", () => {
  const product = get("travel-avo");
  // Stable parser fixture, not a claim about today's Avo policy.
  const rows = explicitBenefitTiers(product, "Lite／Plus 總額 HK$500,000／1,100,000；公共交通意外限額相同，但其他意外或疾病分項限額為 HK$250,000／550,000。");
  assert.deepEqual(rows.rows.map(row => row.value), ["總額 HK$500,000", "總額 HK$1,100,000"]);
  assert.deepEqual(rows.notes, ["公共交通意外限額相同，但其他意外或疾病分項限額為 HK$250,000／550,000"]);
  const current = explicitBenefitTiers(product, product.coverage[0].limit);
  assert.deepEqual(current.rows.map(row => row.value), ["成人 HK$300,000、兒童 HK$100,000", "成人 HK$750,000、兒童 HK$250,000"]);
  assert.match(current.notes.join(""), /成人18至80歲，兒童18歲以下/);
});

test("only authorised plan aliases are matched, and share marks cannot invent a price in a range", () => {
  const product = { ...get("home-dah-sing"), plan_tiers: ["Plan A", "Plan B", "Plan C", "家庭計劃（不參與比較）"] };
  assert.deepEqual(explicitBenefitTiers(product, "Plan A／Plan B：HK$100／200"), {
    rows: [{ label: "Plan A", value: "HK$100" }, { label: "Plan B", value: "HK$200" }], notes: [],
  });
  assert.equal(explicitBenefitTiers(product, "Plan A／Plan D：HK$100／200"), null);
  assert.equal(explicitBenefitTiers(product, "Plan A／家庭計劃：HK$100／200"), null);
});

test("a slash-delimited optional plan remains separate from Chubb's preceding Plan C limit", () => {
  const product = get("home-chubb");
  const parsed = explicitBenefitTiers(product, "計劃A HK$300,000／計劃B HK$500,000／計劃C HK$1,000,000／自選計劃高達 HK$6,000,000（每件/每套上限 HK$100,000）");
  assert.deepEqual(parsed.rows.map(row => row.value), ["HK$300,000", "HK$500,000", "HK$1,000,000"]);
  assert.match(parsed.notes[0], /^自選計劃高達 HK\$6,000,000/);
  const named = explicitBenefitTiers(product, product.coverage[0].limit);
  assert.deepEqual(named.rows.map(row => row.label), product.plan_tiers);
  assert.deepEqual(named.rows.map(row => row.value), ["HK$300,000", "HK$500,000", "HK$1,000,000", "最高HK$6,000,000"]);
});

test("a single-trip heading in the product and coverage does not turn plan labels into regions", () => {
  const product = { ...get("travel-allianz"), plan_tiers: ["單次旅程：銅計劃／銀計劃／金計劃", "全年旅程：銀計劃／金計劃（保障及保費須另核對）"],
    coverage: [{ item: "海外醫療費用", limit: "單次旅程銅／銀／金計劃：HK$1,000,000／HK$1,500,000／HK$2,000,000；實際賠償及適用條件以保單為準。" }] };
  const parsed = explicitBenefitTiers(product, product.coverage[0].limit);
  assert.deepEqual(parsed.rows.map(row => row.label), ["銅計劃", "銀計劃", "金計劃"]);
  assert.deepEqual(parsed.rows.map(row => row.value), [
    "單次旅程：HK$1,000,000", "單次旅程：HK$1,500,000", "單次旅程：HK$2,000,000",
  ]);
});

test("an omitted currency stays ambiguous when explicit amounts use multiple currencies", () => {
  assert.equal(explicitBenefitTiers(get("travel-fwd"), "經濟／特選／頭等：HK$100／US$200／300"), null);
  assert.equal(explicitBenefitTiers(get("travel-fwd"), "經濟／特選／頭等：HK$100／50%／300"), null);
});
