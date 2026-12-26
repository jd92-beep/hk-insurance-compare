import type { Product } from "../types/insurance";
import { isReferenceOnlyProduct, pendingIdentity, purchaseUrl } from "./product-availability.ts";
import { quoteAccessLabel } from "./quote-access.ts";
import { parsePremiumCurve } from "../components/product/vhis-utils.ts";

/**
 * Live-quote boundary for a static comparison site.
 * We never call insurer quote engines, invent premiums, or estimate personal rates.
 * We surface (1) published snapshot text/tables already in the catalogue and
 * (2) a safe path to the insurer's official quote/check pages.
 */
export const LIVE_QUOTE_BOUNDARY = {
  siteDoesNotQuote: "本站唔提供即時保費試算。",
  snapshotIsNotQuote: "站內保費只係快照，唔係你嘅報價。",
  eligibilityNote: "報價入口唔等於可投保；以保險公司為準。",
} as const;

export const QUOTE_PREP_ITEMS = [
  { id: "age-dob", label: "受保人年齡／出生日期", hint: "" },
  { id: "plan-tier", label: "計劃層級／認可編號", hint: "" },
  { id: "deductible", label: "自付費／墊底費", hint: "" },
  { id: "region-room", label: "地區／病房", hint: "" },
  { id: "smoker", label: "吸煙狀況（如適用）", hint: "" },
  { id: "existing-cover", label: "現有公司醫保／自負額", hint: "" },
] as const;

// These are comparison inputs to have at hand, not mandatory application fields.
const quoteInputs: Record<string, string[]> = {
  life: ["受保人年齡及性別", "吸煙狀況", "保額及貨幣", "保障年期及續保方式", "基本計劃或附加契約", "附加保障（如適用）"],
  "critical-illness": ["受保人年齡及性別", "吸煙狀況", "保額及貨幣", "保障及繳費年期", "計劃級別", "附加保障（如適用）"],
  accident: ["受保人年齡", "職業與工作性質", "意外保額", "附加保障（如適用）"],
  travel: ["目的地", "單次或全年", "出發及回程日期", "同行人數及年齡", "計劃級別", "特別活動或郵輪（如適用）"],
  home: ["自住、出租或租住", "物業類型及地區", "樓齡及面積", "家居財物或樓宇保障額", "保險生效日", "自選保障及自負額"],
  "domestic-helper": ["家傭年齡", "本地或外傭", "全職或兼職", "合約及保障年期", "計劃級別", "生效日期"],
  motor: ["車款及出廠年份", "車輛用途及估值", "司機年齡及駕駛年資", "索償紀錄及無索償折扣", "全保或第三者保險", "自負額及生效日期"],
  pet: ["寵物種類及品種", "寵物年齡", "健康及既往病歷", "計劃級別及自負額"],
};

export function quotePrepLabels(category: string): string[] {
  if (Object.hasOwn(quoteInputs, category)) return quoteInputs[category];
  if (category === "medical") return QUOTE_PREP_ITEMS.map(item => item.label);
  if (category === "top-up-medical" || category === "high-end-medical") {
    return QUOTE_PREP_ITEMS.map(item => item.id === "plan-tier" ? "計劃級別" : item.label);
  }
  return ["計劃級別", "保障範圍", "所需保額", "保障年期"];
}

export type QuotePathwayMode =
  | "published-schedule"
  | "published-age-table"
  | "official-quote-only"
  | "reference-only"
  | "unknown";

export interface QuotePathway {
  mode: QuotePathwayMode;
  /** Short zh-HK headline for cards */
  headline: string;
  /** What the site can show from the snapshot */
  snapshotText: string | null;
  /** True when premium_notes contain a parseable official age table */
  hasAgeTable: boolean;
  ageTableRowCount: number;
  buyUrl?: string;
  buyLabel: string | null;
  notes: string | null;
  disclaimer: string;
}

function hasDigits(text: string | undefined | null): boolean {
  return Boolean(text && /\d/.test(text));
}

/**
 * Classify how a user can obtain money numbers for this record.
 * Fail-closed: no official URL → no buy CTA; reference-only → no quote path claim.
 */
