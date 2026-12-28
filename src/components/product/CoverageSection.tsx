import { officialOnly } from "@/lib/pdf-delivery";
import { officialPdfSource } from "@/lib/pdf-sources";
import * as React from "react";
import { ExternalLink, Eye } from "lucide-react";
import { motion } from "framer-motion";
import type { CoverageItem } from "@/types/insurance";
import SectionHeading, { EASE_OUT_EXPO } from "@/components/product/SectionHeading";
import CitationRef from "@/components/product/citation/CitationRef";
import type { CitationEntry } from "@/components/product/citation/citation-utils";
import type { CoverageSupplement } from "@/components/product/citation/clause-source";
import PdfViewerDrawer from "@/components/product/PdfViewerDrawer";
import { Link } from "react-router";
import { pendingEvidenceHref, sourceHref, sourceTarget } from "@/lib/pdf-evidence";
import type { scopePlanText } from "@/lib/plan-scope";
import { levelOf } from "@/lib/vhis-levels";
import { plainBenefitTiers } from "@/lib/explicit-benefit-tiers";
import { useProduct } from "@/providers/InsuranceDataProvider";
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
  const target = sourceTarget(sourceUrl, page);
  const official = officialOnly && target?.local ? officialPdfSource(page ? `${target.url}#page=${page}` : sourceUrl ?? target.url) : null;
  const externalHref = officialOnly && target?.local ? official?.url : href;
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

          {externalHref && <a
            href={externalHref}
            target={`doc_viewer_${(productId ?? "insurance").replace(/[^a-zA-Z0-9_-]/g, "_")}`}
            rel="noreferrer"
            className="inline-flex min-h-11 min-w-11 items-center justify-center text-ink-soft transition-colors hover:text-jade"
            title={official?.historical ? "在新分頁開啟官方歷史原檔" : "在新分頁獨立開啟"}
            aria-label={`${item}：在新分頁開啟${official?.historical ? "官方歷史原檔" : official?.sourcePageOnly ? "官方來源頁" : "來源"}`}
          >
            <ExternalLink size={12} className="shrink-0" />
          </a>}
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

type CoverageProps = {
  coverage: CoverageItem[];
  supplements?: ReadonlyMap<number, CoverageSupplement[]>;
  standardTable?: boolean;
  citationEntries?: CitationEntry[];
  productId?: string;
  scopedLimits?: readonly ReturnType<typeof scopePlanText>[];
  scopeName?: string;
};

type ActiveDoc = {
  isOpen: boolean;
  pdfUrl?: string;
  documentName?: string;
  page?: number | null;
  itemTitle?: string;
  limitText?: string;
  displayLimit?: string;
  quote?: string;
  coverageIndex?: number;
};

/** Opening a document should not rerender every coverage row in a large schedule. */
export default function CoverageSection(props: CoverageProps) {
  const [activeDoc, setActiveDoc] = React.useState<ActiveDoc>({ isOpen: false });
  return (
    <div>
      <CoverageList {...props} setActiveDoc={setActiveDoc} />
      <PdfViewerDrawer
        isOpen={activeDoc.isOpen}
        onClose={() => setActiveDoc((prev) => ({ ...prev, isOpen: false }))}
        pdfUrl={activeDoc.pdfUrl}
        documentName={activeDoc.documentName}
        page={activeDoc.page}
        itemTitle={activeDoc.itemTitle}
        limitText={activeDoc.limitText}
        displayLimit={activeDoc.displayLimit}
        scopeName={props.scopeName}
        quote={activeDoc.quote}
        coverageIndex={activeDoc.coverageIndex}
        productId={props.productId}
      />
    </div>
  );
}

