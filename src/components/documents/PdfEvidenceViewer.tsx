import { loadVerifiedPdf } from "@/lib/pdf-integrity";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { getDocument, GlobalWorkerOptions, TextLayer } from "pdfjs-dist/legacy/build/pdf.mjs";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import "pdfjs-dist/web/pdf_viewer.css";
import { findQuote, isScanRegion } from "@/lib/pdf-evidence";
import type { PdfPageRegion, QuoteResult } from "@/lib/pdf-evidence";

GlobalWorkerOptions.workerSrc = workerUrl;
const STATUS: Record<QuoteResult["status"], string> = {
  matched: "已定位經覆核嘅摘錄。請按所選計劃同條文核對適用範圍。",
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
  selectionKey?: string;
}

export default function PdfEvidenceViewer(props: ViewerProps) {
  return <DocumentSession key={props.url} {...props} />;
}
function DocumentSession({ url, page, quote = "", highlightVerified = false, highlightSegments, scanRegions, selectionKey }: ViewerProps) {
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
    loadVerifiedPdf(url, controller.signal).then(bytes => {
      if (!active) return;
      loading = getDocument({ data: bytes, cMapUrl: "/pdfjs/cmaps/", cMapPacked: true, standardFontDataUrl: "/pdfjs/standard_fonts/", wasmUrl: "/pdfjs/wasm/" });
      return loading.promise;
    }).then(doc => { if (active && doc && !controller.signal.aborted) setPdf(doc); })
      .catch((reason: unknown) => { if (active) setError(controller.signal.aborted ? "文件讀取逾時，請重新開啟或使用原檔連結。" : reason instanceof Error ? reason.message : "未能核對文件版本，請使用原檔連結。"); })
      .finally(() => window.clearTimeout(timeout));
    return () => { active = false; window.clearTimeout(timeout); controller.abort(); void loading?.destroy().catch(() => {}); };
  }, [url]);
  if (error) return <p role="alert" className="p-6 text-red">{error}</p>;
  if (!pdf) return <p role="status" className="p-6 text-ink-soft">正在核對 PDF 文件版本…</p>;
  return <SelectedReference key={JSON.stringify([selectionKey, page, quote, highlightVerified, highlightSegments, scanRegions])}
    pdf={pdf} page={page} quote={quote} highlightVerified={highlightVerified} highlightSegments={highlightSegments} scanRegions={scanRegions} zoom={zoom} setZoom={setZoom} />;
}

function SelectedReference({ pdf, page, quote, highlightVerified, highlightSegments, scanRegions, zoom, setZoom }: {
  pdf: PDFDocumentProxy;
  page: number;
  quote: string;
  highlightVerified: boolean;
  highlightSegments?: readonly string[];
  scanRegions?: readonly PdfPageRegion[];
  zoom: number;
  setZoom: (change: (zoom: number) => number) => void;
}) {
  const [current, setCurrent] = useState(page);
  const [locateRequest, setLocateRequest] = useState(0);
  const valid = current >= 1 && current <= pdf.numPages;
  const shown = valid ? current : 1;
  return <div className="flex min-h-0 flex-1 flex-col" data-lenis-prevent>
    <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 border-b bg-paper p-3 text-sm">
      <button className="btn-ghost min-h-11" disabled={shown <= 1} onClick={() => setCurrent(shown - 1)}>上一頁</button>
      <span className="font-grotesk" aria-live="polite">PDF {shown} / {pdf.numPages}</span>
      <button className="btn-ghost min-h-11" disabled={shown >= pdf.numPages} onClick={() => setCurrent(shown + 1)}>下一頁</button>
      <button className="btn-ghost min-h-11" disabled={zoom <= .75} onClick={() => setZoom(z => Math.max(.75, z - .25))} aria-label="縮小 PDF">−</button>
      <span>{Math.round(zoom * 100)}%</span>
      <button className="btn-ghost min-h-11" disabled={zoom >= 2} onClick={() => setZoom(z => Math.min(2, z + .25))} aria-label="放大 PDF">＋</button>
      {shown !== page && <button className="btn-ghost min-h-11" onClick={() => {
        setCurrent(page);
        setLocateRequest(request => request + 1);
      }}>返回引用頁</button>}
    </div>
    {!valid && <p role="alert" className="bg-amber/10 p-3 text-sm">引用頁碼 {current} 超出文件範圍；現顯示第 1 頁，唔會冒認已定位。</p>}
    <PdfPage pdf={pdf} page={shown} quote={valid && shown === page ? quote : ""}
      highlightVerified={highlightVerified} highlightSegments={valid && shown === page ? highlightSegments : undefined}
      scanRegions={valid && shown === page ? scanRegions : undefined}
      zoom={zoom} locateRequest={locateRequest} />
  </div>;
}

