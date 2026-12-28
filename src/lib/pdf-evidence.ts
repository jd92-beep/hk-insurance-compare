import { couponCells } from "./pdf-coupon.ts";
import { PDF_DOCUMENT_HASHES } from "./generated/pdf-manifest.ts";
import { mirroredPdfHash } from "./pdf-integrity.ts";
import type { Product } from "@/types/insurance";
// Node audits use the complete index. The browser receives each reviewed set
// in the same verified payload as the product it describes (see package imports).
import reviewedExcerpts from "#recorded-reviews" with { type: "json" };

export interface PdfPageRegion {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Index a repeated amount *inside the signed excerpt*, after a unique row
 * label. The viewer also verifies that both cells share a physical baseline. */
type ReviewedAmount = { amount: string; occurrence: number; total: number };
export type ReviewedBenefitRow = { row: string; columns: [string, string]; values: [string, string] };
/** A three-tier schedule with entire single-run values, sometimes painted
 * column-first and separated from the labels. Never match by price alone. */
export type ReviewedTierRow = { row: string; columns: ["基本", "優悠", "超卓"]; values: [string, string, string] };
/** A multiline benefit that repeats in a schedule. Its literal PDF paint-order
 * prefix locates the block, but only the block and its physical row label
 * are painted. The prefix itself can belong to an unrelated row. */
type ReviewedBlock = { after: string; text: string };
/** A benefit amount painted before the descriptions. Must start the exact
 * signed excerpt and occupy a whole run beside the selected description. */
type LeadingAmount = { leadingAmount: string };
type TextSegment = string | ReviewedAmount | ReviewedBlock | LeadingAmount;
export type PdfQuoteSegments = readonly TextSegment[] | readonly ReviewedBenefitRow[] | readonly ReviewedTierRow[];

export interface ReviewedExcerpt {
  source: string;
  scope: string;
  checked_at: string;
  highlight_segments?: PdfQuoteSegments;
  /** Bound the full row but mark only the reviewed age/amount cells. */
  premium_cells?: PdfTableSelection;
  scan_regions?: readonly PdfPageRegion[];
  /** Index in a visually verified, space-separated row: next-birthday age followed by monthly prices. */
  scan_rate_cell?: number;
  coverage_heading?: string;
  /** Exact PDF review key or a manually paired "html:" benefit fingerprint. */
  related_coverage?: string;
  /** Visually confirmed age at the left of a quoted premium row. */
  premium_age?: string;
  /** Use only when the published row is explicitly age next birthday. */
  premium_age_basis?: string;
}
// Imported JSON widens tuples to string[]. The excerpt checker and viewer
// both validate the exact tuple lengths before any physical highlight.
export type ProductReviews = Readonly<Record<string, ReviewedExcerpt>>;
const reviews = reviewedExcerpts as unknown as Readonly<Record<string, ProductReviews>>;
const deliveredReviews = new WeakMap<Product, ProductReviews>();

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
/** For a reviewed numeric table, count whole cells inside a uniquely matched row.
 * Never search the page for a short price or age in isolation. */
export type PdfTableSelection = {
  firstCell: number;
  /** Total number of marked cells, across both pairs when secondPair is set. */
  cellCount: number;
  secondPair?: number;
  /** Mark the face amount in column zero and one annual premium under an age band. */
  rateColumn?: number;
  /** Four payment terms, followed by their four amounts in PDF paint order. */
  termIllustration?: boolean;
  /** Annual and monthly headers, a split plan number, then the two prices. */
  billingPair?: true;
  visualRow?: boolean;
};
function tableParts(quote: string, selection: PdfTableSelection) {
  if (selection.billingPair) {
    if (selection.termIllustration || selection.visualRow || selection.rateColumn !== undefined ||
        selection.secondPair !== undefined || selection.cellCount !== 2 ||
        ![0, 1].includes(selection.firstCell)) return [];
    const parts = quote.trim().split(/\s+/u);
    return parts.length === 6 && parts.slice(0, 4).join(" ") === "年繳 月繳 計劃 1" &&
      parts.slice(4).every(value => /^[1-9]\d{0,2}(?:,\d{3})*$/.test(value)) ? parts : [];
  }
  if (!selection.termIllustration) return quote.trim().split(/\s+/u);
  const parts = quote.trim().match(/\d+ years|\S+/gu) ?? [];
  return parts.length === 8 && parts.slice(0, 4).every(s => /^\d{1,2} years$/.test(s)) &&
    new Set(parts.slice(0, 4)).size === 4 && parts.slice(4).every(s => /^\d{2,3},\d{3}$/.test(s))
    ? parts : [];
}
function selectedCell({ firstCell, cellCount, secondPair, termIllustration, billingPair, rateColumn }: PdfTableSelection, index: number) {
  if (rateColumn !== undefined) return index === 0 || index === rateColumn;
  if (termIllustration || billingPair) return index === firstCell || index === firstCell + 4;
  return secondPair == null ? index >= firstCell && index < firstCell + cellCount :
    index === firstCell || index === firstCell + 1 || index === secondPair || index === secondPair + 1;
}
type QuoteFailure = { status: "ambiguous" | "not-found" | "no-text" | "no-quote" };
export type QuoteResult = { status: "matched" } & QuoteSpan | QuoteFailure;
const normalize = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[\s\u00ad]/gu, "");