export function quotePathway(product: Product): QuotePathway {
  if (pendingIdentity(product)) {
    return {
      mode: "unknown", headline: "產品身份待核", snapshotText: "未確認香港保單及保費",
      hasAgeTable: false, ageTableRowCount: 0, buyLabel: null, notes: null,
      disclaimer: "無法確認銷售狀態，不代表產品已停售。",
    };
  }
  const notes = product.premium_notes?.trim() || null;
  const snapshotText = product.premium_range?.trim() || null;
  const curve = parsePremiumCurve(product.premium_notes);
  const buyUrl = purchaseUrl(product);
  const accessLabel = quoteAccessLabel(product.id, buyUrl);
  const reference = isReferenceOnlyProduct(product);

  if (reference) {
    return {
      mode: "reference-only",
      headline: "歸檔／待覆核參考",
      snapshotText,
      hasAgeTable: Boolean(curve),
      ageTableRowCount: curve?.rows.length ?? 0,
      buyUrl: undefined,
      buyLabel: null,
      notes,
      disclaimer: "本站唔提供即時保費試算；報價入口唔等於可投保。",
    };
  }

  if (curve && curve.rows.length > 0) {
    return {
      mode: "published-age-table",
      headline: "官方年齡保費表（快照數據）",
      snapshotText,
      hasAgeTable: true,
      ageTableRowCount: curve.rows.length,
      buyUrl,
      buyLabel: buyUrl ? accessLabel ?? (product.quote_method === "adviser" ? "官方計劃及查詢途徑" : "往官網核對現行報價") : null,
      notes,
      disclaimer: "站內保費為官方文件快照，非個人報價；本站唔提供即時保費試算。",
    };
  }

  if (product.premium_available && hasDigits(snapshotText)) {
    return {
      mode: "published-schedule",
      headline: "官方參考保費（快照數據）",
      snapshotText,
      hasAgeTable: false,
      ageTableRowCount: 0,
      buyUrl,
      buyLabel: buyUrl ? accessLabel ?? "官方計劃及查詢途徑" : null,
      notes,
      disclaimer: "站內保費為官方文件快照，非個人報價；本站唔提供即時保費試算。",
    };
  }

  if (buyUrl) {
    if (product.quote_method === "adviser") {
      return {
        mode: "official-quote-only", headline: "向保險公司或顧問查詢個別報價",
        snapshotText, hasAgeTable: false, ageTableRowCount: 0, buyUrl,
        buyLabel: accessLabel ?? "官方計劃及查詢途徑", notes,
        disclaimer: "網站只提供產品資料，實際保費及投保資格以保險公司確定為準。",
      };
    }
    return {
      mode: "official-quote-only",
      headline: "向保險公司查詢個別保費",
      snapshotText,
      hasAgeTable: false,
      ageTableRowCount: 0,
      buyUrl,
      buyLabel: accessLabel ?? "官方計劃及查詢途徑",
      notes,
      disclaimer: "本站唔提供即時保費試算；實際保費及投保資格以保險公司確定為準。",
    };
  }

  return {
    mode: "unknown",
    headline: "暫無安全報價入口",
    snapshotText,
    hasAgeTable: false,
    ageTableRowCount: 0,
    buyUrl: undefined,
    buyLabel: null,
    notes,
    disclaimer: LIVE_QUOTE_BOUNDARY.siteDoesNotQuote,
  };
}

/**
 * Side-by-side published premium *text* for compare — never a numeric ranking.
 * Returns null when any selected product lacks snapshot text or mixes reference-only records.
 */
export function publishedPremiumRows(products: Product[]): {
  productId: string;
  label: string;
  text: string;
  mode: QuotePathwayMode;
}[] | null {
  if (!products.length) return null;
  return products.map((p) => {
    const pathway = quotePathway(p);
    return {
      productId: p.id,
      label: p.product_name_zh || p.product_name,
      text: pathway.snapshotText || "未提供公開保費文字",
      mode: pathway.mode,
    };
  });
}
