import { officialOnly } from "@/lib/pdf-delivery";
import { officialPdfSource } from "@/lib/pdf-sources";
import { archiveLandingPage } from "@/lib/issuer-page";
import { lazy, Suspense, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router";
import { ExternalLink, FileText } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import PdfToolbar from "@/components/documents/PdfToolbar";
import { coverageSupplementLinks } from "./citation/clause-source";
import ExternalPageCue from "@/components/documents/ExternalPageCue";
import { evidenceEntries, evidenceHref, pendingEvidenceHref, sourceHref, sourceTarget } from "@/lib/pdf-evidence";
import { useProduct } from "@/providers/InsuranceDataProvider";
import { getLenis } from "@/lib/lenis";
import { captureDialogFocus, restoreDialogFocus, type DialogFocusOrigin } from "@/lib/dialog-focus";
const PdfEvidenceViewer = lazy(() => import("@/components/documents/PdfEvidenceViewer"));

export interface PdfViewerDrawerProps {
  isOpen: boolean; onClose: () => void; pdfUrl?: string; documentName?: string;
  page?: number | null; itemTitle?: string; limitText?: string; quote?: string; productId?: string; coverageIndex?: number;
  displayLimit?: string; scopeName?: string;
}
export default function PdfViewerDrawer({ isOpen, onClose, pdfUrl, documentName, page, itemTitle, limitText, quote, productId, coverageIndex, displayLimit, scopeName }: PdfViewerDrawerProps) {
  const focusOrigin = useRef<DialogFocusOrigin | null>(null);
  const product = useProduct(productId);
  const target = sourceTarget(pdfUrl, page);
  const official = target?.local ? officialPdfSource(page ? `${target.url}#page=${page}` : pdfUrl ?? target.url) : null;
  const href = officialOnly && target?.local ? official?.url : sourceHref(pdfUrl, page);
  const entries = useMemo(() => product ? evidenceEntries(product) : [], [product]);
  const entry = entries.find(row =>
    row.kind === "coverage" && row.index === coverageIndex && row.url === pdfUrl &&
    row.page === (page ?? null) && row.item === itemTitle && row.limit === limitText && row.quote === (quote ?? "")
  );
  const reviewSource = entry?.review?.source && sourceTarget(entry.review.source)?.local === false ? entry.review.source : undefined;
  const sameSource = !!reviewSource && !!href && reviewSource.split("#")[0] === href.split("#")[0];
  // Apply the same version and excerpt checks as the product and comparison
  // tables. A shared index alone is not evidence for a related clause.
  const supplements = useMemo(() => isOpen && product
    ? coverageSupplementLinks(product, entries) : null, [isOpen, product, entries]);
  const related = (entry && supplements?.get(entry.index)) ?? [];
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
      {target.local ? (officialOnly ? (official?.historical ? "開啟官方歷史原檔" : official?.sourcePageOnly ? "開啟官方來源頁" : "開啟官方原檔") : "開啟鏡像原檔") : "開啟來源網站"}<ExternalLink size={13} aria-hidden="true" />
    </a>}
    {officialOnly && target?.local && reviewSource && !archiveLandingPage(reviewSource) && !sameSource && <a className={actionClass} href={reviewSource} target="_blank" rel="noopener noreferrer">核對紀錄來源<ExternalLink size={13} aria-hidden="true" /></a>}
  </>;
  return <Sheet open={isOpen} onOpenChange={open => !open && onClose()}>
    <SheetContent side="right" closeLabel="關閉原文" closeClassName="right-1 top-1 inline-flex size-11 items-center justify-center"
      onOpenAutoFocus={() => { focusOrigin.current = captureDialogFocus(); }}
      onCloseAutoFocus={event => { event.preventDefault(); restoreDialogFocus(focusOrigin.current, event.target instanceof HTMLElement ? event.target : null); }}
      className="z-[90] flex h-full w-full flex-col gap-0 overflow-hidden bg-paper p-0 sm:max-w-3xl lg:max-w-5xl" data-lenis-prevent>
      <SheetHeader className="max-h-[48dvh] shrink-0 gap-1 overflow-y-auto border-b px-3 py-2 pr-14 text-left sm:px-4 sm:pr-14">
        <SheetTitle className="flex items-start gap-2 font-serif"><FileText size={18} className="mt-0.5 shrink-0" aria-hidden="true" />{documentName || "來源文件"}</SheetTitle>
        <SheetDescription className="text-sm leading-snug text-ink-soft">{summary || "查閱原文及適用保障。"}</SheetDescription>
        {entry?.review && <details className="text-xs text-ink-soft">
          <summary className="w-fit cursor-pointer text-jade">核對範圍</summary>
          <p className="pt-1">{entry.review.scope}</p>
        </details>}
        {product && related.length > 0 && (
          <details className="text-xs" open={related.length <= 3}>
            <summary className="w-fit cursor-pointer py-1 font-bold text-jade">相關條款及定義（{related.length}）</summary>
            <ul aria-label="同一保障其他原文" className="max-h-36 space-y-1 overflow-auto">
              {related.map(row => <li key={row.href}><Link className="inline-block py-1 text-jade underline"
                to={row.href} onClick={onClose}>{row.summary}{row.page ? " · p." + row.page : " · 外部網頁"}</Link></li>)}
            </ul>
          </details>
        )}
      </SheetHeader>
      {!target?.local && <PdfToolbar actions={actions} />}
      {!target ? <p role="alert" className="p-6">來源連結無效或不安全，未有載入。</p> : target.local ?
        <Suspense fallback={<><PdfToolbar actions={actions} /><p role="status" className="p-6">正在載入 PDF 閱讀器…</p></>}><PdfEvidenceViewer url={target.url} page={target.page} quote={quote} highlightVerified={!!entry?.review}
          toolbarActions={actions} officialOnly={officialOnly} officialUrl={official?.url ?? reviewSource}
          sourcePageOnly={official?.sourcePageOnly ?? true} showOfficialLink={!(href || reviewSource)}
          coverageHeading={entry ? { label: entry.item, reviewedText: entry.review?.coverage_heading } : undefined}
          highlightSegments={entry?.review?.premium_cells ?? entry?.review?.highlight_segments} scanRegions={entry?.review?.scan_regions} selectionKey={entry?.fingerprint} /></Suspense> :
        <div className="space-y-4 overflow-auto p-6 text-ink-soft">
          <p>呢個來源未有站內 PDF，未能自動高亮。請用上方連結核對原文。</p>
          <ExternalPageCue entry={entry} key={entry?.fingerprint} availability={product?.record_status} />
        </div>}
    </SheetContent>
  </Sheet>;
}
