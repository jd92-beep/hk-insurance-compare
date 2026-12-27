import type { Product } from "../types/insurance";
export const AIG_TRAVEL_NOTICE = {
  checkedAt: "2026-12-27",
  source: "https://www.aig.com.hk/zh/personal/travel-insurance",
  text: "美亞確認「旅遊智易保」已停止提供，亦不可續保。2026年1月1日起，香港直銷、旅行社及航空公司渠道停止銷售個人旅保；其他代理或中介渠道仍有其他旅保。舊保單繼續按其條款及批註受保。",
} as const;
export function isReferenceOnlyProduct(product: Pick<Product, "id" | "record_status">): boolean {
  return product.id === "travel-aig" || product.record_status === "archived" || product.record_status === "discontinued";
}
export function pendingIdentity(product: Pick<Product, "identity_unconfirmed" | "product_name_zh">): boolean {
  return product.identity_unconfirmed === true || Boolean(product.product_name_zh?.includes("原產品名稱待核"));
}
/** Keep old links readable without offering a duplicate or unidentified policy as a new choice. */
export function canOfferComparison(product: Pick<Product, "canonical_product_id" | "identity_unconfirmed" | "product_name_zh">): boolean {
  return !product.canonical_product_id && !pendingIdentity(product);
}
/** Keep service documents discoverable without presenting them as sale or tariff evidence. */
export function hideUnavailablePremium(product: Product): boolean {
  return pendingIdentity(product) || product.service_only === true;
}
/** An explicit comparison can retain old records, but never seed or score them. */
export function eligibleForRanking(product: Product): boolean {
  return !hideUnavailablePremium(product) && !isReferenceOnlyProduct(product) && product.record_status === "active";
}
/** An insurer's servicing form is not evidence of a quote for new business. */
export function pendingPremium(product: Product): boolean {
  return product.service_only === true || (!product.premium_available && /未核實/.test(product.premium_range));
}
export function purchaseUrl(product: Product): string | undefined {
  if (hideUnavailablePremium(product) || isReferenceOnlyProduct(product)) return undefined;
  const candidate = product.official_buy_url || product.promo?.buy_url;
  if (!candidate) return undefined;
  try {
    const url = new URL(candidate);
    return url.protocol === "https:" && !url.username && !url.password && !/\.pdf$/i.test(url.pathname) ? url.href : undefined;
  } catch { return undefined; }
}

/** Never send a specific plan's CTA to a different plan in the series. */
export function withPlanDestination(product: Product, planKey?: string): Product {
  if (!planKey || !product.plan_official_urls) return product;
  const url = Object.hasOwn(product.plan_official_urls, planKey) ? product.plan_official_urls[planKey] : undefined;
  const scoped = { ...product, official_buy_url: url, promo: undefined };
  const target = purchaseUrl(scoped);
  return { ...scoped, official_buy_url: target, source_urls: target ? [target] : [] };
}