export function reviewedFragments(quote: string, review?: ReviewedExcerpt): readonly string[] {
  const cells = review?.premium_cells;
  if (cells) return tableParts(quote, cells).filter((_, i) => selectedCell(cells, i));
  const parts = review?.highlight_segments;
  if (!parts?.length) return [quote];
  if (parts.some(part => typeof part === "object" && part !== null && "row" in part)) {
    if (parts.every(isTierRow))
      return (parts as readonly ReviewedTierRow[]).flatMap(part => [part.row, ...part.values]);
    if (!parts.every(isBenefitRow)) return [];
    return (parts as readonly ReviewedBenefitRow[]).flatMap(part => [part.row, part.columns[0], part.values[0], part.columns[1], part.values[1]]);
  }
  return (parts as readonly TextSegment[]).map(part => typeof part === 'string' ? part :
    'text' in part ? part.text : 'leadingAmount' in part ? part.leadingAmount : part.amount);
}

export function findQuote(runs: string[], quote: string): QuoteResult {
  const result = findQuoteHighlights(runs, quote);
  return result.status === "matched" ? { status: "matched", ...result.spans[0] } : result;
}

type TextCell = { str: string; transform: readonly number[]; width: number; height: number; fontName?: string; dir?: string };

/** A two-page spread may paint the same text once per clipping mask.
 * Accept only identical glyph runs at the same physical position, never a
 * second table row or the same clause printed in another column. */
function samePaint(a: TextCell, b: TextCell): boolean {
  return a.str === b.str && !!a.fontName && a.fontName === b.fontName && a.dir === b.dir &&
    a.width > 0 && a.height > 0 && a.width === b.width && a.height === b.height &&
    a.transform.length === 6 && b.transform.length === 6 &&
    a.transform.every((v, i) => i < 4 ? v === b.transform[i] : Math.abs(v - b.transform[i]) < 0.001);
}

function isBenefitRow(value: unknown): value is ReviewedBenefitRow {
  if (!value || typeof value !== "object" || Object.keys(value).sort().join(",") !== "columns,row,values") return false;
  const part = value as ReviewedBenefitRow;
  return typeof part.row === "string" && !!part.row.trim() && Array.isArray(part.columns) && part.columns.length === 2 &&
    Array.isArray(part.values) && part.values.length === 2 && [...part.columns, ...part.values].every(v => typeof v === "string" && !!v.trim());
}

export function isTierRow(value: unknown): value is ReviewedTierRow {
  if (!value || typeof value !== "object" || Object.keys(value).sort().join(",") !== "columns,row,values") return false;
  const part = value as ReviewedTierRow;
  return typeof part.row === "string" && /^\p{Script=Han}+$/u.test(part.row) &&
    Array.isArray(part.columns) && part.columns.length === 3 &&
    ["基本", "優悠", "超卓"].every((label, i) => part.columns[i] === label) &&
    Array.isArray(part.values) && part.values.length === 3 &&
    [0, 1, 2].every(i => typeof part.values[i] === "string" &&
      /^(?:不適用|不設限額|\$[1-9]\d{0,2}(?:,\d{3})*)$/.test(part.values[i])) &&
    part.values.some(value => value !== "不適用");
}

/** Physical benefit rows. Unlike text-only segments, these may
 * only be verified against positioned PDF.js runs on the signed page. */
