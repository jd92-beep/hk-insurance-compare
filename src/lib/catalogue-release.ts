import { purchaseUrl, isReferenceOnlyProduct, canOfferComparison } from "./product-availability.ts";
import type { Category, InsuranceData, Product } from "../types/insurance";

// Directory rows do not contain dummy coverage, premiums or citations. Consumers
// that display a policy (rather than a name/link) must request the full Product.
const DIRECTORY_FIELDS = [
  "id", "category", "insurer", "insurer_zh", "product_name", "product_name_zh",
  "plan_tiers", "premium_available", "identity_unconfirmed", "service_only",
  "canonical_product_id", "record_status",
] as const satisfies ReadonlyArray<keyof Product>;
export type ProductSummary = Pick<Product, typeof DIRECTORY_FIELDS[number]> & { hasQuoteLink?: boolean };
export interface Directory {
  generated_at: string;
  categories: Category[];
  products: ProductSummary[];
}
export interface AssetPin { path: string; sha256: string; bytes: number }
export interface ProductPack extends AssetPin { ids: string[] }
export interface CatalogueRelease {
  directory: Directory;
  sourceSha256: string;
  packs: ProductPack[];
  files: Record<"vhis-plans" | "vhis-premiums" | "evidence-audit", AssetPin>;
}

export function summarise(product: Product): ProductSummary {
  const selected = Object.fromEntries(DIRECTORY_FIELDS.flatMap(key =>
    product[key] === undefined ? [] : [[key, product[key]]]
  )) as ProductSummary;
  if (purchaseUrl(product)) selected.hasQuoteLink = true;
  return selected;
}

export function directoryFor({ generated_at, categories, products }: InsuranceData): Directory {
  return { generated_at, categories, products: products.map(summarise) };
}

export const FEATURED_TRAVEL_IDS = ["travel-fwd", "travel-blue-cross", "travel-hang-seng"] as const;

/** Used for both the lightweight index and the corresponding cards. */
export function peerProducts<T extends ProductSummary>(products: T[], current: ProductSummary): T[] {
  if (!canOfferComparison(current)) return [];
  return products.filter(p => p.category === current.category && p.id !== current.id &&
    !isReferenceOnlyProduct(p) && canOfferComparison(p))
    .sort((a, b) => Number(b.premium_available) - Number(a.premium_available))
    .slice(0, 6);
}

function decode(param: string) {
  try { return decodeURIComponent(param); } catch { return param; }
}

// The directory is always complete, even on a deep link. Resolve only the
// documents this view can actually display. A 404 must not request every policy.
export function idsForRoute(directory: Directory, path: string, requested: string | null): string[] {
  const { products } = directory;
  const parts = path.replace(/^\/+|\/+$/g, "").split("/").map(decode);
  const route = parts[0].toLowerCase(), key = parts[1];
  const ids = (rows: ProductSummary[]) => rows.map(p => p.id);
  switch (route) {
    case "": return ids(products.filter(p => FEATURED_TRAVEL_IDS.some(id => p.id === id)));
    case "categories": case "about": case "guides": case "travel": return [];
    case "insurers": case "insurer": {
      if (!key) return [];
      const names = [key, decode(key)];
      return ids(products.filter(p => names.some(name =>
        p.insurer.toLowerCase() === name.toLowerCase() || p.insurer_zh === name
      )));
    }
    case "vhis": return ids(products.filter(p => p.id === "medical-chubb-life"));
    case "documents": return ids(products.filter(p => p.id === (requested || products[0]?.id)));
    case "category": return ids(products.filter(p => p.category === key));
    case "product": case "products": return ids(products.filter(p => p.id === key));
    case "compare": case "favorites": case "data-quality": return [];
    default: return [];
  }
}
