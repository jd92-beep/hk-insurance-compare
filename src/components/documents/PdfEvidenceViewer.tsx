import { issuerPageMatch } from "@/lib/issuer-page";
import { comparisonPdfCopy } from "@/lib/pdf-sources";
import { mirrorPdfUrl, loadMirrorPdf, loadVerifiedLocalPdf, loadVerifiedPdf, mirroredPdfHash } from "@/lib/pdf-integrity";
import { pdfViewerError, type PdfViewerError } from "@/lib/pdf-viewer-error";
import { pdfTextHash, visiblePdfText } from "@/lib/pdf-visible-text";
import { highlightRegion } from "@/lib/pdf-highlight-region";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";
import type { getDocument, TextLayer } from "./pdfjs-runtime";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { findQuoteHighlights, isScanRegion, reviewedFragments } from "@/lib/pdf-evidence";
import type { PdfPageRegion, PdfQuoteSegments, PdfTableSelection, QuoteResult, QuoteSpan, ReviewedExcerpt } from "@/lib/pdf-evidence";
import { findCoverageHeading, premiumAgeOnRow } from "@/lib/pdf-coverage-heading";
import type { CoverageHeading } from "@/lib/pdf-coverage-heading";
import { locateSelection } from "./locate-selection";
import PdfToolbar from "@/components/documents/PdfToolbar";
import LocalPdfOpen from "@/components/documents/LocalPdfOpen";
import { officialPdfHref } from "@/lib/local-pdf-source";
import { reviewedQuoteDisplay } from "@/lib/reviewed-quote-display";
import { accessibleMeasuredSelection, accessibleScanExcerpt } from "./pdf-highlight-a11y";
import type { AccessiblePdfSelection } from "./pdf-highlight-a11y";

const STATUS: Record<QuoteResult["status"], string> = {
  matched: "已定位核對摘錄",
  ambiguous: "此頁有多處相同原文，請核對上下文。暫未高亮。",
  "not-found": "此頁搵唔到相同原文，請核對頁碼、版本同摘錄。暫未高亮。",
  "no-text": "此頁沒有可搜尋文字；可能係掃描頁，未作高亮。",
  "no-quote": "未有足夠長度嘅逐字原文，未作高亮。",
};

interface ViewerProps {
  url: string;
  page: number;
  quote?: string;
  highlightVerified?: boolean;
  highlightSegments?: PdfQuoteSegments | PdfTableSelection;
  scanRegions?: readonly PdfPageRegion[];
  coverageHeading?: CoverageHeading;
  selectionKey?: string;
  toolbarActions?: ReactNode;
  documentMode?: boolean;
  loadPdfBytes?: (signal: AbortSignal) => Promise<Uint8Array>;
  officialOnly?: boolean;
  officialUrl?: string;
  sourcePageOnly?: boolean;
  showOfficialLink?: boolean;
}

// Opt-in only. Retain just one successfully verified public file for repeat
// clicks in this tab. Never persist a file or reuse a PDF.js transfer buffer.
let remembered: { hash: string; file: File } | undefined;

