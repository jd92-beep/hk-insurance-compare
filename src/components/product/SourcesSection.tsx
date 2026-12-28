import { archiveLandingPage } from "@/lib/issuer-page";
import { officialOnly } from "@/lib/pdf-delivery";
import { isHistoricalOriginal } from "@/lib/pdf-sources";
import { publicSourceLink } from "@/lib/public-source-link";
import { useInsuranceData } from "@/providers/InsuranceDataProvider";
import { productLifecycle } from "@/lib/product-lifecycle";
import { pendingIdentity } from "@/lib/product-availability";
import { Link } from "react-router";
import { motion } from "framer-motion";
import { ExternalLink, FileText } from "lucide-react";
import type { Product } from "@/types/insurance";
import SectionHeading, { EASE_OUT_EXPO } from "@/components/product/SectionHeading";
import { labelForSourceUrl } from "@/components/product/vhis-utils";
import { sourceHostLabel } from "@/lib/source-display";

function domainOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** URL 末段檔名（labelled 來源嘅小字補充） */
function fileNameOf(url: string): string {
  try {
    const path = new URL(url).pathname;
    const last = path.split("/").filter(Boolean).pop() ?? "";
    return decodeURIComponent(last);
  } catch {
    return "";
  }
}

/**
 * 資料來源：全部 source_urls + documents_found 文件 chips。
 * vhis.gov.hk 官方文件（條款及保障 PDF／標準保費表 PDF／認可名單／數據 CSV）
 * 用人性化標籤顯示；其他來源以託管者標籤及原文連結顯示。逐條引文出處喺 06「資料出處」。
 */
export default function SourcesSection({ product }: { product: Product }) {
  const { generatedAt } = useInsuranceData();
  const lifecycle = productLifecycle(product, generatedAt);
  const sources = (product.source_urls ?? []).filter(url => !officialOnly || !archiveLandingPage(url));
  const docs = product.documents_found ?? [];

  return (
    <div>
      <SectionHeading index="07" title="資料來源" />
      <div className="mb-5 rounded-xl border border-line bg-paper-2/50 p-4 text-sm text-ink-soft">
        <p>{lifecycle.lastVerifiedAt
          ? <>本產品資料覆核：<time dateTime={lifecycle.lastVerifiedAt}>{lifecycle.lastVerifiedAt}</time></>
          : <>資料快照：{generatedAt}</>} · 非即時更新，實際保費及保障以保險公司文件為準。</p>
        {lifecycle.status === "unverified" && (
          <p role="note" className="my-2 border-l-2 border-amber pl-3 text-ink">尚未完成逐項核實，請按所選計劃及版本核對保障、保費同適用條件。</p>
        )}
        <p>{lifecycle.statusLabel} · 文件版本：{lifecycle.sourceDocumentVersion || "未提供"}</p>
        {product.review_notes?.length ? <details className="mt-2">
          <summary className="cursor-pointer font-semibold text-ink">查看資料覆核說明</summary>
          {product.review_notes.map(note => <p className="mt-2" key={note}>{note}</p>)}
        </details> : null}
        <Link to={`/data-quality?product=${encodeURIComponent(product.id)}`} className="mt-2 inline-block text-jade underline">查看逐條證據狀態</Link>
      </div>
      {!pendingIdentity(product) && <Link to={`/documents?${new URLSearchParams({ product: product.id })}`} className="btn-ghost mb-5 min-h-11">到 PDF 中心逐條核對</Link>}
      <motion.ul
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: "-15% 0px" }}
        transition={{ staggerChildren: Math.min(0.06, 0.4 / Math.max(sources.length, 1)) }}
        className="hairline-t"
      >
        {sources.map((url) => {
          if (officialOnly && url.startsWith("/docs/brochures/")) {
            const mapped = publicSourceLink(url);
            return <motion.li key={url} className="hairline-b py-4 text-sm">
              {mapped ? <a href={mapped.url} target="_blank" rel="noopener noreferrer" className="font-bold text-jade underline">
                {mapped.historical ? "官方歷史原檔（非現售版本）" : mapped.sourcePageOnly ? "來源頁（文件版本請另核對）" : "已核對的文件來源"} ↗</a>
                : <Link to={`/documents?product=${encodeURIComponent(product.id)}`} className="font-bold text-jade underline">已收錄文件：查產品文件記錄</Link>}
            </motion.li>;
          }
          const hostLabel = sourceHostLabel(url);
          const labelled = hostLabel === "香港政府網站" ? labelForSourceUrl(url) : null;
          return (
            <motion.li
              key={url}
              variants={{
                hidden: { opacity: 0, x: -12 },
                show: { opacity: 1, x: 0, transition: { duration: 0.5, ease: EASE_OUT_EXPO } },
              }}
              className="hairline-b flex items-start gap-3 py-4"
            >
              {labelled ? (
                <span className="mt-[1px] flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-jade-wash text-jade">
                  <FileText size={15} aria-hidden="true" />
                </span>
              ) : (
                <span className="chip mt-[1px] shrink-0 bg-jade-wash font-bold text-jade">
                  {hostLabel}
                </span>
              )}
              <div className="min-w-0 flex-1">
                {labelled ? (
                  <>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group inline-flex items-center gap-1.5 font-sans text-[15.5px] font-bold text-ink transition-colors hover:text-jade"
                    >
                      {labelled.label}
                      <ExternalLink
                        size={13}
                        className="shrink-0 text-ink-faint transition-colors group-hover:text-jade"
                        aria-hidden="true"
                      />
                    </a>
                    <p className="mt-1 text-small text-ink-faint">
                      {labelled.hint && <>{labelled.hint}・</>}
                      <span className="font-grotesk">{domainOf(url)}</span>
                      {fileNameOf(url) && (
                        <span className="font-grotesk">／{fileNameOf(url)}</span>
                      )}
                    </p>
                  </>
                ) : (
                  <>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="break-all font-grotesk text-[14.5px] font-medium text-ink underline decoration-ink-faint underline-offset-4 transition-colors hover:text-red hover:decoration-red"
                    >
                      {url}
                    </a>
                    <p className="mt-1 text-small text-ink-faint">{isHistoricalOriginal(url) ? "官方歷史原檔（非現售版本） · " : ""}{domainOf(url)}</p>
                  </>
                )}
              </div>
              {!labelled && (
                <ExternalLink size={15} className="mt-1.5 shrink-0 text-ink-faint" aria-hidden="true" />
              )}
            </motion.li>
          );
        })}
      </motion.ul>

      {docs.length > 0 && (
        <div className="mt-5">
          <p className="mb-2 flex items-center gap-1.5 text-small font-bold text-ink">
            <FileText size={14} aria-hidden="true" />
            文件資料（{docs.length} 份）
          </p>
          <div className="flex flex-wrap gap-1.5">
            {docs.map((d) => (
              <span key={d} className="chip bg-paper-3 text-ink-soft">
                {d}
              </span>
            ))}
          </div>
        </div>
      )}

      {sources.length > 0 && <p className="mt-5 text-small text-ink-faint">
        連結將於新分頁開啟；發布或託管來源不代表內容、適用版本或承保條款已核實。請向保險公司核對。
      </p>}
    </div>
  );
}
