import type { QuoteSpan } from "../../lib/pdf-evidence.ts";

const MAX_CHARACTERS = 600;
export type AccessiblePdfSelection = { kind: "heading" | "text" | "scan"; text: string; truncated: boolean };

function bounded(text: string, kind: AccessiblePdfSelection["kind"]): AccessiblePdfSelection | undefined {
  const chars = Array.from(text.trim());
  if (!chars.length) return undefined;
  return { kind, text: chars.slice(0, MAX_CHARACTERS).join(""), truncated: chars.length > MAX_CHARACTERS };
}

/** Only the actual measured spans: never copy an entire PDF page into the accessibility tree. */
export function accessibleMeasuredSelection(runs: readonly string[], spans: readonly QuoteSpan[], kind: "heading" | "text"): AccessiblePdfSelection | undefined {
  const fragments: string[] = [];
  for (const { start, end } of spans) {
    if (!Number.isInteger(start.run) || !Number.isInteger(end.run) || start.run < 0 || end.run < start.run || end.run >= runs.length ||
        !Number.isInteger(start.offset) || !Number.isInteger(end.offset) || start.offset < 0 || end.offset < 0 ||
        start.offset > runs[start.run].length || end.offset > runs[end.run].length || (start.run === end.run && end.offset <= start.offset)) return undefined;
    let fragment = "";
    for (let i = start.run; i <= end.run; i++) fragment += runs[i].slice(i === start.run ? start.offset : 0, i === end.run ? end.offset : undefined);
    if (fragment.trim()) fragments.push(fragment.trim());
  }
  return bounded(fragments.join(" … "), kind);
}

/** Scanned image regions have no machine-matched text; this is saved evidence, not OCR or an exact claim about pixels. */
export function accessibleScanExcerpt(quote: string): AccessiblePdfSelection | undefined {
  return bounded(quote, "scan");
}