export default function PdfEvidenceViewer(props: ViewerProps) {
  return <DocumentSession key={`${props.url}|${!!props.officialOnly}|${!!props.sourcePageOnly}`} {...props} />;
}
function DocumentSession({ url, page, quote = "", highlightVerified = false, highlightSegments, scanRegions, coverageHeading, selectionKey,
  toolbarActions, documentMode = false, loadPdfBytes, officialOnly = false, officialUrl, sourcePageOnly = false, showOfficialLink = true }: ViewerProps) {
  const [pdf, setPdf] = useState<{ doc: PDFDocumentProxy; hash: string } | null>(null);
  const [error, setError] = useState<PdfViewerError | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [selection, setSelection] = useState<{ file: File; keep: boolean } | null>(() =>
    officialOnly && remembered && remembered.hash === mirroredPdfHash(url)
      ? { file: remembered.file, keep: true } : null);
  const localFile = selection?.file;
  const autoLoad = officialOnly && !!mirrorPdfUrl(url);
  useEffect(() => {
    if (officialOnly && !localFile && !autoLoad) return;
    let active = true;
    const controller = new AbortController();
    let loading: ReturnType<typeof getDocument> | undefined;
    const timeout = window.setTimeout(() => {
      controller.abort();
      if (active) setError(pdfViewerError(undefined, true));
      void loading?.destroy().catch(() => {});
    }, 30000);
    const bytesPromise = localFile ? loadVerifiedLocalPdf(localFile, url, controller.signal) :
      officialOnly ? loadMirrorPdf(url, controller.signal) :
      documentMode && loadPdfBytes ? loadPdfBytes(controller.signal) : loadVerifiedPdf(url, controller.signal);
    bytesPromise.then(async bytes => {
      const hash = !officialOnly && !localFile && documentMode && loadPdfBytes ? await pdfTextHash(bytes) : mirroredPdfHash(url)!;
      if (!active || controller.signal.aborted) return;
      const { getDocument } = await import("./pdfjs-runtime");
      if (!active || controller.signal.aborted) return;
      loading = getDocument({ data: bytes, cMapUrl: "/pdfjs/cmaps/", cMapPacked: true, standardFontDataUrl: "/pdfjs/standard_fonts/", wasmUrl: "/pdfjs/wasm/" });
      const doc = await loading.promise;
      if (active && !controller.signal.aborted) {
        if (selection?.keep) remembered = { hash, file: selection.file };
        setPdf({ doc, hash });
      }
    })
      .catch((reason: unknown) => {
        if (!active) return;
        if (localFile && remembered?.file === localFile) remembered = undefined;
        setError(pdfViewerError(reason, controller.signal.aborted));
      })
      .finally(() => window.clearTimeout(timeout));
    return () => { active = false; window.clearTimeout(timeout); controller.abort(); void loading?.destroy().catch(() => {}); };
  }, [url, documentMode, loadPdfBytes, attempt, officialOnly, autoLoad, localFile, selection]);
  const excerptReview: ReviewedExcerpt | undefined = highlightVerified ? {
    source: "", scope: "", checked_at: "",
    ...(Array.isArray(highlightSegments) ? { highlight_segments: highlightSegments as PdfQuoteSegments } :
      highlightSegments ? { premium_cells: highlightSegments as PdfTableSelection } : {}),
  } : undefined;
  const fragments = (quote ? reviewedFragments(quote, excerptReview) : []).filter(Boolean)
    .map(fragment => reviewedQuoteDisplay(fragment, url, page, quote));
  const localOption = <LocalPdfOpen page={page} fragments={fragments} verified={highlightVerified} heading={coverageHeading?.label} reviewedHeading={coverageHeading?.reviewedText} officialUrl={officialUrl}
    issuerReference={officialOnly && sourcePageOnly && highlightVerified ? issuerPageMatch(url, page, mirroredPdfHash(url), selectionKey) : null}
    comparisonCopy={officialOnly && sourcePageOnly && highlightVerified ? comparisonPdfCopy(url, page, mirroredPdfHash(url)) : null}
    sourcePageOnly={sourcePageOnly} showOfficialLink={showOfficialLink} canVerify={!!mirroredPdfHash(url)} onSelect={(file, keep) => {
      setError(null); setPdf(null); setSelection({ file, keep });
    }} />;
  if (officialOnly && !autoLoad && !localFile && !pdf && !error) return <>{toolbarActions && <PdfToolbar actions={toolbarActions} />}{localOption}</>;
  if (!pdf || error) return <>
    {toolbarActions && <PdfToolbar actions={toolbarActions} />}
    {error ? <><div className="shrink-0 px-4 pt-3 text-sm">
      <p role="alert" className="text-red">{autoLoad && !localFile && error.retryable
        ? "暫時載入唔到本站 PDF 鏡像。可重試，或用相同版本嘅本機檔案核對。"
        : error.message}</p>
      {error.retryable && !localFile && <button type="button" className="mt-3 min-h-11 rounded-lg border border-line px-4 font-bold text-jade underline"
        onClick={() => { setError(null); setPdf(null); setAttempt(value => value + 1); }}>重試載入 PDF</button>}
    </div>{localOption}</> : autoLoad && !localFile ? <>
      <div className="min-h-0 overflow-auto p-4" data-lenis-prevent>
        <p role="status" className="text-sm text-ink-soft">正在核對 PDF 鏡像 · 第 {page} 頁</p>
        {fragments.length > 0 && <blockquote className="mt-3 whitespace-pre-line break-words border-l-2 border-jade pl-3 text-sm">
          {fragments.join(" … ")}
        </blockquote>}
      </div>
    </> : <p role="status" className="p-6 text-ink-soft">{documentMode ? "正在載入 PDF…" : "正在核對 PDF 文件版本…"}</p>}
  </>;
  const officialHref = officialOnly && showOfficialLink ? officialPdfHref(officialUrl, page, sourcePageOnly) : null;
  const selectedActions = <>{toolbarActions}
    {selection?.keep && <button type="button" className="min-h-11 px-2 text-jade underline" onClick={() => {
      if (remembered?.file === selection.file) remembered = undefined;
      setSelection(null); setPdf(null); setError(null);
    }}>清除本機檔案記憶</button>}
    {officialHref && <a href={officialHref} target="_blank" rel="noopener noreferrer"
    className="inline-flex min-h-11 items-center px-2 font-bold text-jade underline">開啟官方來源</a>}</>;
  return <SelectedReference key={JSON.stringify([selectionKey, page, quote, highlightVerified, highlightSegments, scanRegions, coverageHeading, documentMode])}
    pdf={pdf.doc} hash={pdf.hash} page={page} quote={quote} highlightVerified={highlightVerified} highlightSegments={highlightSegments} scanRegions={scanRegions}
    coverageHeading={coverageHeading} toolbarActions={selectedActions} documentMode={documentMode} zoom={zoom} setZoom={setZoom} />;
}

