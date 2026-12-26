import data from "./generated/vhis-wording.json" with { type: "json" };
import supplements from "./generated/vhis-supplements.json" with { type: "json" };
import { mirroredPdfHash } from "./pdf-integrity.ts";

export interface WordingAnchor {
  officialUrl: string;
  localUrl: string;
  sha256: string;
  page: number;
  quote: string;
  /** Multiple distinct limits on a single schedule page, in the same exact quotation. */
  selection?: readonly string[];
  caption: string;
}

type PolicyClause = Pick<WordingAnchor, "page" | "quote" | "caption"> & { label: string };

/** Extra checks in the same policy (not a second document or an amendment).
 * The full certificate, URL and verified mirror must still match. */
export function wordingClauses(cert: string, url: string, versions?: Readonly<Record<string, string>>) {
  const source = wordingAnchor(cert, url, versions);
  if (!source) return [];
  const rows = (data as Readonly<Record<string, { clauses?: PolicyClause[] }>>)[cert]?.clauses ?? [];
  const { officialUrl, localUrl, sha256 } = source;
  return rows.filter(r => Number.isInteger(r.page) && r.page > 0 && r.label.trim() && r.caption.trim() && r.quote.trim())
    .map(({ page, quote, caption, label }) => ({ officialUrl, localUrl, sha256, page, quote, caption, label }));
}

export interface WordingSupplement extends WordingAnchor {
  label: string;
  effectiveDate: string;
}

/** Supplemental notices are separate files. Never reuse a page in the main policy or another certificate. */
export function wordingSupplements(cert: string, url: string, versions?: Readonly<Record<string, string>>): readonly WordingSupplement[] {
  if (!wordingAnchor(cert, url, versions)) return [];
  const refs = (supplements as Readonly<Record<string, WordingSupplement[]>>)[cert] ?? [];
  return refs.filter(ref => ref.page >= 1 && Number.isInteger(ref.page) && ref.quote.trim() && ref.label.trim() &&
    ref.officialUrl.startsWith("https://") && mirroredPdfHash(ref.localUrl, versions) === ref.sha256);
}

type WordingBand = Pick<WordingAnchor, "page" | "quote" | "caption" | "selection"> & { fromAge: number };

/** A schedule may continue on another page at an age boundary. Only the
 * passage changes: the certificate, file and reviewed version stay fixed. */
export function wordingAnchor(cert: string, url: string, versions?: Readonly<Record<string, string>>, age = 0): WordingAnchor | null {
  const anchor = (data as Readonly<Record<string, WordingAnchor & { ageBands?: WordingBand[] }>>)[cert];
  if (!anchor || anchor.officialUrl !== url || !Number.isInteger(age) || age < 0 ||
      mirroredPdfHash(anchor.localUrl, versions) !== anchor.sha256) return null;
  const { officialUrl, localUrl, sha256 } = anchor;
  const band = anchor.ageBands?.slice().reverse().find(b => b.fromAge <= age) ?? anchor;
  const { page, quote, caption, selection } = band;
  if (!Number.isInteger(page) || page < 1 || !quote?.trim() || !caption?.trim()) return null;
  return { officialUrl, localUrl, sha256, page, quote, caption, selection };
}
