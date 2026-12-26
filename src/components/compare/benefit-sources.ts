import type { Product } from "../../types/insurance";
import type { EvidenceEntry } from "../../lib/pdf-evidence.ts";
import { explicitBenefitTiers } from "../../lib/explicit-benefit-tiers.ts";
import { travelBenefitTiers, type TierBreakdown } from "../../lib/travel-benefit-rows.ts";
import { coverageKey, resolveCoverage } from "./canonical-benefits.ts";
import { productEvidence } from "../product/citation/clause-source.ts";

// The first tier is not the scope of a multi-tier source. Name every tier
// where practical and refer back to the displayed rows for longer schedules.
export function supplementScope(limit: string): string {
  const scopes = limit.split("；").map(part => part.match(/^\s*([^：]{1,80})：/)?.[1]?.trim())
    .filter((scope): scope is string => !!scope && scope !== "適用條件" && /計劃|所有|全部/.test(scope));
  if (!scopes.length) return "";
  return scopes.length <= 3 ? scopes.join("／") : `${scopes.slice(0, 3).join("／")}等（詳見上方級別）`;
}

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
      ["維修交收條款", "/docs/brochures/msig-travel-service-202510-en.pdf#page=2"],
      ["貴賓室條款", "https://insure.msig.hk/Direct/en/promotion/msig-easy-lounge"]],
  },
};

// E.g. public transport and other accidents have separate limits in every
// tier. Parse each complete source line before combining; never add amounts.
function groupedLevels(product: Product, entries: EvidenceEntry[], text: string): TierBreakdown | null {
  if (entries.length < 2) return null;
  // Mirror the canonical cell's deduplication. Some sublimits share an
  // amount, but not a heading. Do not drop either name or its source link.
  const byLimit = new Map<string, Set<string>>();
  for (const entry of entries) {
    const limit = entry.limit.trim();
    const items = byLimit.get(limit) ?? new Set<string>();
    items.add(entry.item);
    byLimit.set(limit, items);
  }
  const parts = [...byLimit].map(([limit, items]) => ({ item: [...items].join("／"), limit }));
  if (parts.map(e => e.item + "：" + e.limit).join("；") !== text) return null;
  const rows = new Map<string, string[]>();
  const notes: string[] = [];
  const groups = new Map<string, string>();
  for (const { item, limit } of parts) {
    const levels = explicitBenefitTiers(product, limit);
    if (!levels?.rows.length) {
      // Keep sublimits with no explicit tier mapping as intact labelled
      // notes; never attach them to the last tier of the previous line.
      notes.push(item + "：" + limit);
      continue;
    }
    // Distinct contracts (single, cruise, annual) may occupy one category.
    // Accept only identical sequences or disjoint, explicitly named sets.
    const group = JSON.stringify(levels.rows.map(r => r.label));
    for (const { label, value, detail } of levels.rows) {
      if (groups.has(label) && groups.get(label) !== group) return null;
      groups.set(label, group);
      const values = rows.get(label) ?? [];
      values.push(item + "：" + value + (detail ? " " + detail : ""));
      rows.set(label, values);
    }
    notes.push(...levels.notes.map(note => item + "：" + note));
  }
  if (!rows.size) return null;
  return {
    rows: [...rows].map(([label, values]) => ({ label, value: values.join("；") })),
    notes,
  };
}

export function compareBenefits(products: Product[]) {
  return compareEvidence(products).benefits;
}

export function compareEvidence(products: Product[]) {
  const resolved = resolveCoverage(products);
  const evidence = products.map(productEvidence);
  const clauses = evidence.map(item => item.clauses);
  const sources = evidence.map(({ entries }) => {
    const byRow = new Map<string, EvidenceEntry[]>();
    for (const entry of entries) {
      if (entry.kind !== "coverage") continue;
      const key = coverageKey(products[0].category, entry.item);
      const rows = byRow.get(key) ?? [];
      rows.push(entry);
      byRow.set(key, rows);
    }
    return byRow;
  });
  const benefits = [...resolved.matched, ...resolved.others].map(row => {
    const entries = sources.map((s, i) => {
      const distinct = new Map<string, EvidenceEntry>();
      for (const entry of s.get(row.key) ?? []) {
        const sameBaggageRow = row.key === "baggage" && products[i].id === "travel-blue-cross"
          && entry.fingerprint === "7afe119038eb0bd5" && !!entry.review
          && s.get(row.key)?.some(e => e.review && e.url === entry.url && e.item === "行李及個人物品"
            && row.limits[i]?.includes(e.limit.trim()));
        if (!entry.quote || !entry.limit.trim() || (!sameBaggageRow && !row.limits[i]?.includes(entry.limit.trim()))) continue;
        const id = JSON.stringify([entry.url, entry.page, entry.quote, entry.item]);
        const prior = distinct.get(id);
        if (!prior || (!prior.review && entry.review)) distinct.set(id, entry);
      }
      return [...distinct.values()];
    });
    return {
    ...row,
    related: row.key === "other-特色保障（單次）" && products.some((p,i) =>
      p.id === "travel-msig" && row.limits[i]?.includes("兒童教育補助金") &&
      sources[i].get(row.key)?.some(e => e.review && e.url.includes("h1044_itravel_go_single_20260917")))
      ? relatedServices : undefined,
    tiers: products.map((product, i) => {
      const text = row.limits[i];
      if (!text) return null;
      const entries = sources[i].get(row.key) ?? [];
      return travelBenefitTiers(product.id, row.key, entries)
        ?? groupedLevels(product, entries, text)
        ?? (entries.length < 2 || entries.some(e => e.limit.trim() === text)
          ? explicitBenefitTiers(product, text) : null);
    }),
    entries,
    supplemental: entries.map((list, i) => list.flatMap(entry =>
      (clauses[i].supplements.get(entry.index) ?? []).map(link => ({ ...link, item: entry.item, limit: entry.limit })))),
    standalone: row.key.startsWith("other-") && row.limits.filter(Boolean).length === 1,
  }; });
  return { benefits, clauses };
}

export type Benefit = ReturnType<typeof compareBenefits>[number];
