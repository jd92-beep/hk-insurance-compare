import type { PageViewport, PDFPageProxy } from "pdfjs-dist";
import type { QuoteSpan } from "./pdf-evidence.ts";

type TextContent = Awaited<ReturnType<PDFPageProxy["getTextContent"]>>;
type PositionedRun = { run: number; text: string; x: number; baseline: number; width: number; height: number };
export type CoverageHeading = { label: string; reviewedText?: string; premiumAge?: string };

/** Some schedules put age and prices in nonconsecutive PDF text columns.
 * Use the reviewed price cells' baseline, not a page-wide search for a short age.
 * Two text layers may repeat the identical label at the same position. */
export function premiumAgeOnRow(content: TextContent, span: QuoteSpan, age: string): QuoteSpan | undefined {
  if (!/^\d{1,3}$/.test(age)) return;
  const items = content.items.filter(item => "str" in item);
  const prices = items.slice(span.start.run, span.end.run + 1).filter(item => item.str.trim());
  const first = prices[0];
  if (!first || first.height <= 0 || prices.some(item =>
    !/^[\d,.]+$/.test(item.str.trim()) || Math.abs(item.transform[5] - first.transform[5]) > first.height * 0.15)) return;
  const edge = Math.min(...prices.map(item => item.transform[4]));
  const hits = items.flatMap((item, run) =>
    item.str.trim() === age && item.width > 0 && item.transform[4] + item.width < edge &&
      Math.abs(item.transform[5] - first.transform[5]) <= first.height * 0.15 ? [run] : []);
  const run = hits.at(-1);
  if (run === undefined || hits.some(i => Math.abs(items[i].transform[4] - items[run].transform[4]) > 1)) return;
  const offset = items[run].str.indexOf(age);
  return { start: { run, offset }, end: { run, offset: offset + age.length } };
}

const literal = (text: string) => text.normalize("NFKC").toLowerCase().replace(/[\s\u00ad]/gu, "");
const headingLabel = (text: string) => literal(text.normalize("NFKC").trim()
  .replace(/^(?:第\s*[零一二三四五六七八九十百\d]+\s*[節章部]\s*[-—–：:]?|\d+(?:\.\d+)+[.)、]?(?=\s|\p{Letter})|\(?[a-z0-9]+[.)、]|[•●■])/iu, "")
  .replace(/[:：]$/u, ""));

/** Reconstruct a visual line within a cell, not a consecutive range in PDF text order. */
function visualCells(runs: PositionedRun[], reviewed: boolean): PositionedRun[][] {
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
    // A full-width opening quote can overlap the slash before it. In
    // reviewed labels, sort by the centre of the first glyph, not the
    // left edge of its box. Still require an exact match of the whole cell.
    const startX = (r: PositionedRun) => reviewed
      ? r.x + Math.min(r.height, r.width / Array.from(r.text).length) / 2
      : r.x;
    for (const run of line.sort((a, b) => startX(a) - startX(b))) {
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

  const cells = visualCells(runs, !!expected);
  const matches = cells.filter(cell => {
    const text = cell.map(part => part.text).join(" ");
    if (expected) return literal(text) === expected;
    const normalized = headingLabel(text);
    return normalized.length >= 3 && labels.has(normalized);
  });
  // Some benefit tables encode the gap between a row number and its
  // heading as a standalone ETX glyph. Only recover a signed, whole
  // heading at the exact start of the verified passage; never match
  // arbitrary suffixes, neighbouring cells or an unreviewed label.
  if (expected && !matches.length && !reviewedText?.includes("\n")) {
    for (const cell of cells) {
      const i = cell.findIndex(part => part.run === quote.start.run);
      if (i < 1 || quote.start.offset !== 0) continue;
      const prefix = literal(cell.slice(0, i).map(part => part.text).join(""));
      const gap = prefix.indexOf("\u0003");
      if (gap < 0 || !/^(?:\d{1,3}\.)?$/u.test(prefix.slice(0, gap)) ||
          prefix.slice(gap) !== "\u0003".repeat(prefix.length - gap)) continue;
      const title = cell.slice(i);
      if (literal(title.map(part => part.text).join("")) !== expected ||
          !title.every(part => part.run >= quote.start.run && (part.run < quote.end.run ||
            (part.run === quote.end.run && part.text.trimEnd().length <= quote.end.offset)))) continue;
      matches.push(title);
    }
  }
  // A reviewer may explicitly mark the line breaks of a wrapped label.
  // Only join the next left-aligned line, never the neighbouring amount,
  // an intervening label, or just the first line of an unmatched heading.
  if (!matches.length && reviewedText?.includes("\n")) {
    const lines = reviewedText.split("\n").map(literal);
    if (lines.length > 4 || lines.includes("")) return undefined;
    const lineText = (line: PositionedRun[]) => literal(line.map(run => run.text).join(""));
    for (const row of cells) {
      let first = row;
      if (lineText(row) !== lines[0]) {
        // A long wrapped label can nearly touch its price (e.g. S00035
        // on p.24). Split only at a visibly separate currency column
        // independently aligned with cells immediately above AND below.
        const boundary = row.findIndex((part, i) => {
          if (!i || lineText(row.slice(0, i)) !== lines[0] ||
              !/^(?:每次|每天|每保單年度)?(?:hk)?\$\d/iu.test(lineText(row.slice(i)))) return false;
          const prev = row[i - 1];
          const em = Math.min(prev.height, part.height);
          if (part.x - prev.x - prev.width < 1.25 * em) return false;
          return [-1, 1].every(direction => cells.some(([other]) => {
            const distance = (other.baseline - part.baseline) * direction;
            return Math.abs(other.x - part.x) <= 0.15 * em && distance >= em * 0.6 && distance <= em * 1.9;
          }));
        });
        if (boundary < 1) continue;
        first = row.slice(0, boundary);
      }
      const heading = [...first];
      // S00043 sets the "(k)" marker smaller and slightly above the text.
      // Measure line spacing from the body, keeping the left and next-line
      // checks. This only applies to explicitly reviewed, wrapped headings.
      const { x, height: markerHeight } = first[0];
      const height = /^\([a-z]\)$/iu.test(literal(first[0].text)) && first.length > 1
        ? Math.min(markerHeight * 1.25, Math.max(markerHeight, first[1].height))
        : markerHeight;
      let previous = first[0];
      for (const labelLine of lines.slice(1)) {
        const next = cells.find(([start]) => start.baseline > previous.baseline + height * 0.5 &&
          start.baseline <= previous.baseline + height * 1.9 &&
          start.x >= x - 0.5 * height && start.x <= x + 2.6 * height);
        if (!next || lineText(next) !== labelLine) break;
        heading.push(...next);
        previous = next[0];
      }
      if (lineText(heading) === expected) matches.push(heading);
    }
  }
  // AXA repeats the exact same travel alert heading for cancellation and
  // curtailment. A signed label may be disambiguated only if every glyph
  // lies inside the single verified quotation. Never pick by proximity.
  const candidates = expected && matches.length > 1
    ? matches.filter(parts => parts.every(({ run, text }) =>
        (run > quote.start.run || (run === quote.start.run && text.length - text.trimStart().length >= quote.start.offset)) &&
        (run < quote.end.run || (run === quote.end.run && text.trimEnd().length <= quote.end.offset))))
    : matches;
  if (candidates.length !== 1) return undefined;
  const cell = candidates[0];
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
