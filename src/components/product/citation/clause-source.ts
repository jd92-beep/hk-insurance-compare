import { evidenceEntries, evidenceHref, isTierRow, pendingEvidenceHref, sourceTarget, type EvidenceEntry } from "../../../lib/pdf-evidence.ts";
import { externalCoverageReferences, htmlCoverageKey } from "../../../lib/external-coverage.ts";
import type { Product } from "../../../types/insurance.ts";

import reviewedClauses from "../../../lib/generated/reviewed-clause-links.json" with { type: "json" };

type ClauseTopic = "key_terms" | "exclusions";

export interface ClauseSource {
  href: string;
  exact: boolean;
  /** Only for a reviewed, multi-document set of the same VHIS clause. */
  mainCertificate?: string;
  related?: Array<{ href: string; page: number | null; summary: string; document: string; external: boolean }>;
}

// A row number alone cannot connect two policy excerpts. A reviewed group
// binds the primary and *all* supporting entries, including multiple passages
// on a single page and explicitly checked cross-document discrepancies.
const groups: Record<string, Record<string, string[]>> = reviewedClauses;
export function clauseReferenceStamp(entry: EvidenceEntry): string | null {
  if (entry.kind !== "citation" || !hasExactLocation(entry)) return null;
  if (entry.url.startsWith("/docs/")) return entry.review && entry.reviewKey ? "pdf:" + entry.reviewKey : null;
  return entry.url.startsWith("https://") ? "web:" + entry.fingerprint : null;
}

export function certificateOf(document: string): string | undefined {
  return /[（(]([SF]\d{5}-\d{2}-\d{3}-\d{2})[）)]$/u.exec(document)?.[1];
}

function reviewedSource(
  productId: string,
  primary: EvidenceEntry | undefined,
  group: (EvidenceEntry | undefined)[],
  stamps: readonly string[],
): ClauseSource | undefined {
  if (!primary || !stamps.length || group.length !== stamps.length) return;
  const ordered = [primary, ...group.filter(entry => entry !== primary)];
  if (!ordered.every((e, i) => e && clauseReferenceStamp(e) === stamps[i])) return;
  const related = ordered.slice(1).flatMap(entry => entry ? [{
    href: evidenceHref(productId, entry), page: entry.page, summary: entry.item,
    document: entry.document, external: !entry.url.startsWith("/docs/"),
  }] : []);
  // Use the complete revision, not the common product base, to label
  // otherwise identical passages from multiple certified plan levels.
  const cert = certificateOf(primary.document);
  const byLevel = related.length >= 6 && cert && related.every(r =>
    !r.external && r.page && r.summary === primary.item && certificateOf(r.document)) &&
    related.some(r => certificateOf(r.document) !== cert);
  return { href: evidenceHref(productId, primary), exact: true, related,
    ...(byLevel ? { mainCertificate: cert } : {}) };
}

const normalizeSummary = (text: string) => text.normalize("NFKC").trim();

function hasExactLocation(entry: EvidenceEntry): boolean {
  const target = sourceTarget(entry.url, entry.page);
  if (!target || !entry.quote.trim()) return false;
  if (target.local) return target.page === entry.page;
  const url = new URL(entry.url);
  const pdf = /(?:\.|%2e)pdf$/i.test(url.pathname) || new URLSearchParams(url.hash.slice(1)).has("page");
  return !pdf || target.page === entry.page;
}

export interface CoverageSupplement {
  href: string;
  page: number | null;
  external?: true;
  summary: string;
}

