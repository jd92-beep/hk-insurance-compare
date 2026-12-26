import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  flattenProductsForPriceSort,
  sortFlatProductsByPrice,
  isTravelTierPureAnnual,
  isTravelTierPureSingle,
  extractItemPrice,
  extractTravelSinglePrice,
  extractTravelAnnualPrice,
} from "../src/lib/price-sorting.ts";

import { comparableTiers } from "../src/lib/plan-scope.ts";

const dataset = () => JSON.parse(readFileSync("public/data/insurance-data.json", "utf8"));

test("isTravelTierPureAnnual & isTravelTierPureSingle 正確識別旅遊子計劃性質", () => {
  // 1. 純單次
  assert.equal(isTravelTierPureSingle({ id: "1", name: "簡易計劃 Breezy（只限單次）", fullName: "", keywords: [], index: 0, isVhis: false }), true);
  assert.equal(isTravelTierPureAnnual({ id: "1", name: "簡易計劃 Breezy（只限單次）", fullName: "", keywords: [], index: 0, isVhis: false }), false);

  assert.equal(isTravelTierPureSingle({ id: "2", name: "美亞倍安遊（單次）", fullName: "", keywords: [], index: 1, isVhis: false }), true);
  assert.equal(isTravelTierPureAnnual({ id: "2", name: "美亞倍安遊（單次）", fullName: "", keywords: [], index: 1, isVhis: false }), false);

  assert.equal(isTravelTierPureSingle({ id: "3", name: "單次旅程計劃", fullName: "", keywords: [], index: 2, isVhis: false }), true);
  assert.equal(isTravelTierPureAnnual({ id: "3", name: "單次旅程計劃", fullName: "", keywords: [], index: 2, isVhis: false }), false);

  // 2. 純全年
  assert.equal(isTravelTierPureAnnual({ id: "4", name: "全年計劃", fullName: "", keywords: [], index: 3, isVhis: false }), true);
  assert.equal(isTravelTierPureSingle({ id: "4", name: "全年計劃", fullName: "", keywords: [], index: 3, isVhis: false }), false);

  assert.equal(isTravelTierPureAnnual({ id: "5", name: "全年旅遊計劃", fullName: "", keywords: [], index: 4, isVhis: false }), true);
  assert.equal(isTravelTierPureSingle({ id: "5", name: "全年旅遊計劃", fullName: "", keywords: [], index: 4, isVhis: false }), false);

  // 3. 兩者兼備或通用
  assert.equal(isTravelTierPureSingle({ id: "6", name: "單次旅程 / 全年保障", fullName: "", keywords: [], index: 5, isVhis: false }), false);
  assert.equal(isTravelTierPureAnnual({ id: "6", name: "單次旅程 / 全年保障", fullName: "", keywords: [], index: 5, isVhis: false }), false);

  assert.equal(isTravelTierPureSingle({ id: "7", name: "黃金計劃 (Gold)", fullName: "", keywords: [], index: 6, isVhis: false }), false);
  assert.equal(isTravelTierPureAnnual({ id: "7", name: "黃金計劃 (Gold)", fullName: "", keywords: [], index: 6, isVhis: false }), false);
});

test("extractTravelSinglePrice 精準提取單次/日費基準保費，不將日費乘以 365", () => {
  const data = dataset();
  const allianz = data.products.find((p) => p.id === "travel-allianz");
  const aig = data.products.find((p) => p.id === "travel-aig");
  const starr = data.products.find((p) => p.id === "travel-starr");
  const blueCross = data.products.find((p) => p.id === "travel-blue-cross");
  const zurich = data.products.find((p) => p.id === "travel-zurich");

  // 未核實或歷史保費不能再用作現行價格。另以虛構資料測試日費解析。
  for (const product of [allianz, aig, starr]) {
    const result = extractTravelSinglePrice(product);
    assert.equal(result.numericPrice, null);
    assert.equal(result.isQuoteOnly, true);
  }
  const sample = { ...allianz, premium_available: true, premium_range: "單次旅程每日約 HK$50–HK$95 起；全年計劃每年約 HK$1,600–HK$2,400" };
  assert.equal(extractTravelSinglePrice(sample).numericPrice, 50);
  assert.equal(extractTravelSinglePrice(sample).priceDisplay, "單次：約 HK$50/日起");

  // Blue Cross 子計劃
  const bcZunYao = extractTravelSinglePrice(blueCross, { id: "1", name: "尊尚計劃", fullName: "", keywords: [], index: 0, isVhis: false });
  assert.equal(bcZunYao.numericPrice, 462);
  assert.equal(bcZunYao.priceDisplay, "單次（7日・個人）：約 HK$462");

  const bcZhiXuan = extractTravelSinglePrice(blueCross, { id: "2", name: "智選計劃", fullName: "", keywords: [], index: 1, isVhis: false });
  assert.equal(bcZhiXuan.numericPrice, 248);
  assert.equal(bcZhiXuan.priceDisplay, "單次（7日・個人）：約 HK$248");

  const essential = extractTravelSinglePrice(zurich, comparableTiers(zurich)[0]);
  assert.equal(essential.numericPrice, 280);
  assert.equal(essential.priceBasis, "7 日旅程");
  assert.equal(essential.isQuoteOnly, false);
  const simulated = {id:"fixture", record_status: "active", plan_tiers: [], category: "travel", premium_available: true, premium_range: "單次：簡易1日 HK$120 起、7日 HK$280；優越1日 HK$248、7日 HK$588（其後按日遞增）；全年：綜合 HK$2,580 / 優越 HK$3,180"};
  const simulatedBreezy = extractTravelSinglePrice(simulated, { id: "breezy", name: "簡易計劃 Breezy（只限單次）", fullName: "", keywords: [], index: 0, isVhis: false });
  assert.equal(simulatedBreezy.numericPrice, 120);
  assert.equal(simulatedBreezy.priceDisplay, "單次：約 HK$120 起");
});