const toolButton = "inline-flex min-h-11 min-w-10 items-center justify-center rounded-lg text-ink hover:bg-paper-2 disabled:opacity-35";

function SelectedReference({ pdf, hash, page, quote, highlightVerified, highlightSegments, scanRegions, coverageHeading, toolbarActions, documentMode, zoom, setZoom }: {
  pdf: PDFDocumentProxy;
  hash: string;
  page: number;
  quote: string;
  highlightVerified: boolean;
  highlightSegments?: PdfQuoteSegments | PdfTableSelection;
  scanRegions?: readonly PdfPageRegion[];
  coverageHeading?: CoverageHeading;
  toolbarActions?: ReactNode;
  documentMode: boolean;
  zoom: number;
  setZoom: (change: (zoom: number) => number) => void;
}) {
  const [current, setCurrent] = useState(page);
  const [locateRequest, setLocateRequest] = useState(0);
  const valid = current >= 1 && current <= pdf.numPages;
  const shown = valid ? current : 1;
  return <div className="flex min-h-0 flex-1 flex-col" data-pdf-reader data-lenis-prevent>
    <PdfToolbar actions={toolbarActions}>
      <div role="group" aria-label="PDF 分頁" className="flex items-center">
        <button type="button" className={toolButton} disabled={shown <= 1} onClick={() => setCurrent(shown - 1)} aria-label="上一頁"><ChevronLeft size={16} aria-hidden="true" /></button>
        <span className="font-grotesk whitespace-nowrap tabular-nums" aria-live="polite">PDF {shown} / {pdf.numPages}</span>
        <button type="button" className={toolButton} disabled={shown >= pdf.numPages} onClick={() => setCurrent(shown + 1)} aria-label="下一頁"><ChevronRight size={16} aria-hidden="true" /></button>
      </div>
      <div role="group" aria-label="PDF 縮放" className="flex items-center border-l border-line pl-1">
        <button type="button" className={toolButton} disabled={zoom <= .75} onClick={() => setZoom(z => Math.max(.75, z - .25))} aria-label="縮小 PDF"><Minus size={16} aria-hidden="true" /></button>
        <span className="min-w-9 text-center tabular-nums" aria-live="polite">{Math.round(zoom * 100)}%</span>
        <button type="button" className={toolButton} disabled={zoom >= 2} onClick={() => setZoom(z => Math.min(2, z + .25))} aria-label="放大 PDF"><Plus size={16} aria-hidden="true" /></button>
      </div>
      {!documentMode && valid && page <= pdf.numPages && shown !== page && <button type="button" className={`${toolButton} px-2`} onClick={() => {
        setCurrent(page);
        setLocateRequest(request => request + 1);
      }}>返回引用頁</button>}
    </PdfToolbar>
    {!valid && <p role="alert" className="bg-amber/10 p-3 text-sm">引用頁碼 {current} 超出文件範圍；現顯示第 1 頁，唔會冒認已定位。</p>}
    <PdfPage pdf={pdf} hash={hash} page={shown} quote={valid && shown === page ? quote : ""}
      highlightVerified={highlightVerified} highlightSegments={valid && shown === page ? highlightSegments : undefined}
      scanRegions={valid && shown === page ? scanRegions : undefined}
      coverageHeading={valid && shown === page ? coverageHeading : undefined}
      zoom={zoom} locateRequest={locateRequest} documentMode={documentMode} />
  </div>;
}

