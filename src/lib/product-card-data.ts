import { evidenceEntries } from "./pdf-evidence.ts";
import type { Product } from "@/types/insurance";

export interface CardSellingPoint {
  label: string;
  text: string;
  source?: string;
}

export interface CardPlanTiers {
  tiers: string[];
  totalTierCount: number;
  vhisCode?: string | null;
  deductibles?: string | null;
  multiple: boolean;
}

export interface CompactPremiumInfo {
  text: string;
  isQuoteOnly: boolean;
  subtext?: string;
}

function cleanText(str?: string | null): string {
  if (!str) return "";
  return str
    .replace(/（[^）]*整理[^）]*）/g, "")
    .replace(/（[^）]*來源[^）]*）/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Product-specific exceptions: never borrow another product or a later edition's benefits. */
const spotlights: Record<string, CardSellingPoint> = {
  "critical-illness-bowtie": {
    label: "多重危疾保障",
    text: "多重保障及早期兼多重保障版本，受保期內嚴重危疾最多索償 5 次，須符合等候期及個別疾病條件。",
    source: "https://www.bowtie.com.hk/en/insurance/critical-illness",
  },
  "high-end-axa-global-elite": {
    label: "預先授權",
    text: "非緊急入院或手術前可申請確認保障，獲批後可按條件安排免找數。",
    source: "https://www.axa.com.hk/zh/pre-authorisation",
  },
  "medical-bolttech": {
    label: "智適簡標準計劃",
    text: "每年重新計算保障限額，保證續保至 100 歲。可由多名保單持有人共同投保。",
    source: "https://bolttechinsurance.hk/brochure/VHIS.pdf",
  },
  "travel-cntaiping": {
    label: "2019 年舊版",
    text: "尊貴、優越及標準計劃單次最長 182 日，中國計劃最長 60 日。",
    source: "/docs/brochures/china-taiping-hk-comprehensive-travel-2019-policy.pdf#page=10",
  },
  "home-china-taiping": {
    label: "工銀分銷・2021 年 3 月舊版",
    text: "計劃一／二／三家居財物上限分別為 HK$120 萬／80 萬／30 萬；水損墊底費 HK$1,000。",
    source: "/docs/brochures/china-taiping-icbc-domestic-care-2021-leaflet.pdf#page=1",
  },
  "motor-china-taiping": {
    label: "綜合保險",
    text: "包括意外碰撞、火焚、偷竊或惡意行為引致嘅車身損失。",
    source: "https://www.hk.cntaiping.com/product/110763.html",
  },
};

export function pendingIdentity(product: Product): boolean {
  return product.product_name_zh?.includes("原產品名稱待核") ?? false;
}

/** A local filename alone is not a review. An external extract needs a URL and quotation. */
export function sourcedCoverage(product: Product, entries = evidenceEntries(product)) {
  const reviewed = new Set(entries
    .filter(e => e.kind === "coverage" && e.review)
    .map(e => product.coverage[e.index]));
  return product.coverage.filter(row => !product.id || reviewed.has(row) ||
    (row.source_url?.startsWith("https://") && row.quote?.trim()));
}

/** Keep a point and its own source together: different benefits can have identical amounts. */
export function deriveCardSellingPoints(product: Product): CardSellingPoint[] {
  const special = spotlights[product.id];
  const points = special ? [special] : [];
  const negative = /未核實|待核|未提供|未收錄|未列|未見|未核到|不保(?!事項)|不(?:涵蓋|包括|承保|適用)|非無條件保證/;
  const entries = evidenceEntries(product);
  const coverage = sourcedCoverage(product, entries).filter(row => row.limit && !negative.test(row.limit));
  const priority = product.category === "home"
    ? /家居物品|家居財物|室內財物|家庭財物|法律責任/
    : /每年(?:最高)?保障(?:限額|總額)|終身保障限額|海外醫療|醫療費用|身故|危疾保障/;
  const secondary = /病房|手術|業餘及休閒運動|嚴重危疾|公眾責任|第三者|救援|緊急醫療運送/;
  const weight = (item: string) => priority.test(item) ? 0 : secondary.test(item) ? 1 : 2;
  const rank = (row: Product["coverage"][number]) =>
    weight(row.item) + (row.source_url?.startsWith("https:") ? 4 : 0);
  for (const row of coverage.sort((a, b) => rank(a) - rank(b))) {
    if (points.length === 3) break;
    if (!row.item || /依細項上限|^詳見保單/.test(row.limit)) continue;
    const text = cleanText(row.limit);
    const label = /^(海外|緊急)?醫療費用$/.test(row.item) ? "醫療保障"
      : row.item === "緊急醫療運送" ? "全球救援" : row.item;
    if (points.some(p => p.label === label)) continue;
    points.push({ label, text, ...(row.source_url && { source: row.source_url }) });
  }
  if (points.length) return points;
  // Some series have no single benefits table: quote a scoped, cited plan instead.
  for (const entry of entries) {
    if (!entry.review || entry.kind !== "citation") continue;
    const citation = product.citations![entry.index];
    if (points.length === 3) break;
    if (!citation.url || !citation.claim_field.startsWith("key_terms[") || !product.key_terms.includes(citation.claim_summary) ||
        !/每保單年度|保證續保|不設終身|免驗身|多重賠償|種危疾|個人責任保障/.test(citation.claim_summary) ||
        negative.test(citation.claim_summary)) continue;
    if (!points.some(p => p.text === citation.claim_summary)) {
      points.push({ label: "條款重點", text: citation.claim_summary, source: citation.url });
    }
  }
  return points;
}

/**
 * 提取計劃層級（Plan Tiers）與 VHIS 認可編號
 */
export function deriveCardPlanTiers(product: Product): CardPlanTiers {
  const rawTiers = product.plan_tiers || [];
  const cleanTiers: string[] = [];
  let vhisCode: string | null = null;

  for (const t of rawTiers) {
    if (!t) continue;
    // 檢測 VHIS 認可編號
    const vhisMatch = t.match(/([SF]\d{5}(?:-\d{2}-\d{3}-\d{2})?)/i);
    if (vhisMatch && !vhisCode) {
      vhisCode = vhisMatch[1];
    }
    // 過濾純總結行
    if (/自願醫保認可產品全覽|認可名單/i.test(t)) continue;

    let name = t
      .replace(/（只供現有保單續保）/g, "（續保）")
      .replace(/自願醫保靈活計劃（([^）]+)）/g, "$1")
      .replace(/自願醫保標準計劃/g, "標準計劃")
      .trim();

    if (name.length > 22) {
      name = name.split(/[：:;；]/)[0].trim();
    }
    if (name && !cleanTiers.includes(name)) {
      cleanTiers.push(name);
    }
  }

  // 嘗試從 coverage 中獲取自付費選項
  let deductibles: string | null = null;
  const dedCov = (product.coverage || []).find((c) =>
    /自付費|自負額|墊底費/i.test(c.item)
  );
  if (dedCov && dedCov.limit && !/未提供|未收錄/i.test(dedCov.limit)) {
    const numbers = dedCov.limit.match(/(?:HK\$|HKD|\$)\s*[\d,]+(?:萬)?/gi);
    if (numbers && numbers.length > 1) {
      deductibles = [...new Set(numbers)].slice(0, 4).join(" · ");
    }
  }

  return {
    tiers: cleanTiers.slice(0, 4),
    totalTierCount: cleanTiers.length,
    vhisCode,
    deductibles,
    multiple: cleanTiers.length > 1,
  };
}

/**
 * 提取卡片首屏極簡參考保費（單行展示，不顯示繁瑣長段文字）
 */
export function deriveCompactPremium(product: Product): CompactPremiumInfo {
  const range = product.premium_range || "";
  if (!product.premium_available || !range.trim()) {
    return { text: "需往官網即時報價", isQuoteOnly: true, subtext: "官網為準" };
  }

  // 旅遊保險優先匹配日費
  if (product.category === "travel") {
    const dayMatch = range.match(
      /(?:HK\$|HKD|\$)\s*([\d,]+(?:\.\d+)?)\s*(?:\/|每)?\s*日/i
    );
    if (dayMatch) {
      return {
        text: `單次每日約 HK$${dayMatch[1]} 起`,
        isQuoteOnly: false,
        subtext: "資料快照",
      };
    }
  }

  // 匹配月費
  const monthMatch = range.match(
    /(?:HK\$|HKD|\$)\s*([\d,]+(?:\.\d+)?)\s*(?:\/|每)\s*月/i
  );
  if (monthMatch) {
    return {
      text: `每月約 HK$${monthMatch[1]} 起`,
      isQuoteOnly: false,
      subtext: "資料快照",
    };
  }

  // 匹配日費
  const dayMatch = range.match(
    /(?:HK\$|HKD|\$)\s*([\d,]+(?:\.\d+)?)\s*(?:\/|每)?\s*日/i
  );
  if (dayMatch) {
    return {
      text: `每日約 HK$${dayMatch[1]} 起`,
      isQuoteOnly: false,
      subtext: "資料快照",
    };
  }

  // A bare amount has no billing period; never relabel a trip/package as annual.
  if (product.category === "travel" || !/每年|年繳|年費|年保費|\/年|一年/i.test(range)) {
    return { text: "查看保費及計劃條件", isQuoteOnly: false, subtext: "資料快照" };
  }

  // 匹配年費
  const yearMatch = range.match(
    /(?:每年|年繳|每年約)?\s*(?:HK\$|HKD|\$)\s*([\d,]+(?:\.\d+)?)/i
  );
  if (yearMatch) {
    return {
      text: `每年約 HK$${yearMatch[1]} 起`,
      isQuoteOnly: false,
      subtext: "資料快照",
    };
  }

  return { text: "官方即時報價", isQuoteOnly: true, subtext: "官網為準" };
}
