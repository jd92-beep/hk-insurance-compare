import type { Product } from "../types/insurance";
import { pendingIdentity } from "./product-availability.ts";
import { productLifecycle } from "./product-lifecycle.ts";

/** Record status is not a sales confirmation. Identity is more fundamental. */
export function recordStateLabel(product: Pick<Product, "record_status" | "id" | "identity_unconfirmed" | "service_only" | "product_name_zh">): string | null {
  if (pendingIdentity(product)) return "產品身份待核（不代表停售）";
  if (product.service_only === true) return "僅核到保單服務；新投保待核";
  const lifecycle = productLifecycle(product);
  return lifecycle.status === "active" ? null : lifecycle.statusLabel;
}

export { hideUnavailablePremium } from "./product-availability.ts";
