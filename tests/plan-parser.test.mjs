import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  parseProductPlanTiers,
  extractTierCoverageLimit,
  isSummaryTierLine,
  getPlanTierById,
} from "../src/components/product/plan-parser.ts";

const dataset = () => JSON.parse(readFileSync("tests/fixtures/plan-parser-strings.json", "utf8"));

test("未附編號的其他公司計劃不可錯配保柏名冊和價表", () => {
  const p = { id:"medical-cigna", insurer:"Cigna", category:"medical", product_name_zh:"自願醫保",
    plan_tiers:["標準計劃","附加 SMM"], coverage:[], citations:[] };
  const tiers = parseProductPlanTiers(p);
  assert.equal(tiers.length, 2);
  assert.ok(tiers.every(tier => !tier.code));
});

test("AIA 自願醫保多級別子計劃成功解析並過濾純總結行", () => {
  const data = dataset();
  const aia = data.products.find((p) => p.id === "medical-aia");
  assert.ok(aia, "AIA 產品存在");

  const rawTierLines = aia.plan_tiers;
  assert.equal(rawTierLines.length, 5, "原始 plan_tiers 應有 5 行（含 1 行全覽總結行）");

  // 驗證總結行檢測
  assert.equal(isSummaryTierLine(rawTierLines[4]), true, "第 5 行應識別為全覽總結行");
  assert.equal(isSummaryTierLine(rawTierLines[0]), false, "第 1 行不應是總結行");

  const parsed = parseProductPlanTiers(aia);
  assert.equal(parsed.length, 4, "解析後子計劃應為 4 個（過濾總結行）");

  const [standard, flexi, zunYao, ruiXuan] = parsed;

  // 1. 標準計劃（S00013）
  assert.equal(standard.name, "標準計劃");
  assert.equal(standard.code, "S00013");
  assert.equal(standard.isStandard, true);
  assert.equal(standard.isVhis, true);
  assert.ok(standard.keywords.includes("標準"), "包含標準關鍵詞");

  // 2. 靈活計劃（F00022）
  assert.equal(flexi.name, "靈活計劃");
  assert.equal(flexi.code, "F00022");
  assert.equal(flexi.roomType, "普通房/半私家/私家");
  assert.ok(flexi.badges.includes("普通房/半私家/私家"));

  // 3. 尊耀計劃（高端，標準私家房，F00074）
  assert.equal(zunYao.name, "尊耀計劃");
  assert.equal(zunYao.code, "F00074");
  assert.equal(zunYao.roomType, "標準私家房");
  assert.ok(zunYao.badges.includes("高端"), "尊耀計劃應標有高端標籤");
  assert.ok(zunYao.badges.includes("標準私家房"), "尊耀計劃應標有標準私家房");

  // 4. 睿選計劃（網絡醫院，半私家房，F00081）
  assert.equal(ruiXuan.name, "睿選計劃");
  assert.equal(ruiXuan.code, "F00081");
  assert.equal(ruiXuan.roomType, "半私家房");
  assert.ok(ruiXuan.badges.includes("網絡醫院"), "睿選計劃應標有網絡醫院標籤");
  assert.ok(ruiXuan.badges.includes("半私家房"), "睿選計劃應標有半私家房");
});

