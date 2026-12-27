import { vtopDisplay } from "./vtop-display.ts";
import { PDF_DOCUMENT_HASHES } from "./generated/pdf-manifest.ts";
import spacing from "./generated/pdf-display-spacing.json" with { type: "json" };
import { pdfDisplayFingerprint } from "./pdf-fingerprint.ts";

const AVO_HOME = "/docs/brochures/avo-home-hom-o-policy-zh.pdf";
const AVO_HOME_SHA = "d61d46f7a73d0cf1f8b6054a9940ee020ea644b924885f99b465f86124b8c194";
// The same extracted glyph 閱 means three different things on these pages.
// Bind each visual reading to the source, full quotation, position and context.
// Never change the raw excerpt used to find the highlight in the text layer.
const AVO_GLYPHS: Readonly<Record<string, readonly [number, number, string, string]>> = {
  "7bf3186a9e75ec93": [4, 6, "的居所閱的家居", "內"],
  "3ded7982b3bfcbc5": [4, 28, "18)閱或以上", "歲"],
  "ad8b89498975b52d": [6, 31, "壞、 閱漬、昆", "污"],
  "55ba18448c2e1480": [9, 34, "的居所閱發生的", "內"],
  "635d477ed8a10cde": [10, 84, ")個月閱仍未能", "內"],
  "d1e062f2ab9fed1c": [11, 7, "賃協議閱多於一", "內"],
  "98290f8485c9a4eb": [15, 6, "單期限閱未有就", "內"],
};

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
  // The signed F00024 locator extends into heading III for uniqueness.
  // Display the same coinsurance cell as its reviewed highlight, not the next heading.
  const healthPartner = "/docs/brochures/vhis-f00024-01-000-03-zh.pdf";
  if (page === 37 && (source === healthPartner || source === healthPartner + "#page=37") &&
      PDF_DOCUMENT_HASHES[healthPartner] === "eb40bdf7c6c16aa3df098d9347a1c13a65b22d5eb4a1da7f6830558ae7e4cc49" &&
      rawQuote === "共同保險20%III.額外保障" && text === rawQuote) return "共同保險 20%";
  if (source?.split("#")[0] === BLUE_HOME && page === 9 && PDF_DOCUMENT_HASHES[BLUE_HOME] === BLUE_HOME_SHA &&
      rawQuote === BLUE_HOME_P9 && text === BLUE_HOME_P9) {
    // P.9: six distinct plan columns, followed by eight numbered rows.
    return text.replace(/(?:20|10),000,000/g, " $&")
      .replace(/[1-8]\./g, "\n$&").replaceAll("P", " ✓ ").replaceAll("--", "- -");
  }
  if (text && page && (source === AVO_HOME || source === AVO_HOME + "#page=" + page) &&
      PDF_DOCUMENT_HASHES[AVO_HOME] === AVO_HOME_SHA && rawQuote.includes("閱")) {
    const fix = AVO_GLYPHS[pdfDisplayFingerprint(AVO_HOME, AVO_HOME_SHA, page, rawQuote)];
    if (fix && fix[0] === page) {
      const [, at, context, glyph] = fix;
      const start = rawQuote.indexOf(text);
      if (start >= 0 && rawQuote.lastIndexOf(text) === start && start <= at && at < start + text.length &&
          rawQuote.slice(at - 3, at + 4) === context) {
        return text.slice(0, at - start) + glyph + text.slice(at - start + 1);
      }
    }
  }
  const spaced = HAS_SPACING ? displayWithReviewedSpacing(text, source, page, rawQuote, SPACING, PDF_DOCUMENT_HASHES) : text;
  return vtopDisplay(spaced, text, source, page, rawQuote);
}