function physicalBenefitRows(runs: string[], quote: string, parts: readonly ReviewedBenefitRow[] | readonly ReviewedTierRow[],
  layout: readonly TextCell[] | undefined, quoteStart: QuotePosition, quoteEnd: QuotePosition):
  { status: "matched"; spans: QuoteSpan[] } | QuoteFailure {
  if (!layout?.length || layout.length !== runs.length || !parts.length) return { status: "not-found" };
  const literal = (v: string) => v.replace(/[\s\u00ad]/gu, "");
  type Cell = { run: number; text: string; x: number; y: number; width: number; height: number };
  const cells: Cell[] = [];
  for (let run = 0; run < runs.length; run++) {
    const item = layout[run], text = literal(runs[run]);
    if (!text) continue;
    if (!item || item.str !== runs[run] || item.transform.length !== 6 ||
        !item.transform.every(Number.isFinite) || !Number.isFinite(item.width) || !Number.isFinite(item.height) ||
        item.width <= 0 || item.height <= 0 || item.transform[0] <= 0 || item.transform[3] <= 0 ||
        item.transform[1] !== 0 || item.transform[2] !== 0 || (item.dir && item.dir !== "ltr")) return { status: "not-found" };
    cells.push({ run, text, x: item.transform[4], y: item.transform[5], width: item.width, height: item.height });
  }
  const onLine = (a: Cell, b: Cell) => Math.abs(a.y - b.y) <= Math.min(a.height, b.height) * 0.3;
  const adjacent = (a: Cell, b: Cell) => b.x >= a.x + a.width - 0.5 && b.x - (a.x + a.width) <= Math.min(a.height, b.height) * 0.4;
  const insideQuote = (c: Cell) => (c.run > quoteStart.run || (c.run === quoteStart.run && quoteStart.offset === 0)) &&
    (c.run < quoteEnd.run || (c.run === quoteEnd.run && quoteEnd.offset === runs[c.run].length));
  if (parts.every(isTierRow)) {
    // AIG TravelWise: the text stream may group amounts by column, with
    // labels and N/A cells well outside the unique monetary excerpt.
    // Bind each active amount to that excerpt AND the exact printed row.
    const tiers = parts as readonly ReviewedTierRow[];
    const headers = tiers[0].columns.map(name => cells.filter(c => c.text === name));
    if (headers.some(h => h.length !== 1)) return { status: headers.some(h => h.length > 1) ? "ambiguous" : "not-found" };
    const heads = headers.map(([cell]) => cell);
    const mid = (c: Cell) => c.x + c.width / 2;
    const pitch = (mid(heads[2]) - mid(heads[0])) / 2;
    if (pitch < 4 * heads[0].height || Math.abs(mid(heads[1]) - mid(heads[0]) - pitch) > heads[1].height / 4 ||
        heads.some(h => Math.abs(h.y - heads[0].y) > 1)) return { status: "not-found" };
    const spans: QuoteSpan[] = [];
    let above = Math.min(...heads.map(h => h.y));
    for (const part of tiers) {
      const labels = cells.filter(c => c.text === part.row && c.x + c.width < mid(heads[0]) - pitch / 2);
      if (labels.length !== 1) return { status: labels.length ? "ambiguous" : "not-found" };
      const [label] = labels;
      if (label.y >= above) return { status: "not-found" };
      const row = cells.filter(c => onLine(label, c)).sort((a, b) => a.x - b.x);
      if (/^(?:\d+|[a-z])\.$/.test(row[0]?.text)) row.shift();
      if (row.length !== 4 || row[0] !== label) return { status: "not-found" };
      for (const [i, cell] of row.slice(1).entries()) {
        const offset = Math.abs(mid(cell) - mid(heads[i]));
        if (offset > Math.min(cell.height, heads[i].height) || offset + cell.width / 2 >= pitch / 2 ||
            cell.text !== part.values[i] || (cell.text !== "不適用" && !insideQuote(cell)))
          return { status: "not-found" };
      }
      above = label.y;
      for (const { run } of row) spans.push({ start: { run, offset: 0 }, end: { run, offset: runs[run].length } });
    }
    return { status: "matched", spans };
  }
  const quoteText = literal(quote);
  const headerPaths = (heading: string): Cell[][] => {
    const wanted = literal(heading), out: Cell[][] = [];
    if (!wanted || !/\p{L}/u.test(wanted)) return out;
    const walk = (path: Cell[], soFar: string) => {
      if (soFar === wanted) { out.push(path); return; }
      if (path.length >= 8) return;
      for (const c of cells) {
        if (!wanted.startsWith(soFar + c.text) || path.includes(c)) continue;
        const last = path.at(-1);
        if (last && !(onLine(last,c) ? adjacent(last,c) :
          c.y < last.y && last.y-c.y <= Math.max(c.height,last.height)*2 &&
          Math.abs((c.x+c.width/2)-(last.x+last.width/2)) <= Math.max(c.width,last.width)/2)) continue;
        walk([...path,c],soFar+c.text);
      }
    };
    walk([],""); return out;
  };
  const allSpans: QuoteSpan[] = [], seenRows = new Set<string>();
  for (const part of parts) {
    if (!isBenefitRow(part) || !literal(part.row) || [...part.columns,...part.values].some(v=>!literal(v)) ||
        literal(part.columns[0]) === literal(part.columns[1])) return { status: "no-quote" };
    const label = literal(part.row), at = quoteText.indexOf(label);
    if (at < 0 || quoteText.indexOf(label,at+1) !== -1 || seenRows.has(label)) return { status: "ambiguous" };
    seenRows.add(label);
    const header1 = headerPaths(part.columns[0]), header2 = headerPaths(part.columns[1]);
    if (header1.length !== 1 || header2.length !== 1) return { status: header1.length > 1 || header2.length > 1 ? "ambiguous" : "not-found" };
    const center = (path: Cell[]) => (Math.min(...path.map(c=>c.x)) + Math.max(...path.map(c=>c.x+c.width)))/2;
    const x1=center(header1[0]), x2=center(header2[0]);
    if (!(x2 > x1) || Math.abs(Math.max(...header1[0].map(c=>c.y))-Math.max(...header2[0].map(c=>c.y))) > 2) return {status:"not-found"};
    const left=x1-(x2-x1)/2, mid=(x1+x2)/2, right=x2+(x2-x1)/2;
    const top=Math.max(...header1[0].map(c=>c.y),...header2[0].map(c=>c.y));
    const bottom=Math.min(...header1[0].map(c=>c.y),...header2[0].map(c=>c.y));
    const printedHeader = (lo: number, hi: number) => cells
      .filter(c=>c.x>=lo && c.x+c.width<=hi && c.y>=bottom-1 && c.y<=top+1)
      .sort((a,b)=>Math.abs(a.y-b.y)>1 ? b.y-a.y : a.x-b.x).map(c=>c.text).join("");
    if (printedHeader(left,mid)!==literal(part.columns[0]) ||
        printedHeader(mid,right)!==literal(part.columns[1])) return {status:"not-found"};
    const hits: QuoteSpan[][] = [], visited = new Set<string>();
    for (const anchor of cells.filter(c => c.x+c.width < left && c.text !== "•")) {
      const line = cells.filter(c=>onLine(anchor,c)).sort((a,b)=>a.x-b.x);
      const key=line.map(c=>c.run).join(","); if (visited.has(key)) continue; visited.add(key);
      const labelCells=line.filter(c=>c.x+c.width < left);
      if (labelCells[0]?.text === "•") labelCells.shift();
      if (!labelCells.length || labelCells.map(c=>c.text).join("") !== label ||
          labelCells.some((c,i)=>i>0 && !adjacent(labelCells[i-1],c))) continue;
      if (anchor.y >= Math.min(...header1[0].map(c=>c.y),...header2[0].map(c=>c.y))) continue;
      const a=line.filter(c=>c.x>=left && c.x+c.width<=mid), b=line.filter(c=>c.x>=mid && c.x+c.width<=right);
      const extras=line.filter(c=>!labelCells.includes(c) && c.text!=="•" && !a.includes(c) && !b.includes(c));
      const bullets=line.filter(c=>c.text==="•");
      if (extras.length || bullets.length>1 || (bullets.length && (bullets[0].x>=labelCells[0].x || bullets[0].x+bullets[0].width>=left)) ||
          !a.length || !b.length || a.map(c=>c.text).join("")!==literal(part.values[0]) ||
          b.map(c=>c.text).join("")!==literal(part.values[1]) ||
          [...a,...b,labelCells[0],labelCells.at(-1)!].some(c=>!insideQuote(c)) ||
          [a,b].some(group=>group.some((c,i)=>i>0&&!adjacent(group[i-1],c)))) continue;
      const span = (group: Cell[]): QuoteSpan => ({start:{run:group[0].run,offset:0},end:{run:group.at(-1)!.run,offset:runs[group.at(-1)!.run].length}});
      // A visual cell must not bridge unrelated runs in PDF paint order.
      if ([labelCells,a,b].some(group=>group.some((c,i)=>i>0&&c.run!==group[i-1].run+1))) continue;
      hits.push([span(labelCells),span(a),span(b)]);
    }
    if (hits.length !== 1) return {status:hits.length ? "ambiguous" : "not-found"};
    allSpans.push(...hits[0]);
  }
  return {status:"matched",spans:allSpans};
}

