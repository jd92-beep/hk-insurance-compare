import * as React from "react";
import { ExternalLink, Eye } from "lucide-react";
import { motion } from "framer-motion";
import type { CoverageItem } from "@/types/insurance";
import SectionHeading, { EASE_OUT_EXPO } from "@/components/product/SectionHeading";
import CitationRef from "@/components/product/citation/CitationRef";
import type { CitationEntry } from "@/components/product/citation/citation-utils";
import PdfViewerDrawer from "@/components/product/PdfViewerDrawer";
import { Link } from "react-router";
import { pendingEvidenceHref, sourceHref } from "@/lib/pdf-evidence";
import type { scopePlanText } from "@/lib/plan-scope";
import { cn } from "@/lib/utils";

/** 標準計劃保障表分組：限額行置頂，靈活計劃級別排尾，其餘為基本保障 */
const LIMIT_ITEMS = new Set(["每年保障限額", "終身保障限額"]);
const FLEXI_ITEM = "靈活計劃保障級別";

function groupBenefitRows(coverage: CoverageItem[]): { label: string; rows: CoverageItem[] }[] {
  const limits = coverage.filter((c) => LIMIT_ITEMS.has(c.item));
  const flexi = coverage.filter((c) => c.item === FLEXI_ITEM);
  const basic = coverage.filter((c) => !LIMIT_ITEMS.has(c.item) && c.item !== FLEXI_ITEM);
  return [
    { label: "保障限額", rows: limits },
    { label: "基本保障", rows: basic },
    { label: "靈活計劃", rows: flexi },
  ].filter((g) => g.rows.length > 0);
}

/**
 * 保障項目標題渲染組件：
 * 支援點擊呼叫內置 PDF 閱讀抽屜，同時支援新分頁開啟與官方出處佐證。
 */
function CoverageItemTitle({
  item,
  headline = false,
  sourceUrl,
  documentName,
  page,
  textSizeClass = "text-[15px]",
  onPreviewDoc,
  productId,
}: {
  item: string;
  headline?: boolean;
  sourceUrl?: string;
  documentName?: string;
  page?: number | null;
  textSizeClass?: string;
  onPreviewDoc?: () => void;
  productId?: string;
}) {
  const href = sourceHref(sourceUrl, page);
  const hasDoc = Boolean(href && (documentName || page != null));

  return (
    <div className="flex flex-col items-start gap-1">
      {href ? (
        <div className="inline-flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onPreviewDoc}
            className={cn(
              "group/cov inline-flex items-center gap-1.5 text-left transition-colors duration-200 hover:text-jade hover:underline cursor-pointer",
              textSizeClass,
              headline ? "font-bold text-ink" : "font-medium text-ink"
            )}
            title={`點擊於內置抽屜查閱「${item}」官方條款`}
          >
            <span>{item}</span>
            <Eye
              size={14}
              className="shrink-0 text-jade/70 transition-transform duration-200 group-hover/cov:scale-110 group-hover/cov:text-jade"
              aria-hidden="true"
            />
          </button>

          <a
            href={href}
            target={`doc_viewer_${(productId ?? "insurance").replace(/[^a-zA-Z0-9_-]/g, "_")}`}
            rel="noreferrer"
            className="inline-flex min-h-11 min-w-11 items-center justify-center text-ink-soft transition-colors hover:text-jade"
            title="在新分頁獨立開啟"
            aria-label={`${item}：在新分頁開啟來源`}
          >
            <ExternalLink size={12} className="shrink-0" />
          </a>
        </div>
      ) : (
        <span
          className={cn(
            textSizeClass,
            headline ? "font-bold text-ink" : "font-medium text-ink"
          )}
        >
          {item}
        </span>
      )}
      {!href && productId && (
        <Link aria-label={`核對「${item}」嘅來源（待核對）`} className="text-sm text-jade underline"
          to={pendingEvidenceHref(productId, "coverage", item)}>來源待核對</Link>
      )}
      {hasDoc && (
        <span className="inline-flex items-center gap-1 text-[11px] font-normal leading-normal text-ink-faint">
          <span>
            資料來源：{documentName ?? "官方文件"}
            {page != null ? ` · 第 ${page} 頁` : ""}
          </span>
        </span>
      )}
    </div>
  );
}

