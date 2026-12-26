import type { Product } from "../types/insurance";
import { evidenceEntries, sourceTarget, type EvidenceEntry } from "./pdf-evidence.ts";

/** Snapshot-source eligibility is not proof of live availability, current sale,
 * issuer identity, or claim meaning. Local PDFs require a version-bound review;
 * external sources need their own quotation and, for a PDF, a physical page. */
export function eligibleClaimSource(entry: EvidenceEntry): boolean {
  if (!entry.quote.trim()) return false;
  const target = sourceTarget(entry.url, entry.page);
  if (!target) return false;
  if (target.local) return !!entry.review && entry.page === target.page;
  const external = new URL(entry.url);
  return !/\.pdf$/i.test(external.pathname) || (entry.page !== null && entry.page === target.page);
}

/** Bind source qualifications to original row indices before any text transformations. */
export function eligibleClaimIndices(product: Product): { coverage: Set<number>; terms: Set<number> } {
  const coverage = new Set<number>();
  const terms = new Set<number>();
  const entries = evidenceEntries(product);
  for (const entry of entries) {
    if (!eligibleClaimSource(entry)) continue;
    if (entry.kind === "coverage") coverage.add(entry.index);
    if (entry.kind !== "citation") continue;
    const citation = product.citations?.[entry.index];
    if (!citation) continue;
    const indexed = /^key_terms\[(\d+)\]$/.exec(citation.claim_field);
    if (indexed) {
      const i = Number(indexed[1]);
      if (product.key_terms?.[i]?.trim() === citation.claim_summary.trim()) terms.add(i);
    } else if (citation.claim_field === "key_terms") {
      const matching = (product.key_terms ?? []).flatMap((term, i) => term.trim() === citation.claim_summary.trim() ? [i] : []);
      if (matching.length === 1) terms.add(matching[0]);
    }
  }
  return { coverage, terms };
}
