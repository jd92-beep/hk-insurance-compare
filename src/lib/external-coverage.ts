import type { Product } from "../types/insurance";
import type { EvidenceEntry } from "./pdf-evidence";
import { externalPageCue } from "./external-page-cue.ts";
import reviewed from "./generated/external-coverage-links.json" with { type: "json" };

export interface ExternalRecord {
  version: string;
  tiers: string[];
  groups: Record<string, string[]>;
}
const register: Readonly<Record<string, ExternalRecord>> = reviewed;

// A page-less HTTPS HTML reference is not a PDF and has no page/highlight.
// Anchors are allowed for the same page, but fabricated PDF page fragments are not.
export function htmlPage(entry?: EvidenceEntry): string | undefined {
  if (!entry || entry.page !== null || entry.review || !entry.quote.trim()) return;
  try {
    const url = new URL(entry.url);
    const pathAndQuery = decodeURIComponent(url.pathname + url.search);
    if (url.protocol !== "https:" || url.username || url.password ||
        /\.pdf(?:$|[/?#&=;])/i.test(pathAndQuery) ||
        /(?:^|[?&;])(?:format|type|mime|content-type)=([^&;]*pdf)/i.test(url.search) ||
        /(?:^|[&#?])page\s*=/i.test(decodeURIComponent(url.hash.slice(1)))) return;
    url.hash = "";
    return url.href;
  } catch { return; }
}

// An insurer may describe a benefit on its website and list its exclusions
// only in the wording. The PDF review already binds the policy version,
// tiers and claim field. Bind the complete HTML row too, never its URL alone.
export function htmlCoverageKey(product: Product, entry: EvidenceEntry): string | undefined {
  const url = htmlPage(entry);
  if (!url || entry.kind !== "coverage" || !entry.fingerprint || product.record_status !== "active" ||
      !product.source_urls?.includes(url) || !product.source_document_version?.trim() ||
      !product.plan_tiers?.length) return;
  return "html:" + entry.fingerprint;
}

function primaryProof(row: EvidenceEntry): { stamp: string; html?: string } | undefined {
  if (row.url.startsWith("/docs/") && row.review && row.reviewKey) return { stamp: "pdf:" + row.reviewKey };
  if (externalPageCue(row)) return { stamp: row.fingerprint };
  const html = htmlPage(row);
  return html ? { stamp: "html:" + row.fingerprint, html } : undefined;
}

function validReference(entry: EvidenceEntry, primaryHtml?: string, related?: Product): boolean {
  if (primaryHtml) {
    const page = htmlPage(entry);
    if (page === primaryHtml) return true;
    // An active insurer may publish the detailed terms, second language
    // or claims examples separately. Only an explicit multi-page review
    // can join these. Ordinary HTML and archived reviews stay page-local.
    return !!page && related?.record_status === "active" &&
      new URL(page).origin === new URL(primaryHtml).origin &&
      related.source_urls?.includes(primaryHtml) && related.source_urls.includes(page);
  }
  // Existing PDF/indexed-page support remains available, but a page-less PDF,
  // insecure link or malformed HTML must never be promoted to a signed link.
  return !!externalPageCue(entry) || !!htmlPage(entry);
}

// Used by the review script and runtime alike: exact full ordered set, not a
// guessed subset. The stamp is not an assertion of live freshness or a PDF highlight.
export function externalCoverageGroup(
  product: Product, row: EvidenceEntry, entries: readonly EvidenceEntry[], relatedPages = false,
): { stamps: string[]; references: EvidenceEntry[] } | undefined {
  if (row.kind !== "coverage" || !product.source_document_version?.trim() || !Array.isArray(product.plan_tiers)) return;
  const proof = primaryProof(row);
  if (!proof) return;
  const field = `coverage[${row.index}]`;
  const references = entries.filter(e => e.kind === "citation" && !e.url.startsWith("/docs/") && product.citations?.[e.index]?.claim_field === field);
  // evidenceEntries intentionally drops unsafe targets. Do not let a dropped
  // citation turn an incomplete review into a complete signed group.
  const expected = (product.citations ?? []).flatMap((c, i) =>
    c.claim_field === field && (typeof c.url !== "string" || !c.url.startsWith("/docs/")) ? [i] : []);
  if (!references.length || JSON.stringify(expected) !== JSON.stringify(references.map(e => e.index)) ||
      references.some(e => !validReference(e, proof.html, relatedPages ? product : undefined))) return;
  if (relatedPages) {
    if (!proof.html || !references.some(e => htmlPage(e) !== proof.html)) return;
    return { stamps: ["html:related:" + row.fingerprint, ...references.map(e => e.fingerprint)], references };
  }
  // Never let an archived web extract follow a product back into active sale.
  const stamp = proof.html && product.record_status !== "active"
    ? `html:${product.record_status ?? "unknown"}:${row.fingerprint}` : proof.stamp;
  return { stamps: [stamp, ...references.map(e => e.fingerprint)], references };
}

// A public HTML/indexed passage is not a reviewed PDF highlight. Return
// undefined for unrelated products, [] for a stale, malformed or unsigned group.
export function externalCoverageReferencesWithRecord(
  product: Product, row: EvidenceEntry, entries: readonly EvidenceEntry[], record?: ExternalRecord,
): EvidenceEntry[] | undefined {
  if (!record) return;
  if (record.version !== product.source_document_version ||
      JSON.stringify(record.tiers) !== JSON.stringify(product.plan_tiers)) return [];
  const stamps = record.groups?.[row.index];
  const relatedPages = typeof stamps?.[0] === "string" && stamps[0].startsWith("html:related:");
  const group = externalCoverageGroup(product, row, entries, relatedPages);
  if (!group || !Array.isArray(stamps) || JSON.stringify(stamps) !== JSON.stringify(group.stamps)) return [];
  return group.references;
}

export function externalCoverageReferences(
  product: Product, row: EvidenceEntry, entries: readonly EvidenceEntry[],
): EvidenceEntry[] | undefined {
  return externalCoverageReferencesWithRecord(product, row, entries, register[product.id]);
}