function PdfPage({ pdf, hash, page, quote, highlightVerified, highlightSegments, scanRegions, coverageHeading, zoom, locateRequest, documentMode }: {
  pdf: PDFDocumentProxy;
  hash: string;
  page: number;
  quote: string;
  highlightVerified: boolean;
  highlightSegments?: PdfQuoteSegments | PdfTableSelection;
  scanRegions?: readonly PdfPageRegion[];
  coverageHeading?: CoverageHeading;
  zoom: number;
  locateRequest: number;
  documentMode: boolean;
}) {
  const host = useRef<HTMLDivElement>(null), surface = useRef<HTMLDivElement>(null), layer = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const locatedPaint = useRef<string | null>(null);
  const [width, setWidth] = useState(0);
  const [paint, setPaint] = useState<{ key: string; status: string; rects: PdfPageRegion[]; accessible?: AccessiblePdfSelection }>();
  const [retryKey, setRetryKey] = useState<string>();
  const coverageLabel = coverageHeading?.label;
  const reviewedHeadingText = coverageHeading?.reviewedText;
  const premiumAge = coverageHeading?.premiumAge;
  const paintKey = JSON.stringify([page, quote, highlightVerified, highlightSegments, scanRegions, coverageLabel, reviewedHeadingText, premiumAge, width, zoom, documentMode]);
  const currentPaint = paint?.key === paintKey ? paint : undefined;
  const retry = retryKey === paintKey;

  useLayoutEffect(() => {
    if (host.current) host.current.scrollTop = 0;
  }, [page]);
  useEffect(() => {
    if (!currentPaint?.rects.length) return;
    const location = JSON.stringify([currentPaint.key, locateRequest]);
    if (locatedPaint.current === location) return;
    const frame = window.requestAnimationFrame(() => {
      if (!host.current?.isConnected) return;
      locateSelection(host.current, Boolean(premiumAge));
      locatedPaint.current = location;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [currentPaint, locateRequest, premiumAge]);
  useEffect(() => {
    if (!host.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, Math.floor(entry.contentRect.width - 24))));
    observer.observe(host.current); return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!width) return;
    let active = true, render: RenderTask | undefined, textLayer: TextLayer | undefined;
    const target = canvas.current!, text = layer.current!, sheet = surface.current!;
    // Rapid switching can exhaust a canvas context. Repaint the same verified
    // PDF once on a fresh surface; never display marks over a failed canvas.
    const failed = () => {
      if (!active) return;
      active = false;
      locatedPaint.current = null;
      if (retry) {
        setPaint({ key: paintKey, status: "PDF 頁面繪製失敗，請使用原檔連結。", rects: [] });
      } else {
        setPaint(undefined);
        setRetryKey(paintKey);
      }
    };
    target.addEventListener("contextlost", failed);
    const work = async () => {
      const pdfPage = await pdf.getPage(page); if (!active) return;
      const natural = pdfPage.getViewport({ scale: 1 });
      const viewport = pdfPage.getViewport({ scale: Math.min(width, 1100) / natural.width * zoom });
      const dpr = Math.min(devicePixelRatio || 1, retry ? 1 : 2,
        Math.sqrt((retry ? 4_000_000 : 8_000_000) / (viewport.width * viewport.height)));
      target.width = Math.floor(viewport.width * dpr); target.height = Math.floor(viewport.height * dpr);
      sheet.style.width = `${viewport.width}px`;
      sheet.style.height = `${viewport.height}px`;
      text.replaceChildren();
      text.style.setProperty("--total-scale-factor", String(viewport.scale * viewport.userUnit));
      render = pdfPage.render({ canvas: target, viewport, transform: [dpr, 0, 0, dpr, 0, 0] });
      // Observe cancellation immediately, before awaiting text extraction.
      const rendered = render.promise.then(() => ({ ok: true as const }), error => ({ ok: false as const, error }));
      const content = await visiblePdfText(pdf, pdfPage, hash); if (!active) return;
      const { TextLayer } = await import("./pdfjs-runtime");
      if (!active) return;
      textLayer = new TextLayer({ textContentSource: content, container: text, viewport });
      await Promise.all([rendered, textLayer.render()]).then(([outcome]) => { if (active && !outcome.ok) throw outcome.error; });
      // Zoom changes canvas size and nested scrollbar geometry. Measure after the new text layer has painted.
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      if (!active) return;
      if (documentMode) {
        setPaint({ key: paintKey, status: "", rects: [] });
        return;
      }
      const runs = textLayer.textContentItemsStr;
      const selection = highlightVerified ? highlightSegments : undefined;
      const found = findQuoteHighlights(runs, quote, selection,
        content.items.filter(t => "str" in t));
      if (highlightVerified && (found.status === "no-text" || found.status === "not-found") &&
          scanRegions?.length && scanRegions.every(isScanRegion)) {
        setPaint({
          key: paintKey,
          status: "已標示人手核對嘅掃描位置；未能自動逐字辨認。",
          accessible: accessibleScanExcerpt(quote),
          rects: scanRegions.map(region => ({
            x: region.x * viewport.width,
            y: region.y * viewport.height,
            width: region.width * viewport.width,
            height: region.height * viewport.height,
          })),
        });
        return;
      }
      if (found.status === "matched" && !highlightVerified) {
        setPaint({ key: paintKey, status: "搵到相同文字，呢段摘錄同保障摘要嘅對應仍待覆核。暫未高亮。", rects: [] });
        return;
      }
      if (found.status !== "matched") {
        setPaint({ key: paintKey, status: STATUS[found.status], rects: [] });
        return;
      }
      const heading = coverageLabel && (reviewedHeadingText || !highlightSegments || (Array.isArray(highlightSegments) && !highlightSegments.length))
        ? findCoverageHeading(content, natural, found.spans[0], { label: coverageLabel, reviewedText: reviewedHeadingText })
        : undefined;
      const origin = sheet.getBoundingClientRect();
      const range = document.createRange();
      const textDivs = textLayer.textDivs;
      const measure = (spans: QuoteSpan[]) => {
        const boxes: PdfPageRegion[] = [];
        for (const { start, end } of spans) {
          const before = boxes.length;
          // Measure just the characters in each positioned run, not the element boxes.
          for (let run = start.run; run <= end.run; run++) {
            const from = run === start.run ? start.offset : 0;
            const to = run === end.run ? end.offset : runs[run].length;
            if (!runs[run].slice(from, to).trim()) continue;
            const div = textDivs[run];
            const node = div?.firstChild;
            if (node?.nodeType !== Node.TEXT_NODE) return undefined;
            range.setStart(node, from);
            range.setEnd(node, to);
            const item = content.items[run];
            const horizontal = item && "str" in item && item.str === runs[run] &&
              item.dir === "ltr" && !viewport.rotation && item.transform[0] > 0 &&
              item.transform[1] === 0 && item.transform[2] === 0;
            const drawnWidth = horizontal ? item.width * viewport.scale * viewport.userUnit : undefined;
            const line = div.getBoundingClientRect();
            for (const r of range.getClientRects()) {
              const box = highlightRegion(r, line, origin, drawnWidth);
              if (box) boxes.push(box);
            }
          }
          if (boxes.length === before) return undefined;
        }
        return boxes;
      };
      const headingBoxes = heading && measure(heading);
      const ageCell = premiumAge ? premiumAgeOnRow(content, found.spans[0], premiumAge) : undefined;
      const boxes = premiumAge && !ageCell ? undefined
        : headingBoxes ?? measure(ageCell ? [ageCell, ...found.spans] : found.spans);
      if (!active) return;
      const painted = Boolean(boxes?.length);
      const headingPainted = painted && Boolean(headingBoxes?.length);
      setPaint({ key: paintKey,
        status: headingPainted ? "已定位保障項目標題" : painted ? STATUS.matched : "文字吻合，暫未能定位畫面。請用原檔核對。",
        rects: boxes ?? [],
        accessible: painted ? accessibleMeasuredSelection(runs, headingPainted ? heading! : ageCell ? [ageCell, ...found.spans] : found.spans, headingPainted ? "heading" : "text") : undefined,
      });
    };
    work().catch(failed);
    return () => {
      active = false;
      target.removeEventListener("contextlost", failed);
      render?.cancel();
      textLayer?.cancel();
    };
  }, [pdf, hash, page, quote, highlightVerified, highlightSegments, scanRegions, coverageLabel, reviewedHeadingText, premiumAge, width, zoom, paintKey, documentMode, retry]);
  return <div ref={host} className="min-w-0 flex-1 overflow-auto bg-slate-100 [scrollbar-gutter:stable]" data-lenis-prevent>
    {(!documentMode || !currentPaint || currentPaint.status) && (
      <p role="status" data-pdf-match-status className="sticky left-0 border-b bg-paper px-3 py-1.5 text-xs text-ink-soft">
        {currentPaint?.status ?? (documentMode ? "正在繪製 PDF…" : "正在繪製及核對原文…")}
      </p>
    )}
    {Boolean(currentPaint?.rects.length) && currentPaint?.accessible && (
      <details className="border-b bg-paper px-3 py-2 text-sm" data-pdf-a11y-selection>
        <summary className="min-h-10 cursor-pointer py-2 font-semibold text-jade">
          第 {page} 頁{currentPaint.accessible.kind === "heading" ? "已標示標題" : currentPaint.accessible.kind === "scan" ? "掃描位置及收錄摘錄" : "已標示文字"}
        </summary>
        {currentPaint.accessible.kind === "scan" && <p>以下係收錄摘錄；掃描位置經人手核對，未能自動逐字對照。</p>}
        <blockquote className="mt-1 whitespace-pre-wrap break-words border-l-2 border-jade pl-3">{currentPaint.accessible.text}{currentPaint.accessible.truncated && " …"}</blockquote>
        {currentPaint.accessible.truncated && <p className="mt-1 text-ink-soft">文字較長，只顯示前 600 字；請參閱原頁。</p>}
      </details>
    )}
    <div ref={surface} className="relative isolate mx-3 my-3 w-fit bg-white shadow-md [--scale-round-x:1px] [--scale-round-y:1px]">
      <canvas key={retry ? "retry" : "first"} ref={canvas} className="h-full w-full" aria-label={`PDF 第 ${page} 頁`} />
      <div key={retry ? "retry-text" : "first-text"} ref={layer} className="textLayer" />
      {/* Tint the paper, not the glyphs. A normal translucent overlay washes out dark text. */}
      <div className="pointer-events-none absolute inset-0 mix-blend-multiply" aria-hidden="true">
        {currentPaint?.rects.map((r, i) => <mark key={i} data-pdf-highlight className="absolute bg-yellow-200/45 [forced-color-adjust:none]" style={{ left: r.x, top: r.y, width: r.width, height: r.height }} />)}
      </div>
    </div>
  </div>;
}
