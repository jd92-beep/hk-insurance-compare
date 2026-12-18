import { lazy, Suspense, useEffect } from "react";
import { Link } from "react-router";
import { ExternalLink, FileText } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import PdfToolbar from "@/components/documents/PdfToolbar";
import { evidenceEntries, evidenceHref, pendingEvidenceHref, sourceHref, sourceTarget } from "@/lib/pdf-evidence";
import { useProduct } from "@/providers/InsuranceDataProvider";
import { getLenis } from "@/lib/lenis";
const PdfEvidenceViewer = lazy(() => import("@/components/documents/PdfEvidenceViewer"));

export interface PdfViewerDrawerProps {
  isOpen: boolean; onClose: () => void; pdfUrl?: string; documentName?: string;
  page?: number | null; itemTitle?: string; limitText?: string; quote?: string; productId?: string; coverageIndex?: number;
  displayLimit?: string; scopeName?: string;
}
export default function PdfViewerDrawer({ isOpen, onClose, pdfUrl, documentName, page, itemTitle, limitText, quote, productId, coverageIndex, displayLimit, scopeName }: PdfViewerDrawerProps) {
  const product = useProduct(productId);
  const target = sourceTarget(pdfUrl, page);
  const href = sourceHref(pdfUrl, page);
  const entries = isOpen && product ? evidenceEntries(product) : [];
  const entry = entries.find(row =>
    row.kind === "coverage" && row.index === coverageIndex && row.url === pdfUrl &&
    row.page === (page ?? null) && row.item === itemTitle && row.limit === limitText && row.quote === (quote ?? "")
  );
  const related = entry && product ? entries.filter(row => row.kind === "citation" &&
    product.citations?.[row.index]?.claim_field === `coverage[${entry.index}]` &&
    (row.review || !sourceTarget(row.url)?.local)
  ) : [];
  const center = entry && product ? evidenceHref(product.id, entry) :
    productId && itemTitle ? pendingEvidenceHref(productId, "coverage", itemTitle) : "/documents";
  const summary = [scopeName, itemTitle, displayLimit ?? limitText].filter(Boolean).join(" · ");
  useEffect(() => {
    if (!isOpen) return;
    const lenis = getLenis(); const wasStopped = lenis?.isStopped;
    lenis?.stop(); return () => { if (!wasStopped) lenis?.start(); };
  }, [isOpen]);
  if (!isOpen) return null;
  const actionClass = "inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-lg px-2 font-medium text-jade hover:bg-paper-2";
  const actions = <>
    <Link className={actionClass} to={center} onClick={onClose}>PDF 中心</Link>
    {target && href && <a className={actionClass} href={href} target="_blank" rel="noopener noreferrer">
      {target.local ? "開啟鏡像原檔" : "開啟來源網站"}<ExternalLink size={13} aria-hidden="true" />
    </a>}
  </>;
  return <Sheet open={isOpen} onOpenChange={open => !open && onClose()}>
    <SheetContent side="right" className="z-[90] flex h-full w-full flex-col gap-0 overflow-hidden bg-paper p-0 sm:max-w-3xl lg:max-w-5xl" data-lenis-prevent>
      <SheetHeader className="shrink-0 gap-1 border-b px-3 py-2 pr-10 text-left sm:px-4 sm:pr-12">
        <SheetTitle className="flex items-start gap-2 font-serif"><FileText size={18} className="mt-0.5 shrink-0" aria-hidden="true" />{documentName || "來源文件"}</SheetTitle>
        <SheetDescription className="text-sm leading-snug text-ink-soft">{summary || "查閱原文及適用保障。"}</SheetDescription>
        {entry?.review && <details className="text-xs text-ink-soft">
          <summary className="w-fit cursor-pointer text-jade">核對範圍</summary>
          <p className="pt-1">{entry.review.scope}</p>
        </details>}
        {product && related.length > 0 && (
          <ul aria-label="同一保障其他原文" className="max-h-20 space-y-1 overflow-auto text-xs">
            {related.map(row => <li key={row.fingerprint}><Link className="text-jade underline"
              to={evidenceHref(product.id, row)} onClick={onClose}>{row.item}</Link></li>)}
          </ul>
        )}
      </SheetHeader>
      {!target?.local && <PdfToolbar actions={actions} />}
      {!target ? <p role="alert" className="p-6">來源連結無效或不安全，未有載入。</p> : target.local ?
        <Suspense fallback={<><PdfToolbar actions={actions} /><p role="status" className="p-6">正在載入 PDF 閱讀器…</p></>}><PdfEvidenceViewer url={target.url} page={target.page} quote={quote} highlightVerified={!!entry?.review}
          toolbarActions={actions}
          coverageHeading={entry ? { label: entry.item, reviewedText: entry.review?.coverage_heading } : undefined}
          highlightSegments={entry?.review?.highlight_segments} scanRegions={entry?.review?.scan_regions} selectionKey={entry?.fingerprint} /></Suspense> :
        <div className="p-6 text-ink-soft">呢個來源係外部網站，未有可定位嘅本地 PDF。請用上方連結核對原文；本站未驗證該網站有否限制內嵌。</div>}
    </SheetContent>
  </Sheet>;
}
