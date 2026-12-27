import { evidenceEntries, evidenceHref } from "./pdf-evidence.ts";
import { levelOf } from "./vhis-levels.ts";
import { isReferenceOnlyProduct, pendingIdentity, pendingPremium } from "./product-availability.ts";
export { pendingIdentity };
import type { Product } from "@/types/insurance";

export interface CardSellingPoint {
  label: string;
  text: string;
  source?: string;
  /** Keep the original source and open the corresponding reviewed page, not just the PDF file. */
  evidenceLink?: string;
}

export interface CardPlanTiers {
  tiers: string[];
  totalTierCount: number;
  vhisCode?: string | null;
  vhisSummary?: string;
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
const spotlights: Record<string, Pick<CardSellingPoint, "label" | "text"> & { fingerprint: string }> = {
  "medical-bolttech": {
    label: "智適簡標準計劃",
    text: "繳付保費並符合續保條款及例外規定下，保證續保至 100 歲。",
    fingerprint: "926de5e60918c644",
  },
  "travel-cntaiping": {
    label: "2019 年舊版",
    text: "尊貴、優越及標準計劃單次最長 182 日，中國計劃最長 60 日。",
    fingerprint: "c082700a7ef68bd1",
  },
  "home-china-taiping": {
    label: "工銀分銷・2021 年 3 月舊版",
    text: "家居財物水損自付 HK$1,000，其他意外 HK$500。與太平公司舊冊不同。",
    fingerprint: "a6e425f923852342",
  },
  "motor-china-taiping": {
    label: "綜合保險・建行亞洲2019年舊冊",
    text: "舊冊列明意外碰撞、火焚、偷竊或惡意行為引致嘅車身損失，不能當作現行保障。",
    fingerprint: "db32eb34190aa2f1",
  },
};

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
  if (pendingIdentity(product)) return [];
  const special = spotlights[product.id];
  const points: CardSellingPoint[] = [];
  const negative = /未核實|待核|未提供|未收錄|未列|未見|未核到|不保(?!事項)|不(?:涵蓋|包括|承保|適用)|非無條件保證/;
  const entries = evidenceEntries(product);
  // A hand-written summary is valid only for the reviewed edition and clause.
  if (special) {
    const clause = entries.find(e => e.review && e.fingerprint === special.fingerprint);
    if (clause) points.push({ label: special.label, text: special.text, source: clause.url, evidenceLink: evidenceHref(product.id, clause) });
  }
  const coverage = sourcedCoverage(product, entries).filter(row => row.limit && !negative.test(row.limit));
  const priority = product.category === "home"
    ? /家居物品|家居財物|室內財物|家庭財物|法律責任/
    : product.category === "critical-illness"
    ? /嚴重危疾|危疾保障|多重危疾|早期危疾/
    : /每年(?:最高)?保障(?:限額|總額)|終身保障限額|每病症保障限額|網絡專用額外每病症限額|每病症非網絡墊底費|海外醫療|醫療費用|身故|危疾保障/;
  const secondary = /病房|手術|業餘及休閒運動|嚴重危疾|公眾責任|第三者|救援|緊急醫療運送/;
  const weight = (item: string) => priority.test(item) ? 0 : secondary.test(item) ? 1 : 2;
  const rank = (row: Product["coverage"][number]) =>
    weight(row.item) + (row.source_url?.startsWith("https:") ? 4 : 0);
  for (const row of coverage.sort((a, b) => rank(a) - rank(b))) {
    if (points.length === 3) break;
    if (!row.item || /依細項上限|^詳見保單/.test(row.limit)) continue;
    const text = cleanText(row.limit);
    const label = product.id === "home-china-taiping" && row.source_url?.includes("domestic-care-202101.pdf")
      ? "太平公司・2021 年 1 月舊版 " + row.item
      : /^(海外|緊急)?醫療費用$/.test(row.item) ? "醫療保障"
      : row.item === "緊急醫療運送" ? "全球救援" : row.item;
    if (points.some(p => p.label === label)) continue;
    const reviewed = entries.find(e => e.kind === "coverage" && e.review && product.coverage[e.index] === row);
    points.push({
      label, text,
      ...(row.source_url && { source: row.source_url }),
      ...(reviewed && { evidenceLink: evidenceHref(product.id, reviewed) }),
    });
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
      points.push({ label: "條款重點", text: citation.claim_summary, source: citation.url, evidenceLink: evidenceHref(product.id, entry) });
    }
  }
  return points;
}

