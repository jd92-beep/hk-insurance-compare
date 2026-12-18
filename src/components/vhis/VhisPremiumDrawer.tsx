import { lazy, Suspense, useCallback, useEffect } from "react";
import { ExternalLink, FileText } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import PdfToolbar from "@/components/documents/PdfToolbar";
import { sourceHref, sourceTarget } from "@/lib/pdf-evidence";
import { getLenis } from "@/lib/lenis";

const PdfEvidenceViewer = lazy(() => import("@/components/documents/PdfEvidenceViewer"));
const PREVIEW_BYTE_LIMIT = 16 * 1024 * 1024;

export interface VhisPremiumSource {
  url: string;
  name: string;
  cert: string;
  registryUrl: string;
}

export default function VhisPremiumDrawer({ source, onClose, restoreFocus }: {
  source: VhisPremiumSource | null;
  onClose: () => void;
  restoreFocus: () => void;
}) {
  const href = sourceHref(source?.url);
  const target = sourceTarget(source?.url);
  const registryPreview = target && source?.url === source?.registryUrl && !target.local &&
    new URL(target.url).origin === "https://www.vhis.gov.hk" &&
    /\.pdf$/i.test(new URL(target.url).pathname);
  const proxyUrl = registryPreview && source ? `/api/vhis-premium/${encodeURIComponent(source.cert)}` : null;
  const previewUrl = target?.local ? target.url : proxyUrl;

  const loadLivePdf = useCallback(async (signal: AbortSignal) => {
    if (!proxyUrl) throw new Error("呢個來源未有站內 PDF 預覽。");
    const response = await fetch(proxyUrl, { signal, mode: "same-origin", credentials: "omit", redirect: "error" });
    if (!response.ok || response.headers.get("content-type")?.split(";")[0] !== "application/pdf" ||
        Number(response.headers.get("content-length")) > PREVIEW_BYTE_LIMIT) {
      throw new Error("暫時未能載入官方保費表。請用上方連結開啟官方原檔。");
    }
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.byteLength > PREVIEW_BYTE_LIMIT || new TextDecoder().decode(bytes.subarray(0, 5)) !== "%PDF-") {
      throw new Error("未能讀取 PDF 格式。請用上方連結開啟官方原檔。");
    }
    return bytes;
  }, [proxyUrl]);

  const open = source !== null;
  useEffect(() => {
    if (!open) return;
    const lenis = getLenis();
    const wasStopped = lenis?.isStopped;
    lenis?.stop();
    return () => { if (!wasStopped) lenis?.start(); };
  }, [open]);

  const actions = href ? (
    <a href={href} target="_blank" rel="noopener noreferrer"
      className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-jade hover:bg-paper-2">
      開啟官方原檔 <ExternalLink size={13} aria-hidden="true" />
      <span className="sr-only">（新分頁）</span>
    </a>
  ) : undefined;

  return (
    <Sheet open={open} onOpenChange={next => { if (!next) onClose(); }}>
      <SheetContent side="right" className="z-[90] flex h-full w-full flex-col gap-0 overflow-hidden bg-paper p-0 sm:max-w-3xl lg:max-w-5xl" data-lenis-prevent
        onCloseAutoFocus={event => { event.preventDefault(); restoreFocus(); }}>
        <SheetHeader className="shrink-0 gap-1 border-b px-3 py-2 pr-10 text-left sm:px-4 sm:pr-12">
          <SheetTitle className="flex items-start gap-2 font-serif"><FileText size={18} className="mt-0.5 shrink-0" aria-hidden="true" />官方保費表</SheetTitle>
          <SheetDescription className="text-sm leading-snug text-ink-soft">{source?.name} · {source?.cert}</SheetDescription>
        </SheetHeader>
        {previewUrl ? (
          <Suspense fallback={<><PdfToolbar actions={actions} /><p role="status" className="p-6">正在載入 PDF 閱讀器…</p></>}>
            <PdfEvidenceViewer url={previewUrl} page={target?.page ?? 1} documentMode
              loadPdfBytes={proxyUrl ? loadLivePdf : undefined} toolbarActions={actions} />
          </Suspense>
        ) : (
          <>
            {actions && <PdfToolbar actions={actions} />}
            <p role="status" className="p-6 text-ink-soft">
              {href ? "呢個來源未有站內 PDF 預覽。請用上方連結核對官方原檔。" : "未有有效嘅官方來源連結，未能預覽。"}
            </p>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