/** Certain sheets paint the ages first, then the prices in a different order.
 * Check the full reviewed row, including the unselected payment intervals, at
 * a single baseline. Never accept a matching price found elsewhere on the page. */
function visualTableRow(runs: string[], quote: string, selection: PdfTableSelection, layout?: readonly TextCell[]):
  { status: "matched"; spans: QuoteSpan[] } | QuoteFailure {
  const { firstCell, cellCount } = selection;
  const expected = quote.trim().split(/\s+/u).map(normalize);
  if (!layout?.length || runs.length !== layout.length || !Number.isInteger(firstCell) ||
    !Number.isInteger(cellCount) || firstCell < 0 || cellCount < 1 || firstCell + cellCount > expected.length ||
    !/^\d{1,3}(?:\*|\(15daysafterbirth出生後15日\))?$/.test(expected[0]) ||
    !expected.slice(1).every(s => /^[\d,]+(?:\.\d{1,2})?$/.test(s))) return { status: "not-found" };
  const cells = layout.flatMap(({ str, transform, height, width }, run) => {
    const text = normalize(str);
    return text && height > 0 && width > 0 && transform[1] === 0 && transform[2] === 0
      ? [{ run, text, height, x: transform[4], y: transform[5] }] : [];
  });
  const hits: QuoteSpan[][] = [];
  for (const anchor of cells.filter(c => expected[0].startsWith(c.text))) {
    const row = cells.filter(c => Math.abs(c.y - anchor.y) <= anchor.height * 0.2)
      .sort((a, b) => a.x - b.x);
    if (row[0] !== anchor || row.some(c => normalize(runs[c.run]) !== c.text)) continue;
    const labelRuns = row.length - expected.length + 1;
    if (labelRuns < 1 || row.slice(0, labelRuns).map(c => c.text).join("") !== expected[0] ||
        row.slice(labelRuns).some((c, i) => c.text !== expected[i + 1])) continue;
    hits.push(row.flatMap(({ run }, i) => {
      const col = Math.max(0, i - labelRuns + 1);
      return col >= firstCell && col < firstCell + cellCount
        ? [{ start: { run, offset: 0 }, end: { run, offset: runs[run].length } }] : [];
    }));
  }
  return hits.length === 1 ? { status: "matched", spans: hits[0] }
    : { status: hits.length ? "ambiguous" : "not-found" };
}