test("extractTravelAnnualPrice 精準提取全年計劃年費，排除單次干擾", () => {
  const data = dataset();
  const allianz = data.products.find((p) => p.id === "travel-allianz");
  const starr = data.products.find((p) => p.id === "travel-starr");
  const zurich = data.products.find((p) => p.id === "travel-zurich");
  const avo = data.products.find((p) => p.id === "travel-avo");

  // Allianz、Starr 現行全年保費尚待核實；虛構資料保留解析測試。
  assert.equal(extractTravelAnnualPrice(allianz).numericPrice, null);
  assert.equal(extractTravelAnnualPrice(starr).numericPrice, null);
  const sample = { ...allianz, premium_available: true, premium_range: "單次旅程每日約 HK$50–HK$95 起；全年計劃每年約 HK$1,600–HK$2,400" };
  assert.equal(extractTravelAnnualPrice(sample).numericPrice, 1600);
  assert.equal(extractTravelAnnualPrice(sample).priceDisplay, "全年：約 HK$1,600 /年");

  // Avo 舊全年保費已隔離。
  assert.equal(extractTravelAnnualPrice(avo).numericPrice, null);

  const [essential, comprehensive, deluxe] = comparableTiers(zurich);
  assert.equal(extractTravelAnnualPrice(zurich, comprehensive).numericPrice, 2580);
  assert.equal(extractTravelAnnualPrice(zurich, deluxe).numericPrice, 3180);

  const simulated = {id:"fixture", record_status: "active", plan_tiers: [], category: "travel", premium_available: true, premium_range: "單次：簡易1日 HK$120 起、7日 HK$280；優越1日 HK$248、7日 HK$588；全年：綜合 HK$2,580 / 優越 HK$3,180"};
  assert.equal(extractTravelAnnualPrice(simulated, { id: "elite", name: "綜合計劃 Elite", fullName: "", keywords: [], index: 1, isVhis: false }).numericPrice, 2580);
  assert.equal(extractTravelAnnualPrice(simulated, { id: "supreme", name: "優越計劃 Supreme", fullName: "", keywords: [], index: 2, isVhis: false }).numericPrice, 3180);

  // Zurich 簡易計劃（只限單次）在全年模式下不應有全年價格
  const annual = extractTravelAnnualPrice(zurich, essential);
  assert.equal(annual.numericPrice, null);
  assert.equal(annual.isQuoteOnly, true);
});

test("flattenProductsForPriceSort 在 trip==='single' 時排除純全年子計劃並正確排序", () => {
  const data = dataset();
  const travel = data.products.filter((p) => p.category === "travel" || p.category_id === "travel");

  const singleItems = flattenProductsForPriceSort(travel, { categoryId: "travel", trip: "single" });

  // 1. 驗證純全年子計劃已被排除
  const hasAigAnnual = singleItems.some((i) => i.product.id === "travel-aig" && i.title.includes("全年計劃"));
  assert.equal(hasAigAnnual, false, "AIG「全年計劃」在單次模式下必須被排除");

  const hasBocAnnual = singleItems.some((i) => i.product.id === "travel-boc-group-insurance" && i.title.includes("全年計劃"));
  assert.equal(hasBocAnnual, false, "中銀「全年計劃」在單次模式下必須被排除");

  const hasDahSingAnnual = singleItems.some((i) => i.product.id === "travel-dah-sing" && i.title.includes("全年旅遊計劃"));
  assert.equal(hasDahSingAnnual, false, "大新「全年旅遊計劃」在單次模式下必須被排除");

  // 2. 驗證單次排序正確
  const sorted = sortFlatProductsByPrice(singleItems, "asc");
  const priced = sorted.filter((i) => i.numericPrice !== null);
  const quotes = sorted.filter((i) => i.numericPrice === null);

  assert.ok(priced.length > 0, "應有帶金額的單次旅遊計劃");
  assert.ok(quotes.length > 0, "應有需報價的單次旅遊計劃");

  // 僅核對金額排序；不同旅程基準不代表價格可比較。
  assert.equal(priced[0].numericPrice, Math.min(...priced.map(item => item.numericPrice)));

  // 金額必須遞增
  for (let i = 1; i < priced.length; i++) {
    assert.ok(
      priced[i].numericPrice >= priced[i - 1].numericPrice,
      `第 ${i} 項 (${priced[i].numericPrice}) 應大於或等於第 ${i - 1} 項 (${priced[i - 1].numericPrice})`
    );
  }
});