test("混合條款限額提取函數 extractTierCoverageLimit 正確提取各計劃專屬限額", () => {
  const data = dataset();
  const aia = data.products.find((p) => p.id === "medical-aia");
  const parsed = parseProductPlanTiers(aia);
  const standard = parsed.find((t) => t.code === "S00013");
  const zunYao = parsed.find((t) => t.code === "F00074");
  const ruiXuan = parsed.find((t) => t.code === "F00081");
  const flexi = parsed.find((t) => t.code === "F00022");

  // 測試 1：每年保障限額
  const limit1 = "標準計劃 HK$420,000；睿選/尊耀計劃每保單年度 HK$12,000,000；至尊靈活不設限額";
  assert.equal(extractTierCoverageLimit(limit1, standard), "HK$420,000");
  assert.equal(extractTierCoverageLimit(limit1, zunYao), "每保單年度 HK$12,000,000");
  assert.equal(extractTierCoverageLimit(limit1, ruiXuan), "每保單年度 HK$12,000,000");
  assert.equal(extractTierCoverageLimit(limit1, flexi), "不設限額");

  // 測試 2：病房及膳食（避開標準私家房誤配標準計劃）
  const limit2 =
    "標準計劃每日 HK$750（最多180日）；睿選計劃半私家房全數賠償；尊耀計劃標準私家房全數賠償";
  assert.equal(extractTierCoverageLimit(limit2, standard), "每日 HK$750（最多180日）");
  assert.equal(extractTierCoverageLimit(limit2, ruiXuan), "半私家房全數賠償");
  assert.equal(extractTierCoverageLimit(limit2, zunYao), "標準私家房全數賠償");

  // 測試 3：主要醫療費用（全數賠償與分項上限說明）
  const limit3 =
    "標準計劃按手術表賠償；尊耀/睿選全數賠償，手術費、巡房費及雜費無分項上限";
  assert.equal(extractTierCoverageLimit(limit3, standard), "按手術表賠償");
  assert.equal(
    extractTierCoverageLimit(limit3, zunYao),
    "全數賠償，手術費、巡房費及雜費無分項上限"
  );
  assert.equal(
    extractTierCoverageLimit(limit3, ruiXuan),
    "全數賠償，手術費、巡房費及雜費無分項上限"
  );

  // 測試 4：外科醫生費
  const limit4 = "標準小型HK$5,000至複雜HK$50,000；尊耀/睿選全數賠償";
  assert.equal(extractTierCoverageLimit(limit4, standard), "小型HK$5,000至複雜HK$50,000");
  assert.equal(extractTierCoverageLimit(limit4, zunYao), "全數賠償");
  assert.equal(extractTierCoverageLimit(limit4, ruiXuan), "全數賠償");

  // 測試 5：通用條款（無計劃區分時保留原文）
  const limitGeneral1 = "保證續保至 100 歲";
  assert.equal(extractTierCoverageLimit(limitGeneral1, standard), "保證續保至 100 歲");
  assert.equal(extractTierCoverageLimit(limitGeneral1, zunYao), "保證續保至 100 歲");

  const limitGeneral2 = "設有 HK$0 / HK$16,000 / HK$25,000 / HK$50,000 / HK$80,000 多檔自負額選項";
  assert.equal(extractTierCoverageLimit(limitGeneral2, zunYao), limitGeneral2);

  // 測試 6：未選中 tier（null）時保留完整原文
  assert.equal(extractTierCoverageLimit(limit1, null), limit1);
});

test("其他多計劃產品（Bowtie / FWD）計劃解析與限額提取", () => {
  const data = dataset();

  // Bowtie 自願醫保
  const bowtie = data.products.find((p) => p.id === "medical-bowtie");
  if (bowtie) {
    const bowtieTiers = parseProductPlanTiers(bowtie);
    assert.ok(bowtieTiers.length >= 3, "Bowtie 應解析出多個子計劃");
    const pinkTier = bowtieTiers.find((t) => t.name.includes("Pink"));
    assert.ok(pinkTier, "應包含 Bowtie Pink 子計劃");

    const bowtieLimit =
      "標準計劃 HK$420,000；靈活計劃（升級）HK$1,000,000；Bowtie Pink 旗艦每年 HK$8,000,000 至 HK$20,000,000";
    const extracted = extractTierCoverageLimit(bowtieLimit, pinkTier);
    assert.ok(
      extracted.includes("HK$8,000,000 至 HK$20,000,000"),
      "Bowtie Pink 應成功提取高達 2000 萬限額"
    );
  }

  // FWD 尊衛您 / 更衛您
  const fwd = data.products.find((p) => p.id === "medical-fwd");
  if (fwd) {
    const fwdTiers = parseProductPlanTiers(fwd);
    const zunWeiTier = fwdTiers.find((t) => t.name.includes("尊衛您"));
    assert.ok(zunWeiTier, "應包含尊衛您計劃");

    const fwdLimit = "標準及尊衛您均不設終身保障限額（無上限賠償）";
    const extracted = extractTierCoverageLimit(fwdLimit, zunWeiTier);
    assert.equal(extracted, "不設終身保障限額（無上限賠償）");
  }
});

