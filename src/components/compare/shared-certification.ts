import type { Product } from "../../types/insurance";

export interface SharedCertification {
  code: string;
  products: { id: string; name: string }[];
}

/** Only exact VHIS base codes explicitly present in each product are compared. */
export function sharedCertifications(products: readonly Product[]): SharedCertification[] {
  const byCode = new Map<string, Map<string, string>>();
  for (const product of products) {
    const tiers = product.plan_tiers ?? [];
    const extract = (text: string) => text.match(/(?<![A-Za-z0-9])[SF]\d{5}(?![A-Za-z0-9])/g) ?? [];
    const named = tiers.flatMap(extract);
    const codes = new Set(named.length ? named : extract(`${product.product_name_zh ?? ""} ${product.product_name ?? ""}`));
    for (const code of codes) {
      const entries = byCode.get(code) ?? new Map<string, string>();
      entries.set(product.id, product.product_name_zh || product.product_name);
      byCode.set(code, entries);
    }
  }
  return [...byCode].flatMap(([code, entries]) => entries.size > 1
    ? [{ code, products: [...entries].map(([id, name]) => ({ id, name })) }]
    : []);
}
