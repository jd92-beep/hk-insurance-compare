import type { Product } from "../types/insurance";
import { purchaseUrl } from "./product-availability.ts";
import { quoteAccessLabel } from "./quote-access.ts";
import { premiumExamples } from "./premium-sample.ts";

/** A past trial establishes only that the exact linked channel was usable then. */
export function quoteDestination(product: Product): { url?: string; label: string } {
  const url = purchaseUrl(product);
  if (!url) return { label: "未有可用渠道連結" };
  const label = quoteAccessLabel(product.id, url);
  if (label) return { url, label };
  const trial = product.quote_method === "adviser" ? undefined : premiumExamples(product).find(sample => sample.method === "official-calculator" && sample.source === url);
  return { url, label: trial
    ? `前往渠道頁面（${trial.checked} 曾有網上試算）`
    : "前往相關渠道頁面" };
}
