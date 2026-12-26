import { PDF_DOCUMENT_HASHES } from "./generated/pdf-manifest.ts";
import spacing from "./generated/pdf-display-spacing.json" with { type: "json" };
import { pdfDisplayFingerprint } from "./pdf-fingerprint.ts";

const BLUE_HOME = "/docs/brochures/blue-cross-hk-homesafe-plus-brochure-20251204.pdf";
const BLUE_HOME_SHA = "8cb8c33d830c655977ba03fa956f794482c2864f655698d5e2aca790f272002c";
// PDF.js extracts the 38 visible ticks in this exact table as literal P.
// This is a display-only correction; never use it for matching or signing.
const BLUE_HOME_P9 = "第2部分–公眾責任A.基本保障20,000,00010,000,00010,000,00010,000,00010,000,00010,000,0001.業主責任PPPPPP2.佔用者責任PPPP--3.個人責任PPPP--4.寵物主人法律責任PPPP--5.公用地方的業主責任PPPPPP6.家庭傭工僱主責任PPPP--7.租客責任PPPP--8.法律費用及開支PPPPPP";

export type PdfDisplaySpacingRecord = { version: 1; source: string; sha256: string; page: number; quote: string; offsets: number[] };
export type PdfDisplaySpacingIndex = Readonly<Record<string, readonly PdfDisplaySpacingRecord[]>>;
const SPACING = spacing as PdfDisplaySpacingIndex;
const HAS_SPACING = Object.keys(SPACING).length > 0;

/** Exact-bound, whitespace-only formatting; raw quotations remain untouched. */
export function displayWithReviewedSpacing(text: string, source: string | undefined, page: number | null | undefined,
  rawQuote: string, index: PdfDisplaySpacingIndex, hashes: Readonly<Record<string, string>>): string {
  if (!text || !source || !Number.isSafeInteger(page) || !page || page < 1) return text;
  const [doc, fragment, extra] = source.split("#");
  if (extra !== undefined || (fragment !== undefined && fragment !== `page=${page}`)) return text;
  const sha256 = hashes[doc];
  if (!sha256 || !/^[a-f0-9]{64}$/.test(sha256)) return text;
  const candidates = index[pdfDisplayFingerprint(doc, sha256, page, rawQuote)] ?? [];
  if (!Array.isArray(candidates)) return text;
  const matches = candidates.filter(row => row && typeof row === "object" && row.version === 1 && row.source === doc && row.sha256 === sha256 &&
    row.page === page && row.quote === rawQuote);
  if (matches.length !== 1 || !Array.isArray(matches[0].offsets)) return text;
  const offsets = matches[0].offsets;
  let previous = 0;
  for (const offset of offsets) {
    if (!Number.isSafeInteger(offset) || offset <= previous || offset >= rawQuote.length ||
      /\s/u.test(rawQuote[offset - 1]) || /\s/u.test(rawQuote[offset]) ||
      (/[\uD800-\uDBFF]/u.test(rawQuote[offset - 1]) && /[\uDC00-\uDFFF]/u.test(rawQuote[offset]))) return text;
    previous = offset;
  }
  const start = rawQuote.indexOf(text);
  if (start < 0 || (text !== rawQuote && rawQuote.indexOf(text, start + 1) !== -1)) return text;
  const end = start + text.length;
  let result = "", cursor = 0;
  for (const offset of offsets) {
    if (offset <= start || offset >= end) continue;
    const local = offset - start;
    result += text.slice(cursor, local) + " "; cursor = local;
  }
  return result + text.slice(cursor);
}

export function reviewedQuoteDisplay(text: string, source: string | undefined, page: number | null | undefined, rawQuote: string): string {
  if (source?.split("#")[0] === BLUE_HOME && page === 9 && PDF_DOCUMENT_HASHES[BLUE_HOME] === BLUE_HOME_SHA &&
      rawQuote === BLUE_HOME_P9 && text === BLUE_HOME_P9) {
    // P.9: six distinct plan columns, followed by eight numbered rows.
    return text.replace(/(?:20|10),000,000/g, " $&")
      .replace(/[1-8]\./g, "\n$&").replaceAll("P", " ✓ ").replaceAll("--", "- -");
  }
  if (!HAS_SPACING) return text;
  return displayWithReviewedSpacing(text, source, page, rawQuote, SPACING, PDF_DOCUMENT_HASHES);
}