export function coverageSupplementLinks(product: Product, entries = evidenceEntries(product)): Map<number, CoverageSupplement[]> {
  const sources = new Map(entries.filter(entry => entry.kind === "citation").map(entry => [entry.index, entry]));
  const primary = new Map(entries.filter(entry => entry.kind === "coverage").map(entry => [entry.index, entry]));
  const supplements = new Map<number, CoverageSupplement[]>();
  for (const [index, citation] of (product.citations ?? []).entries()) {
    const key = /^coverage\[(\d+)\]$/.exec(citation.claim_field);
    if (!key) continue;
    const pos = Number(key[1]);
    const row = product.coverage?.[pos];
    const source = sources.get(index);
    if (!row?.source_url || !source?.review || !source.page || !hasExactLocation(source)) continue;
    const sameFile = source.url.split("#")[0] === row.source_url.split("#")[0];
    const explicit = source.item.startsWith("條款對照：");
    if (sameFile) {
      // The same printed row can have two verified destinations: the
      // primary heading at left, and a review of its exact per-tier cells.
      const parts = source.review.highlight_segments;
      const heading = primary.get(pos)?.review?.coverage_heading;
      const separateTierCells = heading && parts?.length && parts.every(isTierRow);
      // The main link intentionally lands on the left-hand heading. An
      // independently verified, identical passage may instead target the
      // amounts to its right (including the newborn reduction). Retain both.
      const separateAmount = heading && !parts?.length && !source.review.coverage_heading &&
        source.page === row.page && source.quote === row.quote;
      if (source.review.related_coverage !== undefined ||
          (source.page === row.page && !separateAmount && (!explicit || (source.quote === row.quote && !separateTierCells)))) continue;
    } else {
      // A schedule and the endorsement referring to it can share a page
      // number in *different* files. Never infer a pair from that number,
      // a product name, or a shared coverage index.
      const bound = primary.get(pos);
      if (!explicit || !bound || !source.review.related_coverage) continue;
      const expected = bound.review && hasExactLocation(bound) ? bound.reviewKey : htmlCoverageKey(product, bound);
      if (source.review.related_coverage !== expected) continue;
    }
    const list = supplements.get(pos) ?? [];
    list.push({ href: evidenceHref(product.id, source), page: source.page, summary: source.item });
    supplements.set(pos, list);
  }
  for (const [index, row] of primary) {
    const group = externalCoverageReferences(product, row, entries);
    if (group?.length) supplements.set(index, [...(supplements.get(index) ?? []), ...group.map(source => ({
      href: evidenceHref(product.id, source), page: source.page, summary: source.item, external: true as const,
    }))]);
  }
  return supplements;
}

export function clauseSourceLinks(product: Product) {
  return productEvidence(product).clauses;
}

// Resolve these together. A comparison column should use the same edition,
// row order and signed excerpts for benefits, key terms and exclusions.
export function productEvidence(product: Product) {
  const citations = (product.citations ?? []).map((citation, index) => ({
    index, field: citation.claim_field, summary: normalizeSummary(citation.claim_summary),
  }));
  const entries = evidenceEntries(product);
  const sources = new Map(entries.filter(entry => entry.kind === "citation").map(entry => [entry.index, entry]));

  const linksFor = (topic: ClauseTopic) => {
    const claims = product[topic] ?? [];
    const summaries = claims.map(normalizeSummary);
    const occurrences = new Map<string, number>();
    for (const summary of summaries) occurrences.set(summary, (occurrences.get(summary) ?? 0) + 1);

    return claims.map((claim, rowIndex): ClauseSource => {
      const summary = summaries[rowIndex];
      const matches = citations.filter(citation => summary && citation.summary === summary);
      const field = `${topic}[${rowIndex}]`;
      const indexed = matches.filter(citation => citation.field === field);
      const stamps = groups[product.id]?.[field];
      if (stamps) {
        const primary = indexed.length ? sources.get(indexed[0].index) : undefined;
        const group = citations.filter(c => c.field === field).map(c => sources.get(c.index));
        return reviewedSource(product.id, primary, group, stamps) ??
          { href: pendingEvidenceHref(product.id, topic, claim), exact: false };
      }
      const candidates = indexed.length || occurrences.get(summary) !== 1
        ? indexed
        : matches.filter(citation => citation.field === topic);
      const entry = candidates.length === 1 ? sources.get(candidates[0].index) : undefined;
      if (entry && hasExactLocation(entry)) {
        return { href: evidenceHref(product.id, entry), exact: true };
      }
      return { href: pendingEvidenceHref(product.id, topic, claim), exact: false };
    });
  };

  // A benefit schedule and its qualifying conditions may be on different
  // pages. Separate files need an explicitly reviewed pair of fingerprints.
  const supplements = coverageSupplementLinks(product, entries);
  return { entries, clauses: { key_terms: linksFor("key_terms"), exclusions: linksFor("exclusions"), supplements } };
}