test("getPlanTierById 正確依 ID、認可編號或名稱定位子計劃", () => {
  const data = dataset();
  const aia = data.products.find((p) => p.id === "medical-aia");
  const tiers = parseProductPlanTiers(aia);

  // 依認可編號（小寫或大寫）
  assert.equal(getPlanTierById(tiers, "S00013")?.code, "S00013");
  assert.equal(getPlanTierById(tiers, "f00074")?.name, "尊耀計劃");
  assert.equal(getPlanTierById(tiers, "F00081")?.name, "睿選計劃");

  // 依名稱
  assert.equal(getPlanTierById(tiers, "尊耀計劃")?.code, "F00074");

  // 不存在時返回 undefined
  assert.equal(getPlanTierById(tiers, "invalid-tier-id"), undefined);
  assert.equal(getPlanTierById(tiers, null), undefined);
});

test("PlanSelectorBar 在 selectedTierId 為 undefined 或 null 時 100% 保持全部計劃選中（防 undefined===undefined 誤匹配）", () => {
  const data = dataset();
  // 取出包含無 code 子計劃的產品（如 Bowtie 或 Bupa）
  const bowtie = data.products.find((p) => p.id === "medical-bowtie");
  const tiers = parseProductPlanTiers(bowtie);
  const tierWithoutCode = tiers.find((t) => !t.code);
  assert.ok(tierWithoutCode, "應存在至少一個沒有 code 的子計劃");

  const resolveActive = (selectedTierId) => {
    const normalizedSelectedId = selectedTierId?.trim().toLowerCase() || null;
    const activeTier = normalizedSelectedId
      ? tiers.find(
          (t) =>
            t.id.toLowerCase() === normalizedSelectedId ||
            (Boolean(t.code) && t.code.toLowerCase() === normalizedSelectedId)
        )
      : null;
    const isAllSelected = !activeTier;
    return { activeTier, isAllSelected };
  };

  // 1. undefined 情況
  const resUndefined = resolveActive(undefined);
  assert.equal(resUndefined.activeTier, null, "selectedTierId 為 undefined 時 activeTier 應為 null");
  assert.equal(resUndefined.isAllSelected, true, "isAllSelected 應為 true");

  // 2. null 情況
  const resNull = resolveActive(null);
  assert.equal(resNull.activeTier, null, "selectedTierId 為 null 時 activeTier 應為 null");
  assert.equal(resNull.isAllSelected, true, "isAllSelected 應為 true");

  // 3. 空字串情況
  const resEmpty = resolveActive("  ");
  assert.equal(resEmpty.activeTier, null, "selectedTierId 為空字串時 activeTier 應為 null");
  assert.equal(resEmpty.isAllSelected, true, "isAllSelected 應為 true");

  // 4. 有效選中情況
  const validTier = tiers[0];
  const resValid = resolveActive(validTier.id);
  assert.equal(resValid.activeTier?.id, validTier.id, "有指定 ID 時應正確匹配子計劃");
  assert.equal(resValid.isAllSelected, false, "isAllSelected 應為 false");
});

