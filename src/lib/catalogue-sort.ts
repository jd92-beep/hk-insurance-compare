import type { Product } from "../types/insurance";
import { hideUnavailablePremium, isReferenceOnlyProduct, pendingPremium } from "./product-availability.ts";
import { evidenceEntries } from "./pdf-evidence.ts";
import { deriveCardSellingPoints, pendingIdentity, sourcedCoverage } from "./product-card-data.ts";

export const tableColumns = [
  ["insurer", "保險公司 / 產品", "公司英文名", "20%"],
  ["premium", "保費資料", "參考保費／個別報價", "17%"],
  ["tiers", "計劃層級", "列出嘅層級數", "14%"],
  ["coverage", "重點保障", "列出嘅保障摘要數", "22%"],
  ["exclusions", "不保事項", "列出嘅不保摘要數", "13%"],
  ["documents", "文件", "已收錄 PDF 數", "9%"],
  ["selected", "比較", "已加入比較", "5%"],
] as const;
export type ColumnKey = typeof tableColumns[number][0];
export type ColumnOrder = { key: ColumnKey; direction: "ascending" | "descending" } | null;

export function nextOrder(current: ColumnOrder, key: ColumnKey): ColumnOrder {
  if (current?.key !== key) return { key, direction: "ascending" };
  return current.direction === "ascending" ? { key, direction: "descending" } : null;
}

export function premiumExamples(p: Product) {
  if (hideUnavailablePremium(p) || isReferenceOnlyProduct(p) || p.premium_available || !p.premium_notes) return [];
  return evidenceEntries(p).filter(e => e.kind === "citation" && e.review &&
    p.citations?.[e.index]?.claim_field === "premium_notes" && /年費|保費/.test(e.item) && /HK\$/.test(e.item));
}

export function premiumLabel(p: Product) {
  if (isReferenceOnlyProduct(p)) return "歷史參考";
  if (pendingIdentity(p) || pendingPremium(p)) return "保費待核";
  if (premiumExamples(p).length) return "需個別報價（有例子）";
  return p.premium_available ? "有參考保費資料" : "需個別報價";
}

export function coverageRows(p: Product) {
  return sourcedCoverage(p).filter(row => !/^(未核實|待核|現行保障待核|詳見保單)/.test(row.limit));
}

/** Count distinct mirrors, not repeated citations, remote aliases or editorial notes. */
export function documentCount(p: Product) {
  const sources = [
    ...p.coverage.map(row => row.source_url),
    ...(p.citations ?? []).map(row => row.url),
    ...p.source_urls,
  ];
  return new Set(sources.flatMap(url => url?.startsWith("/docs/") && /\.pdf(?:#|$)/i.test(url)
    ? [url.split("#")[0]] : [])).size;
}

function sortValue(p: Product, key: ColumnKey, selected: (id: string) => boolean) {
  switch (key) {
    case "insurer": return p.insurer;
    case "premium": {
      const label = premiumLabel(p);
      return label === "有參考保費資料" ? 0 : label === "需個別報價（有例子）" ? 1 : label === "需個別報價" ? 2 : null;
    }
    case "tiers": return p.plan_tiers.length || null;
    case "coverage": return coverageRows(p).length || (deriveCardSellingPoints(p).length ? 1 : null);
    case "exclusions": return p.exclusions.length || null;
    case "documents": return documentCount(p) || null;
    case "selected": return selected(p.id) ? 0 : 1;
  }
}

/** Stable within equal values. Missing evidence sorts last in either direction. */
export function orderProducts(products: Product[], order: ColumnOrder, selected: (id: string) => boolean) {
  if (!order) return products;
  const rows = products.map(product => ({ product, value: sortValue(product, order.key, selected) }));
  return rows.sort(({value: a}, {value: b}) => {
    if (a === null || b === null) return Number(a === null) - Number(b === null);
    const delta = typeof a === "string" ? a.localeCompare(String(b), "en", { sensitivity: "base" }) : a - Number(b);
    return order.direction === "ascending" ? delta : -delta;
  }).map(row => row.product);
}
