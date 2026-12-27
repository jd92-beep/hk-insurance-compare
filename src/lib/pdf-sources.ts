import { PDF_COMPARISON_COPIES, PDF_SOURCE_ENTRIES, PDF_SOURCE_PREFIXES } from './generated/pdf-sources.ts';

/**
 * Recorded official/publisher source at the review date, not a freshness check,
 * rights clearance, or a warranty that the remote file is still byte-identical.
 * Historical editions require explicit issuer-verified archive evidence; superseded
 * editions are never redirected to newer documents. A source-page-only result is context, not an exact copy of the PDF.
 */
export type OfficialPdfSource = { url: string; sourcePageOnly: boolean; historical?: true };

/** Decode a generated entry; historical entries are explicit, never inferred. */
export function decodePdfSource(input: string, entries: Readonly<Record<string, string>>, prefixes: readonly string[]): OfficialPdfSource | null {
  if (typeof input !== 'string') return null;
  const match = /^(\/docs\/brochures\/[A-Za-z0-9._/-]+\.pdf)(?:#page=([1-9]\d*))?$/i.exec(input);
  if (!match) return null;
  const value = entries[match[1]];
  if (!value) return null;
  const separator = value.indexOf(':');
  if (separator < 2) return null;
  const code = value.slice(0, separator);
  const kind = code.at(-1);
  const id = code.slice(0, -1);
  if (!/^[0-9a-z]+$/.test(id) || (kind !== 'd' && kind !== 'p' && kind !== 'h')) return null;
  const prefix = prefixes[parseInt(id, 36)];
  if (!prefix) return null;
  const sourcePageOnly = kind === 'p';
  const url = prefix + value.slice(separator + 1) + (!sourcePageOnly && match[2] ? `#page=${match[2]}` : '');
  return kind === 'h' ? {url, sourcePageOnly: false, historical: true} : {url, sourcePageOnly};
}

// Direct issuer URLs in a product's source list must have the same
// historical label as the links resolved from the private document key.
let archives: Set<string> | undefined;
export function isHistoricalOriginal(url: string): boolean {
  if (!archives) {
    archives = new Set();
    for (const [key, value] of Object.entries(PDF_SOURCE_ENTRIES)) {
      if (value.split(":", 1)[0].endsWith("h")) {
        const source = officialPdfSource(key);
        if (source?.historical) archives.add(source.url);
      }
    }
  }
  return archives.has(url.split("#", 1)[0]);
}

export function officialPdfSource(input: string): OfficialPdfSource | null {
  return decodePdfSource(input, PDF_SOURCE_ENTRIES, PDF_SOURCE_PREFIXES);
}

/** Reviewed third-party PDF, never an issuer URL or a replacement for its terms. */
export function comparisonPdfCopy(input: string, page: number, digest: string | undefined) {
  if (!digest || !Number.isSafeInteger(page) || page <= 0 || typeof input !== "string") return null;
  const [path] = input.split("#");
  if (input !== path && input !== path + "#page=" + page) return null;
  if (officialPdfSource(path)?.sourcePageOnly === false) return null;
  const copy = PDF_COMPARISON_COPIES[path];
  if (!copy || copy.sha256 !== digest) return null;
  return { url: copy.url + "#page=" + page, checked: copy.checked };
}
