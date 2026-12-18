import type { PageViewport, PDFPageProxy } from "pdfjs-dist";
import type { QuoteSpan } from "./pdf-evidence.ts";

type TextContent = Awaited<ReturnType<PDFPageProxy["getTextContent"]>>;
type PositionedRun = { run: number; text: string; x: number; baseline: number; width: number; height: number };
export type CoverageHeading = { label: string; reviewedText?: string };

const literal = (text: string) => text.normalize("NFKC").toLowerCase().replace(/[\s\u00ad]/gu, "");
const headingLabel = (text: string) => literal(text.normalize("NFKC").trim()
  .replace(/^(?:第\s*[零一二三四五六七八九十百\d]+\s*[節章部]\s*[-—–：:]?|\d+(?:\.\d+)+[.)、]?(?=\s|\p{Letter})|\(?[a-z0-9]+[.)、]|[•●■])/iu, "")
  .replace(/[:：]$/u, ""));

/** Reconstruct a visual line within a cell, not a consecutive range in PDF text order. */
function visualCells(runs: PositionedRun[]): PositionedRun[][] {
  const lines: PositionedRun[][] = [];
  for (const run of [...runs].sort((a, b) => a.baseline - b.baseline)) {
    const line = lines.at(-1);
    const first = line?.[0];
    if (first && run.baseline - first.baseline <= Math.min(run.height, first.height) / 5) {
      line.push(run);
    } else {
      lines.push([run]);
    }
  }

  const cells: PositionedRun[][] = [];
  for (const line of lines) {
    let previous: PositionedRun | undefined;
    for (const run of line.sort((a, b) => a.x - b.x)) {
      if (previous && run.x - (previous.x + previous.width) <= Math.min(run.height, previous.height) * 1.6) {
        cells.at(-1)!.push(run);
      } else {
        cells.push([run]);
      }
      previous = run;
    }
  }
  return cells;
}

/** The caller must first prove a unique reviewed quotation on this verified PDF page. */
export function findCoverageHeading(
  content: TextContent, viewport: PageViewport, quote: QuoteSpan, { label, reviewedText }: CoverageHeading,
): QuoteSpan[] | undefined {
  const labels = new Set([headingLabel(label), headingLabel(label.split(/[（(]/u, 1)[0])]);
  const expected = reviewedText ? literal(reviewedText) : undefined;
  const runs: PositionedRun[] = [];
  let run = 0;
  for (const item of content.items) {
    if (!("str" in item)) continue;
    const index = run++;
    if (item.dir !== "ltr" || !item.str.trim() || item.width <= 0 || item.height <= 0) continue;
    const [x, baseline] = viewport.convertToViewportPoint(item.transform[4], item.transform[5]);
    const [nextX, nextY] = viewport.convertToViewportPoint(
      item.transform[4] + item.transform[0], item.transform[5] + item.transform[1],
    );
    if (nextX <= x || Math.abs(nextY - baseline) > (nextX - x) / 40) continue;
    const scale = viewport.scale * viewport.userUnit;
    runs.push({ run: index, text: item.str, x, baseline, width: item.width * scale, height: item.height * scale });
  }

  const matches = visualCells(runs).filter(cell => {
    const text = cell.map(part => part.text).join(" ");
    if (expected) return literal(text) === expected;
    const normalized = headingLabel(text);
    return normalized.length >= 3 && labels.has(normalized);
  });
  // Do not choose between matching labels on the same page, even if one is closer.
  if (matches.length !== 1) return undefined;
  const cell = matches[0];
  if (!expected) {
    const cursor = runs.find(part => part.run === quote.start.run);
    const first = cell[0], last = cell.at(-1)!;
    if (!cursor) return undefined;
    const lineDistance = cursor.baseline - first.baseline;
    const em = Math.max(cursor.height, first.height);
    const leftOnSameRow = last.x + last.width <= cursor.x && Math.abs(lineDistance) <= em / 2;
    const sameColumn = Math.abs(cursor.x - first.x) <= em && lineDistance >= -em / 5 && lineDistance <= em * 2.5;
    if (!leftOnSameRow && !sameColumn && !cell.some(part => part.run === cursor.run)) return undefined;
  }

  // Keep each run separate: PDF drawing order can interleave distant columns.
  return cell.map(part => ({
    start: { run: part.run, offset: part.text.length - part.text.trimStart().length },
    end: { run: part.run, offset: part.text.trimEnd().length },
  }));
}