test("flattenProductsForPriceSort 在 trip==='annual' 時排除純單次子計劃並正確排序", () => {
  const data = dataset();
  const travel = data.products.filter((p) => p.category === "travel" || p.category_id === "travel");

  const annualItems = flattenProductsForPriceSort(travel, { categoryId: "travel", trip: "annual" });

  // 1. 驗證純單次子計劃已被排除
  const hasZurichEssential = annualItems.some((i) => i.product.id === "travel-zurich" && i.title.includes("簡易計劃"));
  assert.equal(hasZurichEssential, false, "蘇黎世「簡易計劃（只限單次）」在全年模式下必須被排除");

  const hasAigSingle = annualItems.some((i) => i.product.id === "travel-aig" && i.title.includes("倍安遊（單次）"));
  assert.equal(hasAigSingle, false, "AIG「美亞倍安遊（單次）」在全年模式下必須被排除");

  const hasBocSingle = annualItems.some((i) => i.product.id === "travel-boc-group-insurance" && i.title.includes("單次旅程計劃"));
  assert.equal(hasBocSingle, false, "中銀「單次旅程計劃」在全年模式下必須被排除");

  // 2. 驗證全年排序正確
  const sorted = sortFlatProductsByPrice(annualItems, "asc");
  const priced = sorted.filter((i) => i.numericPrice !== null);
  const quotes = sorted.filter((i) => i.numericPrice === null);

  assert.ok(priced.length > 0, "應有帶金額的全年旅遊計劃");
  assert.ok(quotes.length > 0, "應有需報價的全年旅遊計劃");

  // 核對排序結果，不把舊資料快照的最低保費當成現行報價。
  assert.equal(priced[0].numericPrice, Math.min(...priced.map(item => item.numericPrice)));

  // 金額必須遞增
  for (let i = 1; i < priced.length; i++) {
    assert.ok(
      priced[i].numericPrice >= priced[i - 1].numericPrice,
      `第 ${i} 項 (${priced[i].numericPrice}) 應大於或等於第 ${i - 1} 項 (${priced[i - 1].numericPrice})`
    );
  }
});

test("withdrawn travel samples, unpriced tiers and unspecified trip types never acquire a price", () => {
  const travel = dataset().products.filter(product => product.category === "travel");
  const quote = { ...travel[0], id: "travel-bolttech", premium_range: "按日數及級別到官網報價" };
  assert.equal(extractTravelSinglePrice(quote).numericPrice, null);
  const source = { id: "sample-priced", category: "travel", record_status: "active", plan_tiers: ["尊尚計劃", "智選計劃"], premium_available: true, premium_range: "單次7日旅程參考保費：尊尚 HK$502；智選 HK$260" };
  const withdrawn = { ...source, id: "travel-aig", record_status: "discontinued" };
  for (const extract of [extractTravelSinglePrice, extractTravelAnnualPrice, extractItemPrice]) {
    assert.equal(extract(withdrawn).numericPrice, null);
    assert.match(extract(withdrawn).priceDisplay, /歷史參考/);
  }
  assert.equal(extractTravelSinglePrice(source, { name: "尊尚計劃" }).numericPrice, 502);
  assert.equal(extractTravelSinglePrice(source, { name: "其他級別" }).numericPrice, null);
  const noBasis = flattenProductsForPriceSort(travel, { categoryId: "travel", trip: "all" });
  assert.ok(noBasis.every(row => row.numericPrice === null));
  const priced = flattenProductsForPriceSort(travel, { categoryId: "travel", trip: "single" }).filter(row => row.numericPrice !== null);
  assert.ok(priced.every(row => row.priceBasis));
  assert.equal(extractTravelSinglePrice({ ...source, premium_range: "單次旅程每日約 HK$50 起" }).priceBasis, "每日");
  assert.ok(priced.some(row => row.priceBasis === "7 日旅程"));
  assert.equal(priced.filter(row => row.product.id === "travel-allianz").length, 0);
});

test("annual price sorting requires an explicit period and respects a product-level example", () => {
  const product = { ...dataset().products.find(p => p.id === "home-china-taiping"), plan_tiers: ["標準", "尊尚"] };
  assert.equal(extractItemPrice({ ...product, premium_range: "HK$400–3,040（1–2年期）" }).numericPrice, null);
  assert.equal(extractItemPrice({ ...product, premium_range: "HK$100萬保額，保費另議" }).numericPrice, null);
  const annual = { ...product, record_status: "active", premium_available: true, premium_range: "HK$500–2,980/年" };
  assert.equal(extractItemPrice({ ...annual, record_status: "archived" }).numericPrice, null);
  assert.equal(extractItemPrice(annual).numericPrice, 500);
  assert.equal(extractItemPrice(annual, { name: "尊尚" }).numericPrice, null);
});
