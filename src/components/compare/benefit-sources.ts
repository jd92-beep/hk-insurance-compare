import type { Product } from "../../types/insurance";
import { evidenceEntries, type EvidenceEntry } from "../../lib/pdf-evidence.ts";
import { explicitBenefitTiers } from "../../lib/explicit-benefit-tiers.ts";
import { travelBenefitTiers } from "../../lib/travel-benefit-rows.ts";
import { coverageKey, resolveCoverage } from "./canonical-benefits.ts";

// Edition-specific comparisons, not product-wide exclusions. See the source matrix
// in docs/review/2026-12-18-compare-coverage.md for the three distinct services.
const relatedServices: Record<string, { note?: string; links: [string, string][] }> = {
  "travel-blue-cross": {
    note: "行李維修費同延誤津貼唔等於上門交收或貴賓室服務。所查版本亦未列同類子女教育補助。",
    links: [["取消及延誤 p.31–33", "/docs/brochures/blue-cross-hk-travelsmart-policy-202511.pdf#page=31"],
      ["行李 p.34", "/docs/brochures/blue-cross-hk-travelsmart-policy-202511.pdf#page=34"]],
  },
  "travel-axa": {
    note: "直銷保單列有護送兒童、行李維修估值同旅程受阻保障，未核到對應嘅教育補助、上門交收或貴賓室通行證。",
    links: [["兒童護送 p.53", "/docs/brochures/axa-smarttraveller-plus-direct-n-h901-stv0324d-v1.pdf#page=53"],
      ["行李 p.60", "/docs/brochures/axa-smarttraveller-plus-direct-n-h901-stv0324d-v1.pdf#page=60"],
      ["旅程受阻 p.64", "/docs/brochures/axa-smarttraveller-plus-direct-n-h901-stv0324d-v1.pdf#page=64"]],
  },
  "travel-msig": {
    links: [["教育補助 p.27", "/docs/brochures/msig-itravel-go-single-policy-istcg07-202609.pdf#page=27"],
      ["維修交收條款", "https://www.msig.com.hk/sites/msig_hk/files/downloads/HK_Flyer_Exclusive%20privileges%20to%20elevate%20your%20travel%20experience_202510_7.pdf#page=2"],
      ["貴賓室條款", "https://insure.msig.hk/Direct/en/promotion/msig-easy-lounge"]],
  },
};

export function compareBenefits(products: Product[]) {
  const resolved = resolveCoverage(products);
  const sources = products.map(p => {
    const byRow = new Map<string, EvidenceEntry[]>();
    for (const entry of evidenceEntries(p)) {
      if (entry.kind !== "coverage") continue;
      const key = coverageKey(products[0].category, entry.item);
      const rows = byRow.get(key) ?? [];
      rows.push(entry);
      byRow.set(key, rows);
    }
    return byRow;
  });
  return [...resolved.matched, ...resolved.others].map(row => ({
    ...row,
    related: row.key === "other-特色保障（單次）" && products.some((p,i) =>
      p.id === "travel-msig" && row.limits[i]?.includes("兒童教育補助金") &&
      sources[i].get(row.key)?.some(e => e.review && e.url.includes("h1044_itravel_go_single_20260917")))
      ? relatedServices : undefined,
    tiers: products.map((product, i) => {
      const text = row.limits[i];
      if (!text) return null;
      return travelBenefitTiers(product.id, row.key, sources[i].get(row.key) ?? [])
        ?? explicitBenefitTiers(product, text);
    }),
    entries: sources.map((s, i) => {
      const distinct = new Map<string, EvidenceEntry>();
      for (const entry of s.get(row.key) ?? []) {
        if (!entry.quote) continue;
        const id = entry.url + ":" + entry.page;
        const prior = distinct.get(id);
        if (!prior || (!prior.review && entry.review) ||
            (entry.review && !row.limits[i]?.includes(prior.limit) && row.limits[i]?.includes(entry.limit))) {
          distinct.set(id, entry);
        }
      }
      return [...distinct.values()];
    }),
    standalone: row.key.startsWith("other-") && row.limits.filter(Boolean).length === 1,
  }));
}

export type Benefit = ReturnType<typeof compareBenefits>[number];
