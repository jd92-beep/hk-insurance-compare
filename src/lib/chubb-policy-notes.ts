import type { Product } from "../types/insurance.ts";
import { evidenceEntries, evidenceHref } from "./pdf-evidence.ts";

/** Never invent a direct link from a page number. Reuse the fingerprinted,
 * version-bound citations shown on the product page, including the issuer's
 * supplemental definitions absent from the regulator's earlier files. */
const cached = new WeakMap<Product, Map<string, string>>();
const homeCareCitations: Readonly<Record<string, string>> = {
  "/docs/brochures/chubb-f00027-brochure.pdf#page=9": "brochure",
  "/docs/brochures/vhis-f00027-01-000-03-en.pdf#page=39": "homeCareEnglish",
  "/docs/brochures/vhis-f00027-01-000-03-zh.pdf#page=4": "languageRule",
  "/docs/brochures/chubb-f00027-01-000-03-bilingual-sample.pdf#page=39": "sampleEnglish",
  "/docs/brochures/chubb-f00027-01-000-03-bilingual-sample.pdf#page=94": "sampleChinese",
};

export function chubbPolicyReferences(product?: Product) {
  if (!product || product.id !== "medical-chubb-life") return;
  const found = cached.get(product);
  if (found) return found;
  const links = new Map<string, string>();
  for (const entry of evidenceEntries(product)) {
    if (!entry.review) continue;
    const supplement = entry.url.match(/^\/docs\/brochures\/chubb-(f0005[56]-\d\d-000-0[23])-supplement\.pdf#page=(\d+)$/);
    if (supplement && entry.kind === "citation" && entry.item.includes("2023年4月1日") &&
        entry.item.includes(supplement[1].toUpperCase()) && entry.item.includes("醫院定義")) {
      links.set(supplement[1].toUpperCase(), evidenceHref(product.id, entry));
    } else if (entry.item.includes("F00027-01-000-03") && entry.item.includes("居家看護")) {
      if (entry.kind === "coverage" && entry.url.endsWith("/vhis-f00027-01-000-03-zh.pdf#page=31"))
        links.set("homeCare", evidenceHref(product.id, entry));
      const key = entry.kind === "citation" ? homeCareCitations[entry.url] : undefined;
      if (key) links.set(key, evidenceHref(product.id, entry));
    }
  }
  cached.set(product, links);
  return links;
}