/** Literal matching only. Preserve an offset map through NFKC, ligatures and line breaks. */
export function findQuoteHighlights(runs: string[], quote: string, segments?: PdfQuoteSegments | PdfTableSelection, layout?: readonly TextCell[]):
  { status: "matched"; spans: QuoteSpan[] } | QuoteFailure {
  const target = normalize(quote);
  if (target.length < 8) return { status: "no-quote" };
  if (segments && "firstCell" in segments && segments.visualRow)
    return segments.secondPair === undefined && segments.rateColumn === undefined && !segments.termIllustration && !segments.billingPair ? visualTableRow(runs, quote, segments, layout) : { status: "not-found" };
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
  const physicalRows = Array.isArray(segments) && segments.some(part => typeof part === "object" && part !== null && "row" in part);
  for (let other = text.indexOf(target, start + 1); other >= 0; other = text.indexOf(target, other + 1)) {
    if (physicalRows || !layout || layout.length !== runs.length || other < start + target.length ||
        (segments && "firstCell" in segments)) return { status: "ambiguous" };
    for (let j = 0; j < target.length; j++) {
      const a = offsets[start + j], b = offsets[other + j];
      if (a.offset !== b.offset || a.end !== b.end ||
          runs[a.run] !== layout[a.run].str || runs[b.run] !== layout[b.run].str ||
          !samePaint(layout[a.run], layout[b.run])) return { status: "ambiguous" };
    }
  }
  if (physicalRows && Array.isArray(segments)) {
    if (!segments.every(part => typeof part === "object" && part !== null && "row" in part)) return { status: "no-quote" };
    const first = offsets[start], last = offsets[start + target.length - 1];
    return physicalBenefitRows(runs, quote, segments as readonly ReviewedBenefitRow[] | readonly ReviewedTierRow[], layout,
      {run:first.run,offset:first.offset},{run:last.run,offset:last.end});
  }
  const spans: QuoteSpan[] = [];
  if (Array.isArray(segments) && segments[0] === "保證可支取現金（保額之百分比）" && target.startsWith("保費供款年期第")) {
    const cells = couponCells(quote, segments);
    if (!cells || !layout || layout.length !== runs.length || text.lastIndexOf(target) !== start)
      return { status: "not-found" };
    const centers: { x: number; y: number }[] = [];
    for (const { offset, value } of cells) {
      const first = offsets[start + offset], last = offsets[start + offset + value.length - 1];
      const line = layout.slice(first.run, last.run + 1);
      const left = line[0], right = line[line.length - 1];
      if (normalize(line.map(s => s.str).join("")) !== value ||
          !line.every((s, i) => s.str === runs[first.run + i] && s.width > 0 && s.height > 0 &&
            s.transform[1] === 0 && s.transform[2] === 0 && s.transform[0] > 0 && s.transform[3] > 0 &&
            Math.abs(s.transform[5] - left.transform[5]) < 2 &&
            (i === 0 || Math.abs(s.transform[4] - line[i - 1].transform[4] - line[i - 1].width) < 3)))
        return { status: "not-found" };
      centers.push({ x: (left.transform[4] + right.transform[4] + right.width) / 2, y: left.transform[5] });
      spans.push({ start: { run: first.run, offset: first.offset }, end: { run: last.run, offset: last.end } });
    }
    // The selected rate must be beside the payment term AND below the matching anniversary.
    for (let i = 3; i < centers.length; i += 2) {
      const value = centers[i], heading = centers[i - 1];
      if (!(Math.abs(value.y - centers[1].y) < 2 && Math.abs(value.x - heading.x) < 3 &&
            heading.y > value.y && heading.y - value.y < 80 && value.x > centers[i - 2].x + 50))
        return { status: "not-found" };
    }
    return { status: "matched", spans };
  }
  if (segments && "firstCell" in segments) {
    const { firstCell, cellCount, secondPair } = segments;
    const cells = tableParts(quote, segments).map(normalize);
    // The helper tariff repeats 450 on two lines. Anchor the complete
    // printed label (the rider wraps after both prices in paint order).
    // Helpersafe prints $300 twice, as a two-year Classic rider and a
    // one-year Deluxe rider. The EC-only row has no two-year option.
    const helperSafeTariff = cells.length === 3 && cellCount === 1 && secondPair === undefined &&
      (firstCell === 1 || firstCell === 2) &&
      ((/^(?:「傭易保」家傭保障計劃|附加保障\((?:標準|特級)計劃\))$/.test(cells[0]) &&
        cells.slice(1).every(value => /^\d{1,3}(?:,\d{3})*$/.test(value))) ||
       (cells[0] === "僱員補償保險計劃" && firstCell === 1 && /^\d{1,3}(?:,\d{3})*$/.test(cells[1]) && cells[2] === "不適用"));
    const helperTariff = cellCount === 1 && (firstCell === 1 || firstCell === 2) &&
      ((cells.length === 3 && /^(allsections|section1&5only)$/.test(cells[0])) ||
       (cells.length === 4 && cells[0] === "optionalcover—cancerand" && cells[3] === "heartdiseaseextension*")) &&
      cells.slice(1, 3).every(value => /^\d{1,3}(?:,\d{3})*$/.test(value));
    // Get “Z” Go+: a day band or age label may wrap over multiple runs.
    // It anchors a full tariff row but is never a selectable premium.
    const tripTariff = firstCell > 0 && cellCount === 1 &&
      cells.slice(1).every(value => /^\d{1,3}(?:,\d{3})*$/.test(value)) &&
      ((cells.length === 7 && /^(?:16-20|21-25|26-30|以後每日)$/.test(cells[0])) ||
       (cells.length === 4 && /^(?:1-5|6-10|11-15|16-20|21-25|26-30|以後每五日)$/.test(cells[0])) ||
       (cells.length === 3 && /^(?:成人6\/兒童7|額外隨行兒童8\/自選保障19)$/.test(cells[0])));
    if (!Number.isInteger(firstCell) || !Number.isInteger(cellCount) ||
        firstCell < 0 || cellCount < 1 || firstCell + cellCount > cells.length ||
        (segments.rateColumn !== undefined && (firstCell !== 0 || cellCount !== 2 ||
          segments.termIllustration || secondPair !== undefined || !Number.isInteger(segments.rateColumn) ||
          segments.rateColumn < 1 || segments.rateColumn >= cells.length || cells.length !== 4 ||
          !/^\d{1,3}(?:,\d{3})+$/.test(cells[0]) || !cells.slice(1).every(p => /^\d{1,3}(?:,\d{3})*\.\d{2}$/.test(p)))) ||
        (secondPair !== undefined && (!Number.isInteger(secondPair) || cellCount !== 4 ||
          firstCell % 2 !== 0 || cells.length % 4 !== 0 || secondPair !== firstCell + cells.length / 2 ||
          secondPair + 2 > cells.length || cells[firstCell] !== cells[secondPair])) ||
        (segments.termIllustration || segments.billingPair ? firstCell > 3 || cellCount !== 2 || secondPair !== undefined :
          !cells.every((value, index) => /^[\d,.+*]+$/.test(value) ||
            // Some tariffs publish an unavailable column in each tier. It
            // can anchor a row, but must never itself be a selected rate.
            (value === "n/a" && !selectedCell(segments, index)) ||
            // The child tariff may repeat the first occupation class exactly.
            // Keep its label as an unselected, complete leading PDF run.
            helperTariff || helperSafeTariff || (tripTariff && index === 0) ||
            (index === 0 && firstCell > 0 && cellCount === 1 && cells.length === 4 &&
              /^(?:class[123]|child)$/.test(value))))) return { status: "not-found" };
    // Keep complete cell boundaries. In the paired issuer sheets some amounts
    // are painted in pieces ("385.5", "0"). Never match part of a PDF run.
    let cursor = start;
    for (const [index, cell] of cells.entries()) {
      const first = offsets[cursor], last = offsets[cursor + cell.length - 1];
      const splitCell = (secondPair !== undefined && index % 2 === 1) || (tripTariff && index === 0);
      if (!first || !last || (!splitCell && first.run !== last.run) ||
          normalize(runs.slice(first.run, last.run + 1).join("")) !== cell)
        return { status: "not-found" };
      if (selectedCell(segments, index)) {
        spans.push({ start: { run: first.run, offset: first.offset }, end: { run: last.run, offset: last.end } });
      }
      cursor += cell.length;
    }
    return { status: "matched", spans };
  }
  const parts = (segments?.length ? segments : [target]) as readonly TextSegment[];
  const selectedAmounts = new Set<number>();
  for (const [i, part] of parts.entries()) {
    if (typeof part !== "string") {
      const label = parts[i - 1];
      if (part && typeof part === "object" && "leadingAmount" in part) {
        const value = part.leadingAmount;
        if (!layout || layout.length !== runs.length || i !== parts.length - 1 ||
            Object.keys(part).length !== 1 || typeof value !== "string" ||
            !/^[1-9]\d{0,2}(?:,\d{3})+$/.test(value) || !target.startsWith(value) ||
            typeof label !== "string" || normalize(label).length < 20 || !/\p{L}/u.test(label))
          return { status: "no-quote" };
        const first = offsets[start], last = offsets[start + value.length - 1];
        const desc = spans[i - 1].start, a = layout[desc.run], b = layout[first.run];
        if (!a || !b || first.run !== last.run || desc.run <= first.run ||
            normalize(runs[first.run]) !== value || runs[first.run] !== b.str || runs[desc.run] !== a.str ||
            ![a, b].every(item => item.height > 0 && item.width > 0 && item.transform[1] === 0 &&
              item.transform[2] === 0 && item.transform[0] > 0 && item.transform[3] > 0) ||
            !(b.transform[4] > a.transform[4] + a.width) ||
            !(Math.abs(a.transform[5] - b.transform[5]) <= Math.min(a.height, b.height) * 0.4))
          return { status: "not-found" };
        spans.push({ start: { run: first.run, offset: first.offset }, end: { run: last.run, offset: last.end } });
        continue;
      }
      if (part && typeof part === "object" && "after" in part) {
        if (typeof label !== "string" || normalize(label).length < 8 || !/\p{L}/u.test(label) ||
            typeof part.after !== "string" || typeof part.text !== "string" ||
            Object.keys(part).length !== 2) return { status: "no-quote" };
        const prefix = normalize(part.after), block = normalize(part.text);
        if (prefix.length < 12 || block.length < 20 || !/\d/.test(block)) return { status: "no-quote" };
        const anchor = prefix + block;
        const pos = target.indexOf(anchor);
        if (pos < 0) return { status: "not-found" };
        if (pos < target.indexOf(normalize(label)) + normalize(label).length ||
            target.indexOf(anchor, pos + 1) !== -1) return { status: "ambiguous" };
        const first = offsets[start + pos + prefix.length], last = offsets[start + pos + anchor.length - 1];
        if (layout) {
          const a = layout[spans[i - 1].start.run], b = layout[first.run];
          if (layout.length !== runs.length || !a || !b || !(a.height > 0 && b.height > 0) ||
              !(b.transform[4] > a.transform[4]) ||
              !(Math.abs(a.transform[5] - b.transform[5]) <= Math.min(a.height, b.height) * 0.4))
            return { status: "not-found" };
        }
        spans.push({ start: { run: first.run, offset: first.offset }, end: { run: last.run, offset: last.end } });
        continue;
      }
      if (!part || typeof label !== "string" || normalize(label).length < 8 || !/\p{L}/u.test(label) ||
          typeof part.amount !== "string" || !/^[1-9]\d{0,2}(?:,\d{3})+$/u.test(part.amount) ||
          !Number.isSafeInteger(part.total) || part.total < 2 || !Number.isSafeInteger(part.occurrence) ||
          part.occurrence < 1 || part.occurrence > part.total) return { status: "no-quote" };
      const positions: number[] = [];
      for (let j = target.indexOf(part.amount); j !== -1; j = target.indexOf(part.amount, j + 1)) positions.push(j);
      if (positions.length !== part.total) return { status: "ambiguous" };
      const j = positions[part.occurrence - 1];
      if (j < target.indexOf(normalize(label)) + normalize(label).length || selectedAmounts.has(j))
        return { status: "ambiguous" };
      selectedAmounts.add(j);
      const first = offsets[start + j], last = offsets[start + j + part.amount.length - 1];
      // The static excerpt checker has no layout. PDF.js verification and the
      // viewer require a whole amount run on the label's line, to its right.
      if (layout) {
        const a = layout[spans[i - 1].end.run], b = layout[first.run];
        if (layout.length !== runs.length || !a || !b || first.run !== last.run ||
            normalize(runs[first.run]) !== part.amount || normalize(b.str) !== part.amount ||
            !(b.transform[4] > a.transform[4]) ||
            !(Math.abs(a.transform[5] - b.transform[5]) <= Math.min(a.height, b.height) * 0.4))
          return { status: "not-found" };
      }
      spans.push({ start: { run: first.run, offset: first.offset }, end: { run: last.run, offset: last.end } });
      continue;
    }
    const segment = normalize(part);
    // Some schedules break the co-insurance row across a page boundary.
    // Keep the next heading in the unique anchor, not in the painted row.
    const coinsuranceRow = /^共同保險\d{2}%$/u.test(segment) &&
      target.startsWith(segment + "iii.額外保障");
    // A benefit table may paint the entire description column first. Only
    // accept a short percentage WITH its long reviewed label, bracketed by
    // whole neighbouring percentages in that same, uniquely located table.
    const index = target.indexOf(segment);
    const cell = /^(?:100|[1-9]\d?)(?:\.\d)?%$/.test(segment) &&
      target.length >= 80 && segments?.some(label => {
        if (typeof label !== 'string') return false;
        const heading = normalize(label);
        return heading.length >= 16 && /\p{L}/u.test(heading) && target.slice(0, index).includes(heading);
      }) && /\d%$/.test(target.slice(0, index)) &&
      /^\d+(?:\.\d+)?%/.test(target.slice(index + segment.length));
    if (segment.length < 8 && !coinsuranceRow && !cell) return { status: "no-quote" };
    // A reviewed amount can legitimately recur elsewhere on the page; only locate it inside the matched clause.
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
// Only the read-only catalogue snapshot opts in. Mutable inputs (editing,
// revalidation and imports) and alternate PDF manifests always recompute.
const snapshotEntries = new WeakMap<Product, EvidenceEntry[] | null>();
export function registerEvidenceSnapshot(product: Product): void {
  for (const rows of [product.coverage, product.citations, product.plan_tiers, product.source_urls]) {
    if (!rows) continue;
    for (const row of rows) if (typeof row === "object") Object.freeze(row);
    Object.freeze(rows);
  }
  Object.freeze(product);
  snapshotEntries.set(product, null);
}

// A review must never follow a different snapshot just because it has the
// same product id. The fingerprint checks below still apply to every row.
export function registerProductPacket(product: Product, index: ProductReviews): void {
  if (snapshotEntries.has(product)) throw new Error("產品已註冊，唔可以更換原文核對紀錄。");
  registerEvidenceSnapshot(product);
  deliveredReviews.set(product, Object.freeze(index));
}

export function evidenceEntries(product: Product, versions: Readonly<Record<string, string>> = PDF_DOCUMENT_HASHES): EvidenceEntry[] {
  const reusable = versions === PDF_DOCUMENT_HASHES && snapshotEntries.has(product);
  const cached = reusable && snapshotEntries.get(product);
  if (cached) return cached.slice();
  const productReviews = deliveredReviews.get(product) ?? reviews[product.id];
  const rows: EvidenceFields[] = [
    ...(product.coverage ?? []).map((row, index) => ({ kind: "coverage" as const, index, url: row.source_url ?? "", page: row.page ?? null, quote: row.quote ?? "", item: row.item, limit: row.limit, document: row.document_name ?? "來源文件" })),
    ...(product.citations ?? []).map((row, index) => ({
      kind: "citation" as const, index, url: row.url, page: row.page,
      quote: typeof row.quote === "string" ? row.quote : "",
      item: row.claim_summary, limit: "", document: row.document,
    })),
    ...(product.source_urls ?? []).map((url, index) => ({ kind: "source" as const, index, url, page: null, quote: "", item: "產品來源", limit: "", document: "來源網站／文件" })),
  ];
  const entries = rows.filter(row => sourceTarget(row.url)).map(row => {
    const documentHash = mirroredPdfHash(row.url, versions);
    const ref = evidenceHash(["pdf-version-v1", row, documentHash ?? null]);
    const explicitPage = typeof row.page === "number" && Number.isInteger(row.page) && row.page > 0 && row.page <= 100000;
    const field = row.kind === "citation" ? product.citations?.[row.index]?.claim_field : row.kind;
    const reviewKey = documentHash && explicitPage && row.quote.trim()
      ? evidenceHash(["pdf-reviewed-v1", ref, product.plan_tiers, product.source_document_version, field]) : undefined;
    const review = reviewKey ? productReviews?.[reviewKey] : undefined;
    return { ...row, fingerprint: ref, reviewKey, review };
  });
  if (reusable) snapshotEntries.set(product, entries.map(entry => Object.freeze(entry)));
  return entries;
}
export function evidenceHref(productId: string, entry: EvidenceEntry): string {
  return `/documents?${new URLSearchParams({ product: productId, kind: entry.kind, entry: String(entry.index), ref: entry.fingerprint })}`;
}

/** This saved link and the revised baggage row point to the same heading
 * and excerpt in the same file. Do not redirect by row number alone. */
export function currentBaggageReference(productId: string, entry: EvidenceEntry): boolean {
  return productId === "travel-blue-cross" && entry.kind === "coverage" && entry.index === 1
    && entry.fingerprint === "679c8df12f12d7f7" && entry.reviewKey === "b7094e13d73740d2"
    && entry.page === 8 && entry.review?.coverage_heading === "10. 行李保障";
}

export function reviewedBaggageUpdate(productId: string, entries: EvidenceEntry[], params: URLSearchParams): EvidenceEntry | undefined {
  if (params.get("product") !== productId || params.get("kind") !== "coverage" ||
      params.get("entry") !== "1" || params.get("ref") !== "7afe119038eb0bd5") return;
  return entries.find(entry => currentBaggageReference(productId, entry));
}

export function pendingEvidenceHref(productId: string, topic: "coverage" | "key_terms" | "exclusions", claim: string): string {
  return `/documents?${new URLSearchParams({ product: productId, topic, claim })}`;
}
export function resolveEvidence(product: Product, params: URLSearchParams): { status: "matched" | "changed" | "missing"; entry?: EvidenceEntry } {
  return resolveEvidenceFromEntries(evidenceEntries(product), params);
}

export function resolveEvidenceFromEntries(entries: readonly EvidenceEntry[], params: URLSearchParams): { status: "matched" | "changed" | "missing"; entry?: EvidenceEntry } {
  const index = params.get("entry");
  if (!index || !/^\d+$/.test(index)) return { status: "missing" };
  const entry = entries.find(row => row.kind === params.get("kind") && row.index === Number(index));
  if (!entry) return { status: "missing" };
  if (entry.fingerprint !== params.get("ref")) return { status: "changed" };
  return { status: "matched", entry };
}