const CoverageList = React.memo(function CoverageList({
  coverage, supplements, standardTable = false, citationEntries,
  productId, scopedLimits, scopeName, setActiveDoc,
}: CoverageProps & { setActiveDoc: (doc: ActiveDoc) => void }) {
  const product = useProduct(productId);
  const [level, setLevel] = React.useState("");
  const indices = new Map(coverage.map((claim, i) => [claim, i]));
  const applicable = scopedLimits ? coverage.filter((_, i) => scopedLimits[i]) : coverage;
  const levels = new Set(applicable.map(levelOf));
  const canFilter = levels.size > 1 && !levels.has(undefined);
  const selected = canFilter && levels.has(level) ? level : "";
  const visibleCoverage = selected ? applicable.filter(claim => levelOf(claim) === selected) : applicable;
  const [filter, setFilter] = React.useState("");
  const query = filter.trim().toLowerCase();
  const searchable = coverage.length > 60;
  const [showAll, setShowAll] = React.useState(false);
  const matches = query && searchable ? visibleCoverage.filter(c =>
    (c.item + " " + (scopedLimits ? scopedLimits[indices.get(c)!]?.text : c.limit)).toLowerCase().includes(query)
  ) : visibleCoverage;
  const compact = canFilter && !selected && !scopeName && !showAll && !standardTable && matches.length > 500;
  const displayed = compact ? matches.slice(0, 80) : matches;
  const ListItem = matches.length > 80 ? "li" : motion.li;
  const limitFor = (c: CoverageItem) =>
    scopedLimits ? scopedLimits[indices.get(c)!]?.text ?? "此級別未有可核對資料" : c.limit;

  const conditionLinks = (c: CoverageItem) => {
    const links = supplements?.get(indices.get(c)!);
    if (!links?.length) return null;
    const excluded = scopedLimits && /^(?:不適用|不承保|不受保|不包括)[。.]?$/.test(limitFor(c).trim());
    const external = links.filter(link => link.external);
    const supporting = !excluded && external.length > 0 ? (
        <details className="min-w-0 text-left text-sm font-normal text-ink-soft">
          <summary className="min-h-11 cursor-pointer py-3 font-bold text-jade">
            相關原文位置（{external.length}）
          </summary>
          <p>只核對到外部文字，未有站內高亮。{productId === "critical-illness-blue" && "疾病名稱只供查找，完整定義請看原文。"}</p>
          <ul className="divide-y divide-line">
            {external.map(link => (
              <li key={link.href}>
                <Link to={link.href} className="block min-h-11 break-words py-2 text-jade hover:underline">
                  {link.summary} · {link.page ? `第 ${link.page} 頁` : "外部網頁"}
                </Link>
              </li>
            ))}
          </ul>
        </details>
      ) : null;
    const local = links.filter(link => !link.external);
    const first = local[0];
    // Several distinct highlights can explain the same limit. Show its
    // description once, but keep every deep link and its physical page.
    if (!excluded && local.length > 1 && first?.summary.startsWith("條款對照：") &&
        local.every(link => link.summary === first.summary)) {
      return <>
        <div className="min-w-0 text-sm text-ink-soft">
          <p>{first.summary.split(" · ").at(-1)}</p>
          <div className="flex flex-wrap gap-x-3">
            {local.map((source, index) => (
              <Link key={source.href} to={source.href}
                aria-label={`${c.item}：原文 ${index + 1} · 第 ${source.page} 頁 · ${source.summary}`}
                title={source.summary}
                className="inline-flex min-h-11 items-center font-bold text-jade underline-offset-4 hover:underline">
                原文 {index + 1} · 第 {source.page} 頁
              </Link>
            ))}
          </div>
        </div>
        {supporting}
      </>;
    }
    return <>{local.map(source => {
      const schedule = source.summary.startsWith("級別對照：");
      // A tier may be explicitly excluded even though another tier has
      // conditions on another page. Keep the schedule showing both columns.
      if (!schedule && excluded) return null;
      const label = schedule ? "級別對照" : source.summary.startsWith("條款對照：") ?
        source.summary.split(" · ").at(-1) : "適用條件";
      return (
        <Link
          key={source.href}
          to={source.href}
          className="mr-3 inline-flex min-h-9 items-center text-sm font-bold text-jade underline-offset-4 hover:underline"
          aria-label={`${c.item}：${label}第 ${source.page} 頁 · ${source.summary}`}
          title={source.summary}
        >
          {label} · 第 {source.page} 頁
        </Link>
      );
    })}{supporting}</>;
  };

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
      coverageIndex: indices.get(c)!,
    });
  };

  return (
    <div>
      <SectionHeading
        index="01"
        title={scopeName ? `${scopeName.replace(/保障$/, "")}保障` : "保障一覽"}
        aside={citationEntries && <CitationRef entries={citationEntries} />}
      />
      <p className="mb-4 text-sm leading-relaxed text-ink-soft">
        {!coverage.length
          ? "未有可核實嘅保障項目。未列出唔代表受保或不保。"
          : scopeName
          ? "以下列出可確認適用於呢個計劃嘅保障。其他項目可返系列總覽，再核對官方條款。"
          : "系列摘要可同時列出多個計劃。各項適用級別及條件請按保單原文核對。"}
      </p>

      {canFilter && (
        <label className="mb-4 flex flex-wrap items-center gap-3 text-sm font-medium text-ink">
          按已有摘要嘅認可級別睇保障
          <select value={selected} onChange={event => { setLevel(event.target.value); setShowAll(false); }}
            className="min-h-11 min-w-0 max-w-full rounded-lg border border-line bg-paper px-3">
            <option value="">全部已列摘要嘅級別（{levels.size}）</option>
            {[...levels].map(cert => {
              const annual = applicable.find(c => c.item.includes("每年保障限額") && levelOf(c) === cert);
              const title = annual?.limit.split("：")[0].replace(/ [FS]\d{5}$/, "");
              const name = cert?.startsWith("F") ? annual?.limit.split("，")[1] : "";
              return <option value={cert} key={cert}>{[cert, title, name].filter(Boolean).join(" · ")}</option>;
            })}
          </select>
          <span role="status" className="text-ink-soft">{visibleCoverage.length} 項保障</span>
        </label>
      )}
      {canFilter && <p className="-mt-2 mb-4 text-sm text-ink-soft">
        呢個篩選只包括本頁已有保障摘要嘅認可級別，並非認可級別完整名單；其他級別請核對官方保障表。
      </p>}

      {searchable && (
        <label className="mb-4 flex flex-wrap items-center gap-3 text-sm text-ink">
          搜尋保障
          <input type="search" placeholder="保障項目、金額或認可編號" value={filter}
            className="min-h-11 min-w-0 flex-1 rounded-lg border border-line bg-paper px-3 sm:max-w-sm"
            onChange={event => { setFilter(event.target.value); setShowAll(false); }} />
          {query && <span role="status" className="text-ink-soft">找到 {matches.length} 項</span>}
        </label>
      )}

      {compact && <p className="mb-4 text-sm text-ink-soft">
        顯示首 {displayed.length} 項，共 {matches.length} 項。可選擇認可級別或搜尋全部保障。
      </p>}
      {query && searchable && !matches.length ? (
        <p className="py-3 text-sm text-ink-soft">搵唔到相符項目，試下其他字眼或清除搜尋。</p>
      ) : scopeName && visibleCoverage.length === 0 ? (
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
            {groupBenefitRows(matches).map((group) => (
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
                        {conditionLinks(c)}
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
          transition={{ staggerChildren: Math.min(0.05, 0.4 / Math.max(visibleCoverage.length, 1)) }}
          className="hairline-t"
        >
          {displayed.map((c, i) => {
            const effectiveLimit = limitFor(c);
            const levels = product && !levelOf(c) && plainBenefitTiers(product, effectiveLimit, Boolean(scopeName));

            return (
              <ListItem
                key={`${c.item}-${i}`}
                {...(ListItem === "li" ? {} : { variants: {
                  hidden: { opacity: 0, x: -16 },
                  show: { opacity: 1, x: 0, transition: { duration: 0.5, ease: EASE_OUT_EXPO } },
                } })}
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
                  {levels ? <dl className="w-full divide-y divide-line/60 text-[15px] leading-[1.7] text-ink-soft sm:min-w-64">
                    {levels.rows.map(({ label, value }) => (
                      <div key={label} className="flex flex-wrap justify-between gap-x-4 py-0.5">
                        <dt>{label}</dt>
                        <dd className="ml-auto text-right font-semibold tabular-nums">{value}</dd>
                      </div>
                    ))}
                  </dl> : <span className="text-[15px] leading-[1.7] text-ink-soft sm:text-right">{effectiveLimit}</span>}
                  {levels && levels.notes.map((note, index) =>
                    <p key={index} className="mt-1 text-sm leading-relaxed text-ink-soft sm:text-right">{note}</p>)}
                  {conditionLinks(c)}
                </div>
              </ListItem>
            );
          })}
        </motion.ul>
      )}
      {compact && <button type="button" className="mt-3 min-h-11 rounded-full border border-line px-4 text-sm font-bold text-jade hover:bg-jade-wash"
        onClick={() => setShowAll(true)}>顯示其餘 {matches.length - displayed.length} 項保障</button>}
      {standardTable && !scopeName && (
        <p className="mt-3 text-small text-ink-faint">
          自願醫保標準計劃須符合基本保障要求，個別計劃嘅額外保障、批註及保費可以不同。
        </p>
      )}

    </div>
  );
});