/**
 * 提取計劃層級（Plan Tiers）與 VHIS 認可編號
 */
export function deriveCardPlanTiers(product: Product): CardPlanTiers {
  const rawTiers = product.plan_tiers || [];
  // Identical commercial names may denote different issuers. Count the
  // registered bases, not deduplicated names or deductible/currency options.
  const codes = rawTiers.map(line => line.match(/認可編號\s+([SF]\d{5})(?!\d)/)?.[1]);
  const byCode = product.category === "medical" && codes.length > 1 &&
    codes.every(Boolean) && new Set(codes).size === codes.length;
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
    if (byCode && vhisMatch) name = name.split(/[：:]/, 1)[0] + " " + vhisMatch[1];
    if (name && !cleanTiers.includes(name)) {
      cleanTiers.push(name);
    }
  }

  // 嘗試從 coverage 中獲取自付費選項
  let deductibles: string | null = null;
  const dedCov = (product.coverage || []).find((c) =>
    /自付費|自負額|墊底費/i.test(c.item)
  );
  // Keep currencies, eligibility, and the tier each amount belongs to.
  if (dedCov?.limit && !/未提供|未收錄|未核實|待核實/i.test(dedCov.limit)) {
    deductibles = dedCov.limit;
  }

  let vhisSummary: string | undefined;
  if (byCode) {
    const standard = codes.filter(code => code?.startsWith("S")).length;
    const levels = new Set(product.coverage.map(levelOf));
    const complete = !levels.has(undefined) && codes.every(code =>
      [...levels].some(level => level?.startsWith(code + "-")));
    vhisSummary = [standard && "標準 " + standard + " 個", standard < codes.length && "靈活 " + (codes.length - standard) + " 個",
      complete && "共 " + levels.size + " 個級別"].filter(Boolean).join(" · ");
  }
  return {
    tiers: cleanTiers.slice(0, 4),
    totalTierCount: cleanTiers.length,
    vhisCode: byCode ? null : vhisCode,
    vhisSummary,
    deductibles,
    multiple: cleanTiers.length > 1,
  };
}

/**
 * 提取卡片首屏極簡參考保費（單行展示，不顯示繁瑣長段文字）
 */
export function deriveCompactPremium(product: Product): CompactPremiumInfo {
  if (pendingIdentity(product)) {
    return { text: "產品身份待核", isQuoteOnly: true, subtext: "未確認香港保單及保費" };
  }
  if (isReferenceOnlyProduct(product)) {
    return { text: "歷史參考", isQuoteOnly: true, subtext: "不作現行報價" };
  }
  const range = product.premium_range || "";
  if (pendingPremium(product)) {
    return { text: "保費待核", isQuoteOnly: true, subtext: "未有可確認嘅現行保費" };
  }
  if (!product.premium_available || !range.trim()) {
    if (product.quote_method === "adviser") {
      return { text: "需個別報價", isQuoteOnly: true, subtext: "向保險公司或顧問查詢" };
    }
    return { text: "需向保險公司查詢", isQuoteOnly: true, subtext: "官網為準" };
  }

  // One age / sex / certificate example cannot establish a minimum premium.
  if (product.premium_example_basis) {
    return { text: range, isQuoteOnly: false, subtext: "例子，並非最低價或個人報價" };
  }
  if (product.category === "medical") {
    return { text: range.split("。", 1)[0], isQuoteOnly: false, subtext: "標準保費例子，並非個人報價" };
  }

  // A leading amount may be a face value, excess or lump sum, and "$"
  // may be part of US$. Do not invent a currency, a minimum or an interval.
  // Preserve the complete basis for multi-amount and multi-tier examples.
  return {
    text: range.replace(/^年費\s*(?=HK\$|HKD)/i, "每年 "),
    isQuoteOnly: false,
    subtext: "參考保費及適用條件",
  };
}