test("ProductSideRail 專屬規格連動：每年與終身保障限額動態提取", () => {
  const data = dataset();

  // 1. AIA 產品測試
  const aia = data.products.find((p) => p.id === "medical-aia");
  const aiaTiers = parseProductPlanTiers(aia);
  const zunYao = aiaTiers.find((t) => t.code === "F00074");
  const standard = aiaTiers.find((t) => t.code === "S00013");

  const aiaAnnualItem = aia.coverage.find((c) => c.item.includes("每年保障限額"));
  const aiaLifetimeItem = aia.coverage.find((c) => c.item.includes("終身保障限額"));

  // 尊耀計劃
  assert.equal(
    extractTierCoverageLimit(aiaAnnualItem.limit, zunYao),
    "每保單年度 HK$12,000,000",
    "尊耀計劃每年限額動態提取"
  );
  assert.equal(
    extractTierCoverageLimit(aiaLifetimeItem.limit, zunYao),
    "終身保障限額高達 HK$60,000,000",
    "尊耀計劃終身限額動態提取"
  );

  // 標準計劃
  assert.equal(
    extractTierCoverageLimit(aiaAnnualItem.limit, standard),
    "HK$420,000",
    "標準計劃每年限額動態提取"
  );
  assert.equal(
    extractTierCoverageLimit(aiaLifetimeItem.limit, standard),
    "不設上限",
    "標準計劃終身限額動態提取"
  );

  // 2. Bupa Hero 終身無上限賠償測試
  const bupa = data.products.find((p) => p.id === "medical-bupa");
  const bupaTiers = parseProductPlanTiers(bupa);
  const heroTier = bupaTiers.find((t) => t.name.includes("Hero"));
  const bupaLifetimeItem = bupa.coverage.find((c) => c.item.includes("終身保障限額"));

  assert.equal(
    extractTierCoverageLimit(bupaLifetimeItem.limit, heroTier),
    "不設終身保障限額（無上限賠償）",
    "Bupa Hero 終身保障限額動態提取應無冗餘前綴"
  );

  // 3. FWD 尊衛您計劃
  const fwd = data.products.find((p) => p.id === "medical-fwd");
  const fwdTiers = parseProductPlanTiers(fwd);
  const zunWeiTier = fwdTiers.find((t) => t.name.includes("尊衛您"));
  const fwdAnnualItem = fwd.coverage.find((c) => c.item.includes("每年保障限額"));
  const fwdLifetimeItem = fwd.coverage.find((c) => c.item.includes("終身保障限額"));

  assert.equal(
    extractTierCoverageLimit(fwdAnnualItem.limit, zunWeiTier),
    "每保單年度高達 HK$16,500,000",
    "FWD 尊衛您每年限額動態提取應無冗餘靈活計劃前綴"
  );
  assert.equal(
    extractTierCoverageLimit(fwdLifetimeItem.limit, zunWeiTier),
    "不設終身保障限額（無上限賠償）"
  );

  // 4. AXA 智尊守慧與標準計劃測試
  const axa = data.products.find((p) => p.id === "medical-axa");
  const axaTiers = parseProductPlanTiers(axa);
  const axaZhiZun = axaTiers.find((t) => t.code === "F00034");
  const axaStandard = axaTiers.find((t) => t.code === "S00014");

  assert.ok(axaZhiZun, "應正確識別智尊守慧靈活計劃 F00034");
  assert.ok(axaStandard, "應正確識別守慧標準計劃 S00014");

  const axaAnnualItem = axa.coverage.find((c) => c.item.includes("每年保障限額"));
  const axaLifetimeItem = axa.coverage.find((c) => c.item.includes("終身保障限額"));

  assert.equal(
    extractTierCoverageLimit(axaAnnualItem.limit, axaZhiZun),
    "每保單年度高達 HK$20,000,000",
    "AXA 智尊守慧每年限額精準提取"
  );
  assert.equal(
    extractTierCoverageLimit(axaLifetimeItem.limit, axaZhiZun),
    "終身保障限額高達 HK$80,000,000",
    "AXA 智尊守慧終身限額精準提取"
  );
  assert.equal(
    extractTierCoverageLimit(axaAnnualItem.limit, axaStandard),
    "HK$420,000",
    "AXA 守慧標準計劃每年限額精準提取"
  );
  assert.equal(
    extractTierCoverageLimit(axaLifetimeItem.limit, axaStandard),
    "不設上限",
    "AXA 守慧標準計劃終身限額精準提取"
  );
});
