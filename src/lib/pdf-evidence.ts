import { PDF_DOCUMENT_HASHES } from "./generated/pdf-manifest.ts";
import { mirroredPdfHash } from "./pdf-integrity.ts";
import type { Product } from "@/types/insurance";
import reviewedExcerpts from "../../public/data/pdf-reviewed-excerpts.json" with { type: "json" };

export interface PdfPageRegion {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ReviewedExcerpt {
  source: string;
  scope: string;
  checked_at: string;
  highlight_segments?: readonly string[];
  scan_regions?: readonly PdfPageRegion[];
  coverage_heading?: string;
}
const reviews: Readonly<Record<string, Readonly<Record<string, ReviewedExcerpt>>>> = reviewedExcerpts;

/** Fractions of the rendered page, measured from its top-left corner. */
export function isScanRegion(region: unknown): region is PdfPageRegion {
  if (!region || typeof region !== "object") return false;
  const { x, y, width, height } = region as PdfPageRegion;
  return [x, y, width, height].every(Number.isFinite)
    && x >= 0 && y >= 0 && width > 0 && height > 0
    && x + width <= 1 && y + height <= 1;
}

export function sourceTarget(value?: unknown, explicitPage?: number | null): { url: string; page: number; local: boolean } | null {
  if (typeof value !== "string" || !value || value.includes("\\") || [...value].some(char => char.charCodeAt(0) < 32)) return null;
  const [base, hash = ""] = value.split("#");
  let local = false;
  if (base.startsWith("/")) {
    if (!/^\/docs\/brochures\/[^/?#]+\.pdf$/i.test(base)) return null;
    try { const name = decodeURIComponent(base.slice(16)); if (name.includes("/") || name.includes("\\") || name.startsWith(".")) return null; } catch { return null; }
    local = true;
  } else {
    try { const u = new URL(base); if (u.protocol !== "https:" || u.username || u.password) return null; } catch { return null; }
  }
  const fromHash = new URLSearchParams(hash).get("page");
  const candidate = explicitPage ?? (fromHash && /^\d+$/.test(fromHash) ? Number(fromHash) : 1);
  const page = Number.isSafeInteger(candidate) && Number(candidate) > 0 && Number(candidate) <= 100000 ? Number(candidate) : 1;
  return { url: base, page, local };
}

/** Preserve a validated source's anchor; use an explicit page for PDF sources. */
export function sourceHref(value?: unknown, explicitPage?: number | null): string | null {
  const target = sourceTarget(value, explicitPage);
  if (!target || typeof value !== "string") return null;
  if (target.local) return `${target.url}#page=${target.page}`;
  const external = new URL(value);
  if (/\.pdf$/i.test(external.pathname) && (explicitPage || /^#page=\d+$/i.test(external.hash))) {
    external.hash = `page=${target.page}`;
  }
  return external.href;
}

type QuotePosition = { run: number; offset: number };
export type QuoteSpan = { start: QuotePosition; end: QuotePosition };
type QuoteFailure = { status: "ambiguous" | "not-found" | "no-text" | "no-quote" };
export type QuoteResult = { status: "matched" } & QuoteSpan | QuoteFailure;
const normalize = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[\s\u00ad]/gu, "");

export function findQuote(runs: string[], quote: string): QuoteResult {
  const result = findQuoteHighlights(runs, quote);
  return result.status === "matched" ? { status: "matched", ...result.spans[0] } : result;
}

/** Literal matching only. Preserve an offset map through NFKC, ligatures and line breaks. */
export function findQuoteHighlights(runs: string[], quote: string, segments?: readonly string[]):
  { status: "matched"; spans: QuoteSpan[] } | QuoteFailure {
  const target = normalize(quote);
  if (target.length < 8) return { status: "no-quote" };
  let text = "";
  const offsets: { run: number; offset: number; end: number }[] = [];
  runs.forEach((run, runIndex) => {
    let offset = 0;
    for (const char of run) {
      const n = normalize(char);
      for (let i = 0; i < n.length; i++) offsets.push({ run: runIndex, offset, end: offset + char.length });
      text += n; offset += char.length;
    }
  });
  if (!text) return { status: "no-text" };
  const start = text.indexOf(target);
  if (start < 0) return { status: "not-found" };
  if (text.indexOf(target, start + 1) >= 0) return { status: "ambiguous" };
  const spans: QuoteSpan[] = [];
  for (const segment of segments?.length ? segments.map(normalize) : [target]) {
    if (segment.length < 8) return { status: "no-quote" };
    // A reviewed amount can legitimately recur elsewhere on the page; only locate it inside the matched clause.
    const index = target.indexOf(segment);
    if (index < 0) return { status: "not-found" };
    if (target.indexOf(segment, index + 1) >= 0) return { status: "ambiguous" };
    const first = offsets[start + index], last = offsets[start + index + segment.length - 1];
    spans.push({ start: { run: first.run, offset: first.offset }, end: { run: last.run, offset: last.end } });
  }
  return { status: "matched", spans };
}

export interface EvidenceEntry {
  kind: "coverage" | "citation" | "source";
  index: number;
  url: string;
  page: number | null;
  quote: string;
  item: string;
  limit: string;
  document: string;
  fingerprint: string;
  reviewKey?: string;
  review?: ReviewedExcerpt;
}
type EvidenceFields = Omit<EvidenceEntry, "fingerprint" | "reviewKey" | "review">;

function evidenceHash(value: unknown): string {
  let hash = 14695981039346656037n;
  for (const char of JSON.stringify(value)) hash = BigInt.asUintN(64, (hash ^ BigInt(char.codePointAt(0)!)) * 1099511628211n);
  return hash.toString(16);
}
export function evidenceEntries(product: Product, versions: Readonly<Record<string, string>> = PDF_DOCUMENT_HASHES): EvidenceEntry[] {
  const rows: EvidenceFields[] = [
    ...(product.coverage ?? []).map((row, index) => ({ kind: "coverage" as const, index, url: row.source_url ?? "", page: row.page ?? null, quote: row.quote ?? "", item: row.item, limit: row.limit, document: row.document_name ?? "來源文件" })),
    ...(product.citations ?? []).map((row, index) => ({
      kind: "citation" as const, index, url: row.url, page: row.page,
      quote: typeof row.quote === "string" ? row.quote : "",
      item: row.claim_summary, limit: "", document: row.document,
    })),
    ...(product.source_urls ?? []).map((url, index) => ({ kind: "source" as const, index, url, page: null, quote: "", item: "產品來源", limit: "", document: "來源網站／文件" })),
  ];
  return rows.filter(row => sourceTarget(row.url)).map(row => {
    const documentHash = mirroredPdfHash(row.url, versions);
    const ref = evidenceHash(["pdf-version-v1", row, documentHash ?? null]);
    const explicitPage = typeof row.page === "number" && Number.isInteger(row.page) && row.page > 0 && row.page <= 100000;
    const field = row.kind === "citation" ? product.citations?.[row.index]?.claim_field : row.kind;
    const reviewKey = documentHash && explicitPage && row.quote.trim()
      ? evidenceHash(["pdf-reviewed-v1", ref, product.plan_tiers, product.source_document_version, field]) : undefined;
    const review = reviewKey ? reviews[product.id]?.[reviewKey] : undefined;
    return { ...row, fingerprint: ref, reviewKey, review };
  });
}
export function evidenceHref(productId: string, entry: EvidenceEntry): string {
  return `/documents?${new URLSearchParams({ product: productId, kind: entry.kind, entry: String(entry.index), ref: entry.fingerprint })}`;
}

export function pendingEvidenceHref(productId: string, topic: "coverage" | "key_terms" | "exclusions", claim: string): string {
  return `/documents?${new URLSearchParams({ product: productId, topic, claim })}`;
}
export function resolveEvidence(product: Product, params: URLSearchParams): { status: "matched" | "changed" | "missing"; entry?: EvidenceEntry } {
  const index = params.get("entry");
  if (!index || !/^\d+$/.test(index)) return { status: "missing" };
  const entry = evidenceEntries(product).find(row => row.kind === params.get("kind") && row.index === Number(index));
  if (!entry) return { status: "missing" };
  if (entry.fingerprint !== params.get("ref")) return { status: "changed" };
  return { status: "matched", entry };
}
