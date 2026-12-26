import { PDF_SOURCE_ENTRIES, PDF_SOURCE_PREFIXES } from './generated/pdf-sources.ts';

/**
 * Recorded official/publisher source at the review date, not a freshness check,
 * rights clearance, or a warranty that the remote file is still byte-identical.
 * Historical and superseded editions are deliberately not redirected to newer
 * documents. A source-page-only result is context, not an exact copy of the PDF.
 */
export function officialPdfSource(input: string): { url: string; sourcePageOnly: boolean } | null {
  if (typeof input !== 'string') return null;
  const match = /^(\/docs\/brochures\/[A-Za-z0-9._/-]+\.pdf)(?:#page=([1-9]\d*))?$/i.exec(input);
  if (!match) return null;
  const value = PDF_SOURCE_ENTRIES[match[1]];
  if (!value) return null;
  const separator = value.indexOf(':');
  if (separator < 2) return null;
  const code = value.slice(0, separator);
  const kind = code.at(-1);
  const id = code.slice(0, -1);
  if (!/^[0-9a-z]+$/.test(id) || (kind !== 'd' && kind !== 'p')) return null;
  const prefix = PDF_SOURCE_PREFIXES[parseInt(id, 36)];
  if (!prefix) return null;
  const sourcePageOnly = kind === 'p';
  return { url: prefix + value.slice(separator + 1) + (!sourcePageOnly && match[2] ? `#page=${match[2]}` : ''), sourcePageOnly };
}
