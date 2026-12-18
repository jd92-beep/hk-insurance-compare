import { loadVerifiedPdf } from "@/lib/pdf-integrity";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";
import { getDocument, GlobalWorkerOptions, TextLayer } from "pdfjs-dist/legacy/build/pdf.mjs";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import "pdfjs-dist/web/pdf_viewer.css";
import { findQuoteHighlights, isScanRegion } from "@/lib/pdf-evidence";
import type { PdfPageRegion, QuoteResult, QuoteSpan } from "@/lib/pdf-evidence";
import { findCoverageHeading } from "@/lib/pdf-coverage-heading";
import type { CoverageHeading } from "@/lib/pdf-coverage-heading";
import PdfToolbar from "@/components/documents/PdfToolbar";

GlobalWorkerOptions.workerSrc = workerUrl;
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
  highlightSegments?: readonly string[];
  scanRegions?: readonly PdfPageRegion[];
  coverageHeading?: CoverageHeading;
  selectionKey?: string;
  toolbarActions?: ReactNode;
  documentMode?: boolean;
  loadPdfBytes?: (signal: AbortSignal) => Promise<Uint8Array>;
}

export default function PdfEvidenceViewer(props: ViewerProps) {
  return <DocumentSession key={props.url} {...props} />;
}
function DocumentSession({ url, page, quote = "", highlightVerified = false, highlightSegments, scanRegions, coverageHeading, selectionKey,
  toolbarActions, documentMode = false, loadPdfBytes }: ViewerProps) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [error, setError] = useState("");
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    let loading: ReturnType<typeof getDocument> | undefined;
    const timeout = window.setTimeout(() => {
      controller.abort();
      if (active) setError("文件讀取逾時，請重新開啟或使用原檔連結。");
      void loading?.destroy().catch(() => {});
    }, 30000);
    const bytesPromise = documentMode && loadPdfBytes ? loadPdfBytes(controller.signal) : loadVerifiedPdf(url, controller.signal);
    bytesPromise.then(bytes => {
      if (!active) return;
      loading = getDocument({ data: bytes, cMapUrl: "/pdfjs/cmaps/", cMapPacked: true, standardFontDataUrl: "/pdfjs/standard_fonts/", wasmUrl: "/pdfjs/wasm/" });
      return loading.promise;
    }).then(doc => { if (active && doc && !controller.signal.aborted) setPdf(doc); })
      .catch((reason: unknown) => { if (active) setError(controller.signal.aborted ? "文件讀取逾時，請重新開啟或使用原檔連結。" : reason instanceof Error ? reason.message : "未能核對文件版本，請使用原檔連結。"); })
      .finally(() => window.clearTimeout(timeout));
    return () => { active = false; window.clearTimeout(timeout); controller.abort(); void loading?.destroy().catch(() => {}); };
  }, [url, documentMode, loadPdfBytes]);
  if (!pdf || error) return <>
    {toolbarActions && <PdfToolbar actions={toolbarActions} />}
    {error ? <p role="alert" className="p-6 text-red">{error}</p>
      : <p role="status" className="p-6 text-ink-soft">{documentMode ? "正在載入 PDF…" : "正在核對 PDF 文件版本…"}</p>}
  </>;
  return <SelectedReference key={JSON.stringify([selectionKey, page, quote, highlightVerified, highlightSegments, scanRegions, coverageHeading, documentMode])}
    pdf={pdf} page={page} quote={quote} highlightVerified={highlightVerified} highlightSegments={highlightSegments} scanRegions={scanRegions}
    coverageHeading={coverageHeading} toolbarActions={toolbarActions} documentMode={documentMode} zoom={zoom} setZoom={setZoom} />;
}

const toolButton = "inline-flex min-h-11 min-w-10 items-center justify-center rounded-lg text-ink hover:bg-paper-2 disabled:opacity-35";