/** Keep the recorded claim intact for its PDF evidence link. */
export default function CoverageSection({
  coverage,
  standardTable = false,
  citationEntries,
  productId,
  scopedLimits,
  scopeName,
}: {
  coverage: CoverageItem[];
  standardTable?: boolean;
  citationEntries?: CitationEntry[];
  productId?: string;
  scopedLimits?: readonly ReturnType<typeof scopePlanText>[];
  scopeName?: string;
}) {
  const [activeDoc, setActiveDoc] = React.useState<{
    isOpen: boolean;
    pdfUrl?: string;
    documentName?: string;
    page?: number | null;
    itemTitle?: string;
    limitText?: string;
    displayLimit?: string;
    quote?: string;
    coverageIndex?: number;
  }>({
    isOpen: false,
  });

  const visibleCoverage = scopedLimits ? coverage.filter((_, i) => scopedLimits[i]) : coverage;
  const limitFor = (c: CoverageItem) =>
    scopedLimits ? scopedLimits[coverage.indexOf(c)]?.text ?? "此級別未有可核對資料" : c.limit;

  const handleOpenDoc = (c: CoverageItem) => {
    if (!sourceHref(c.source_url, c.page)) return;
    setActiveDoc({
      isOpen: true,
      pdfUrl: c.source_url,
      documentName: c.document_name,
      page: c.page,
      itemTitle: c.item,
      limitText: c.limit,
      displayLimit: scopeName ? limitFor(c) : undefined,
      quote: c.quote,
      coverageIndex: coverage.indexOf(c),
    });
  };

  return (
    <div>
      <SectionHeading
        index="01"
        title={scopeName ? `${scopeName}保障` : "保障一覽"}
        aside={citationEntries && <CitationRef entries={citationEntries} />}
      />
      <p className="mb-4 text-sm leading-relaxed text-ink-soft">
        {scopeName
          ? "以下列出可確認適用於呢個計劃嘅保障。其他項目可返系列總覽，再核對官方條款。"
          : "系列摘要可同時列出多個計劃。各項適用級別及條件請按保單原文核對。"}
      </p>

      {scopeName && visibleCoverage.length === 0 ? (
        <p className="rounded-card border border-line bg-paper-2 p-4 text-ink-soft">
          暫未有可確認屬於呢個計劃嘅保障摘要。
        </p>
      ) : standardTable ? (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-18% 0px" }}
          transition={{ duration: 0.6, ease: EASE_OUT_EXPO }}
          className="overflow-hidden rounded-card border bg-paper shadow-card"
          style={{ borderColor: "var(--line)" }}
        >
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b" style={{ borderColor: "var(--line-strong)" }}>
                <th className="bg-paper-2 px-5 py-3 text-small font-bold text-ink-soft">
                  保障項目
                </th>
                <th className="bg-paper-2 px-5 py-3 text-right text-small font-bold text-ink-soft">
                  保障摘要
                </th>
              </tr>
            </thead>
            {groupBenefitRows(visibleCoverage).map((group) => (
              <tbody key={group.label}>
                <tr className="border-b" style={{ borderColor: "var(--line)" }}>
                  <td
                    colSpan={2}
                    className="bg-paper-2/60 px-5 pb-1.5 pt-3 text-[11px] font-bold tracking-[0.1em] text-ink-faint"
                  >
                    {group.label}
                  </td>
                </tr>
                {group.rows.map((c, i) => {
                  const headline = c.item === "每年保障限額";
                  const effectiveLimit = limitFor(c);

                  return (
                    <tr
                      key={`${c.item}-${i}`}
                      className={cn(
                        "border-b transition-colors duration-200 last:border-b-0",
                        headline ? "bg-jade-wash/60" : "hover:bg-paper-2",
                      )}
                      style={{ borderColor: "var(--line)" }}
                    >
                      <td
                        className={cn(
                          "px-5 py-3.5 align-top font-sans text-[15px] leading-[1.7]",
                          headline ? "font-bold text-ink" : "font-medium text-ink",
                        )}
                      >
                        <CoverageItemTitle
                          item={c.item}
                          headline={headline}
                          sourceUrl={c.source_url}
                          documentName={c.document_name}
                          page={c.page}
                          textSizeClass="text-[15px]"
                          onPreviewDoc={() => handleOpenDoc(c)}
                          productId={productId}
                        />
                      </td>
                      <td
                        className={cn(
                          "px-5 py-3.5 text-right align-top text-[15px] leading-[1.7]",
                          headline
                            ? "font-grotesk text-[16px] font-bold text-jade"
                            : "text-ink-soft",
                        )}
                      >
                        <div>{effectiveLimit}</div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            ))}
          </table>
        </motion.div>
      ) : (
        <motion.ul
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-18% 0px" }}
          transition={{ staggerChildren: 0.05 }}
          className="hairline-t"
        >
          {visibleCoverage.map((c, i) => {
            const effectiveLimit = limitFor(c);

            return (
              <motion.li
                key={`${c.item}-${i}`}
                variants={{
                  hidden: { opacity: 0, x: -16 },
                  show: { opacity: 1, x: 0, transition: { duration: 0.5, ease: EASE_OUT_EXPO } },
                }}
                className="hairline-b flex flex-col gap-1 px-2 py-4 transition-colors duration-300 hover:bg-paper-2 sm:flex-row sm:items-baseline sm:justify-between sm:gap-8"
              >
                <CoverageItemTitle
                  item={c.item}
                  sourceUrl={c.source_url}
                  documentName={c.document_name}
                  page={c.page}
                  textSizeClass="text-[16px]"
                  onPreviewDoc={() => handleOpenDoc(c)}
                  productId={productId}
                />
                <div className="flex flex-col sm:max-w-[60%] sm:shrink-0 sm:items-end">
                  <span
                    className="text-[15px] leading-[1.7] text-ink-soft sm:text-right"
                  >
                    {effectiveLimit}
                  </span>
                </div>
              </motion.li>
            );
          })}
        </motion.ul>
      )}
      {standardTable && !scopeName && (
        <p className="mt-3 text-small text-ink-faint">
          自願醫保標準計劃保障由政府劃一釐定，各認可產品基本保障完全相同。
        </p>
      )}

      {/* 內置官方 PDF 原生抽屜閱讀器 */}
      <PdfViewerDrawer
        isOpen={activeDoc.isOpen}
        onClose={() => setActiveDoc((prev) => ({ ...prev, isOpen: false }))}
        pdfUrl={activeDoc.pdfUrl}
        documentName={activeDoc.documentName}
        page={activeDoc.page}
        itemTitle={activeDoc.itemTitle}
        limitText={activeDoc.limitText}
        displayLimit={activeDoc.displayLimit}
        scopeName={scopeName}
        quote={activeDoc.quote}
        coverageIndex={activeDoc.coverageIndex}
        productId={productId}
      />
    </div>
  );
}