function PdfPage({ pdf, page, quote, highlightVerified, highlightSegments, scanRegions, zoom, locateRequest }: {
  pdf: PDFDocumentProxy;
  page: number;
  quote: string;
  highlightVerified: boolean;
  highlightSegments?: readonly string[];
  scanRegions?: readonly PdfPageRegion[];
  zoom: number;
  locateRequest: number;
}) {
  const host = useRef<HTMLDivElement>(null), layer = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const locatedRequest = useRef<number | null>(null);
  const [width, setWidth] = useState(0);
  const [paint, setPaint] = useState<{ key: string; status: string; rects: PdfPageRegion[] }>();
  const paintKey = JSON.stringify([page, quote, highlightVerified, highlightSegments, scanRegions, width, zoom]);
  const currentPaint = paint?.key === paintKey ? paint : undefined;

  useLayoutEffect(() => {
    if (host.current) host.current.scrollTop = 0;
  }, [page]);
  useEffect(() => {
    if (!currentPaint?.rects.length || locatedRequest.current === locateRequest) return;
    const first = host.current?.querySelector("[data-pdf-highlight]");
    if (!first) return;
    const frame = window.requestAnimationFrame(() => {
      if (!first.isConnected) return;
      first.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
      locatedRequest.current = locateRequest;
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
    const target = canvas.current!, text = layer.current!;
    const work = async () => {
      const pdfPage = await pdf.getPage(page); if (!active) return;
      const natural = pdfPage.getViewport({ scale: 1 });
      const viewport = pdfPage.getViewport({ scale: Math.min(width, 1100) / natural.width * zoom });
      const dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(8_000_000 / (viewport.width * viewport.height)));
      target.width = Math.floor(viewport.width * dpr); target.height = Math.floor(viewport.height * dpr);
      target.style.width = `${viewport.width}px`; target.style.height = `${viewport.height}px`;
      text.replaceChildren(); text.style.setProperty("--scale-factor", String(viewport.scale)); text.style.setProperty("--total-scale-factor", String(viewport.scale));
      text.style.width = `${viewport.width}px`; text.style.height = `${viewport.height}px`;
      render = pdfPage.render({ canvas: target, viewport, transform: [dpr, 0, 0, dpr, 0, 0] });
      // Observe cancellation immediately, before awaiting text extraction.
      const rendered = render.promise.then(() => ({ ok: true as const }), error => ({ ok: false as const, error }));
      const content = await pdfPage.getTextContent(); if (!active) return;
      textLayer = new TextLayer({ textContentSource: content, container: text, viewport });
      await Promise.all([rendered, textLayer.render()]).then(([outcome]) => { if (active && !outcome.ok) throw outcome.error; });
      if (!active) return;
      const runs = textLayer.textContentItemsStr;
      const found = findQuote(runs, quote);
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
      const spans = found.status === "matched" && highlightSegments?.length
        ? highlightSegments.map(segment => findQuote(runs, segment))
        : [found];
      const failed = spans.find(span => span.status !== "matched");
      if (failed) {
        setPaint({ key: paintKey, status: STATUS[failed.status], rects: [] });
        return;
      }
      const boxes: PdfPageRegion[] = [];
      for (const span of spans) {
        const from = span.start, to = span.end;
        const start = from && textLayer.textDivs[from.run]?.firstChild;
        const end = to && textLayer.textDivs[to.run]?.firstChild;
        if (from && to && start?.nodeType === Node.TEXT_NODE && end?.nodeType === Node.TEXT_NODE) {
          const range = document.createRange(); range.setStart(start, from.offset); range.setEnd(end, to.offset);
          const origin = text.getBoundingClientRect();
          const spanRects = [...range.getClientRects()].filter(r => r.width > 0 && r.height > 0);
          if (spanRects.length) {
            for (const r of spanRects) boxes.push({ x: r.left - origin.left, y: r.top - origin.top, width: r.width, height: r.height });
            continue;
          }
        }
        setPaint({ key: paintKey, status: "文字吻合，暫未能定位畫面。請用原檔核對。", rects: [] });
        return;
      }
      if (!active) return;
      setPaint({ key: paintKey, status: STATUS.matched, rects: boxes });
    };
    work().catch(err => {
      if (active && err?.name !== "RenderingCancelledException") {
        setPaint({ key: paintKey, status: "PDF 頁面繪製失敗，請使用原檔連結。", rects: [] });
      }
    });
    return () => { active = false; render?.cancel(); textLayer?.cancel(); };
  }, [pdf, page, quote, highlightVerified, highlightSegments, scanRegions, width, zoom, paintKey]);
  return <div ref={host} className="min-w-0 flex-1 overflow-auto bg-slate-100 [scrollbar-gutter:stable]" data-lenis-prevent>
    <p role="status" data-pdf-match-status className="sticky left-0 border-b bg-paper p-3 text-sm text-ink-soft">
      {currentPaint?.status ?? "正在繪製及核對原文…"}
    </p>
    <div className="relative mx-3 my-3 w-fit bg-white shadow-md">
      <canvas ref={canvas} aria-label={`PDF 第 ${page} 頁`} />
      <div ref={layer} className="textLayer" />
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {currentPaint?.rects.map((r, i) => <mark key={i} data-pdf-highlight className="absolute bg-yellow-300/45 ring-1 ring-amber-500/40" style={{ left: r.x, top: r.y, width: r.width, height: r.height }} />)}
      </div>
    </div>
  </div>;
}