function SelectedReference({ pdf, page, quote, highlightVerified, highlightSegments, scanRegions, coverageHeading, toolbarActions, documentMode, zoom, setZoom }: {
  pdf: PDFDocumentProxy;
  page: number;
  quote: string;
  highlightVerified: boolean;
  highlightSegments?: readonly string[];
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
  return <div className="flex min-h-0 flex-1 flex-col" data-lenis-prevent>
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
    <PdfPage pdf={pdf} page={shown} quote={valid && shown === page ? quote : ""}
      highlightVerified={highlightVerified} highlightSegments={valid && shown === page ? highlightSegments : undefined}
      scanRegions={valid && shown === page ? scanRegions : undefined}
      coverageHeading={valid && shown === page ? coverageHeading : undefined}
      zoom={zoom} locateRequest={locateRequest} documentMode={documentMode} />
  </div>;
}

function PdfPage({ pdf, page, quote, highlightVerified, highlightSegments, scanRegions, coverageHeading, zoom, locateRequest, documentMode }: {
  pdf: PDFDocumentProxy;
  page: number;
  quote: string;
  highlightVerified: boolean;
  highlightSegments?: readonly string[];
  scanRegions?: readonly PdfPageRegion[];
  coverageHeading?: CoverageHeading;
  zoom: number;
  locateRequest: number;
  documentMode: boolean;
}) {
  const host = useRef<HTMLDivElement>(null), surface = useRef<HTMLDivElement>(null), layer = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const locatedPaint = useRef<string | null>(null);
  const [width, setWidth] = useState(0);
  const [paint, setPaint] = useState<{ key: string; status: string; rects: PdfPageRegion[] }>();
  const coverageLabel = coverageHeading?.label;
  const reviewedHeadingText = coverageHeading?.reviewedText;
  const paintKey = JSON.stringify([page, quote, highlightVerified, highlightSegments, scanRegions, coverageLabel, reviewedHeadingText, width, zoom, documentMode]);
  const currentPaint = paint?.key === paintKey ? paint : undefined;

  useLayoutEffect(() => {
    if (host.current) host.current.scrollTop = 0;
  }, [page]);
  useEffect(() => {
    if (!currentPaint?.rects.length) return;
    const location = JSON.stringify([currentPaint.key, locateRequest]);
    if (locatedPaint.current === location) return;
    const first = host.current?.querySelector("[data-pdf-highlight]");
    if (!first) return;
    const frame = window.requestAnimationFrame(() => {
      if (!first.isConnected) return;
      first.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
      locatedPaint.current = location;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [currentPaint, locateRequest]);
  useEffect(() => {
    if (!host.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, Math.floor(entry.contentRect.width - 24))));
    observer.observe(host.current); return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!width) return;
    let active = true, render: RenderTask | undefined, textLayer: TextLayer | undefined;
    const target = canvas.current!, text = layer.current!, sheet = surface.current!;
    const work = async () => {
      const pdfPage = await pdf.getPage(page); if (!active) return;
      const natural = pdfPage.getViewport({ scale: 1 });
      const viewport = pdfPage.getViewport({ scale: Math.min(width, 1100) / natural.width * zoom });
      const dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(8_000_000 / (viewport.width * viewport.height)));
      target.width = Math.floor(viewport.width * dpr); target.height = Math.floor(viewport.height * dpr);
      sheet.style.width = `${viewport.width}px`;
      sheet.style.height = `${viewport.height}px`;
      text.replaceChildren();
      text.style.setProperty("--total-scale-factor", String(viewport.scale * viewport.userUnit));
      render = pdfPage.render({ canvas: target, viewport, transform: [dpr, 0, 0, dpr, 0, 0] });
      // Observe cancellation immediately, before awaiting text extraction.
      const rendered = render.promise.then(() => ({ ok: true as const }), error => ({ ok: false as const, error }));
      const content = await pdfPage.getTextContent(); if (!active) return;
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
      const found = findQuoteHighlights(runs, quote, highlightVerified ? highlightSegments : undefined);
      if (highlightVerified && (found.status === "no-text" || found.status === "not-found") &&
          scanRegions?.length && scanRegions.every(isScanRegion)) {
        setPaint({
          key: paintKey,
          status: "已定位人手核對嘅原文位置。請按保單條文核對適用範圍。",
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
      const heading = coverageLabel && (reviewedHeadingText || !highlightSegments?.length)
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
            const node = textDivs[run]?.firstChild;
            if (node?.nodeType !== Node.TEXT_NODE) return undefined;
            range.setStart(node, from);
            range.setEnd(node, to);
            for (const r of range.getClientRects()) {
              if (r.width > 0 && r.height > 0) boxes.push({ x: r.left - origin.left, y: r.top - origin.top, width: r.width, height: r.height });
            }
          }
          if (boxes.length === before) return undefined;
        }
        return boxes;
      };
      const headingBoxes = heading && measure(heading);
      const boxes = headingBoxes ?? measure(found.spans);
      if (!active) return;
      setPaint({ key: paintKey,
        status: headingBoxes ? "已定位保障項目標題" : boxes ? STATUS.matched : "文字吻合，暫未能定位畫面。請用原檔核對。",
        rects: boxes ?? [],
      });
    };
    work().catch(err => {
      if (active && err?.name !== "RenderingCancelledException") {
        setPaint({ key: paintKey, status: "PDF 頁面繪製失敗，請使用原檔連結。", rects: [] });
      }
    });
    return () => { active = false; render?.cancel(); textLayer?.cancel(); };
  }, [pdf, page, quote, highlightVerified, highlightSegments, scanRegions, coverageLabel, reviewedHeadingText, width, zoom, paintKey, documentMode]);
  return <div ref={host} className="min-w-0 flex-1 overflow-auto bg-slate-100 [scrollbar-gutter:stable]" data-lenis-prevent>
    {(!documentMode || !currentPaint || currentPaint.status) && (
      <p role="status" data-pdf-match-status className="sticky left-0 border-b bg-paper px-3 py-1.5 text-xs text-ink-soft">
        {currentPaint?.status ?? (documentMode ? "正在繪製 PDF…" : "正在繪製及核對原文…")}
      </p>
    )}
    <div ref={surface} className="relative mx-3 my-3 w-fit bg-white shadow-md [--scale-round-x:1px] [--scale-round-y:1px]">
      <canvas ref={canvas} className="h-full w-full" aria-label={`PDF 第 ${page} 頁`} />
      <div ref={layer} className="textLayer" />
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {currentPaint?.rects.map((r, i) => <mark key={i} data-pdf-highlight className="absolute bg-yellow-200/45" style={{ left: r.x, top: r.y, width: r.width, height: r.height }} />)}
      </div>
    </div>
  </div>;
}
