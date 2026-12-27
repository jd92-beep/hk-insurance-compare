import { publicSourceLink } from "@/lib/public-source-link";
import { officialOnly } from "@/lib/pdf-delivery";
import { officialPdfSource } from "@/lib/pdf-sources";
import MatchRank from "@/components/category/MatchRank";
import ProductRecordState from "@/components/ProductRecordState";
import { recordStateLabel } from "@/lib/record-state-label";
import type { CategoryRank } from "@/lib/category-ranking";
import { coverageRows, documentCount, nextOrder, orderProducts, premiumExamples, premiumLabel, tableColumns, type ColumnOrder } from "@/lib/catalogue-sort";
import { deriveCardSellingPoints, pendingIdentity } from "@/lib/product-card-data";
import { getInsurerColor } from "@/lib/insurer-colors";
import type { HomeRankedProduct } from "@/lib/homeRanking";
import { HomeRankingCard } from "@/components/HomeRanking";
import { PriorityCardRows } from "@/components/TravelPriorityResults";
import type { Priorities } from "@/lib/travel-priorities";
import VerifiedPromotion from "@/components/VerifiedPromotion";
import { canOfferComparison, purchaseUrl } from "@/lib/product-availability";
import { Fragment, useState, type MouseEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpDown, ArrowUp, ArrowDown, Check,
  ChevronDown,
  ExternalLink,
  FileText,
  Plus,
} from "lucide-react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import type { CoverageItem, Product } from "@/types/insurance";
import type { FeatureMatchResult } from "@/lib/feature-filters";
import PdfViewerDrawer from "@/components/product/PdfViewerDrawer";
import { evidenceHref, sourceHref, sourceTarget } from "@/lib/pdf-evidence";
import { useCompare } from "@/providers/CompareProvider";
import { cn } from "@/lib/utils";

/** 表格「重點保障」欄：按類別關鍵字揀 coverage 項目，唔夠就用順序補夠 2 項 */
export function pickKeyCoverage(coverage: CoverageItem[], keywords: string[]): CoverageItem[] {
  const picked: CoverageItem[] = [];
  const used = new Set<CoverageItem>();
  for (const kw of keywords) {
    const hit = coverage.find((c) => !used.has(c) && (c.item.includes(kw) || c.limit.includes(kw)));
    if (hit) {
      picked.push(hit);
      used.add(hit);
    }
    if (picked.length >= 2) break;
  }
  for (const c of coverage) {
    if (picked.length >= 2) break;
    if (!used.has(c)) picked.push(c);
  }
  return picked;
}

/** 表格細項條款組件：支援點擊直達官方 PDF 頁碼與原文佐證 */
function TableCoverageItem({
  item,
  productId,
  color,
  onOpenDoc,
}: {
  item: CoverageItem;
  productId: string;
  color: string;
  onOpenDoc: (c: CoverageItem, productId: string) => void;
}) {
  const href = sourceHref(item.source_url, item.page);
  const target = sourceTarget(item.source_url, item.page);
  const official = officialOnly && target?.local ? officialPdfSource(item.page ? `${target.url}#page=${item.page}` : item.source_url ?? target.url) : null;
  const externalHref = officialOnly && target?.local ? official?.url : href;
  const pageText = item.page != null ? `P.${item.page}` : null;

  return (
    <li className="group/cov flex items-start gap-2 text-base leading-[1.65]">
      <span
        className="mt-[8px] h-1.5 w-1.5 shrink-0 rounded-full transition-transform group-hover/cov:scale-125"
        style={{ background: color }}
      />
      <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
        {href ? (
          <div className="inline-flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenDoc(item, productId);
              }}
              className="inline-flex items-center gap-1 text-left font-semibold text-ink transition-colors duration-200 hover:text-jade hover:underline cursor-pointer"
              title={`點擊於內置抽屜查閱「${item.item}」官方條款${
                item.document_name ? `（${item.document_name}${item.page ? ` · 第 ${item.page} 頁` : ""}）` : ""
              }`}
            >
              <span>{item.item}</span>
              <FileText
                size={12}
                className="shrink-0 text-jade/70 transition-transform duration-200 group-hover/cov:scale-110 group-hover/cov:text-jade"
                aria-hidden="true"
              />
            </button>
            {pageText && (
              <span className="rounded bg-paper-3 px-1.5 py-0.5 text-[10px] font-mono font-medium text-ink-faint">
                {pageText}
              </span>
            )}
            {externalHref && <a
              href={externalHref}
              target={`doc_viewer_${productId.replace(/[^a-zA-Z0-9_-]/g, "_")}`}
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="text-ink-faint transition-colors duration-200 hover:text-jade"
              aria-label={item.item + (official?.historical ? "：在新分頁開啟官方歷史原檔" : official?.sourcePageOnly ? "：在新分頁開啟官方來源頁" : "：在新分頁開啟來源")}
            >
              <ExternalLink size={11} className="shrink-0" />
            </a>}
          </div>
        ) : (
          <span className="font-medium text-ink">{item.item}</span>
        )}
        <span className="block w-full whitespace-normal break-words text-ink-soft">{item.limit}</span>
      </div>
    </li>
  );
}

/** 展開行：已收錄保障摘要 + 主要條款 + 前往產品頁 */
function ExpandedRow({
  product,
  color,
  colSpan,
  onOpenDoc,
}: {
  product: Product;
  color: string;
  colSpan: number;
  onOpenDoc: (c: CoverageItem, productId: string) => void;
}) {
  const coverage = coverageRows(product);
  const terms = product.key_terms ?? [];
  const detailSource = publicSourceLink(product.source_urls?.[0]);
  return (
    <tr className="border-b" style={{ borderColor: "var(--line)" }}>
      <td colSpan={colSpan} className="bg-paper-2/60 px-5 py-0">
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="overflow-hidden"
        >
          <div className="grid grid-cols-1 gap-6 py-5 fold:grid-cols-2">
            <div className="col-span-full"><VerifiedPromotion product={product} /></div>
            <div>
              <p className="mb-2.5 text-base font-bold text-ink">
                已收錄保障摘要
                <span className="ml-2 font-grotesk font-medium text-ink-faint">
                  {coverage.length} 項
                </span>
              </p>
              {coverage.length === 0 ? (
                <p className="text-base text-ink-faint">本站未逐項整理，請核對來源。</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {coverage.map((c) => (
                    <TableCoverageItem
                      key={c.item}
                      item={c}
                      productId={product.id}
                      color={color}
                      onOpenDoc={onOpenDoc}
                    />
                  ))}
                </ul>
              )}
            </div>
            <div className="flex flex-col">
              <p className="mb-2.5 text-base font-bold text-ink">主要條款</p>
              {terms.length === 0 ? (
                <p className="text-base text-ink-faint">—</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {terms.map((t, i) => (
                    <li key={i} className="flex gap-2 text-base leading-[1.65] text-ink-soft">
                      <span className="mt-[8px] h-1 w-1 shrink-0 rounded-full bg-ink-faint" />
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <Link
                  to={`/product/${product.id}`}
                  className="inline-flex items-center gap-1.5 rounded-[8px] bg-ink px-4 py-2 text-base font-bold text-paper transition-colors hover:bg-red"
                >
                  睇完整產品檔案
                  <ExternalLink size={13} />
                </Link>
                {detailSource && (
                  <a
                    href={detailSource.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center gap-1 text-base font-medium text-jade hover:underline"
                  >
                    {detailSource.historical ? "官方歷史原檔" : detailSource.sourcePageOnly ? "官方來源頁" : "資料來源"}
                    <ExternalLink size={12} />
                  </a>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      </td>
    </tr>
  );
}

/**
 * 類別比較表（category.md S3A）
 * 表頭 sticky 喺篩選列之下（頁面級 sticky，唔經 overflow 容器）；
 * 點擊行展開全部保障詳情，保費／保額永遠完整顯示唔截斷。
 */
export default function ProductTable({
  priorities,
  products,
  color,
  coverageKeywords,
  productMatchMap,
  homeRanks,
  matchRanks,
}: {
  priorities?: Priorities;
  products: Product[];
  color: string;
  coverageKeywords: string[];
  matchRanks?: Map<string, CategoryRank>;
  homeRanks?: Map<string, HomeRankedProduct>;
  productMatchMap?: Map<string, FeatureMatchResult>;
}) {
  const navigate = useNavigate();
  const compare = useCompare();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // 內置 PDF 抽屜閱讀器狀態（支援同份文件無感跳頁與新分頁獨立開啟）
  const [activeDoc, setActiveDoc] = useState<{
    isOpen: boolean;
    pdfUrl?: string;
    documentName?: string;
    page?: number | null;
    itemTitle?: string;
    limitText?: string;
    quote?: string;
    productId?: string;
    coverageIndex?: number;
  }>({
    isOpen: false,
  });

  const handleOpenDoc = (c: CoverageItem, productId: string) => {
    if (!sourceHref(c.source_url, c.page)) return;
    const coverageIndex = products.find(product => product.id === productId)?.coverage.indexOf(c);
    setActiveDoc({
      isOpen: true,
      pdfUrl: c.source_url,
      documentName: c.document_name,
      page: c.page,
      itemTitle: c.item,
      limitText: c.limit,
      quote: c.quote,
      productId,
      coverageIndex,
    });
  };

  const handleCompare = (e: MouseEvent, id: string) => {
    e.stopPropagation();
    if (!compare.has(id) && compare.isFull) {
      toast.error("⚖️ 比較車最多 3 份。請先移除一份，再加入新產品。", {
        position: "top-center",
        duration: 5000,
        style: { fontSize: "14px", fontWeight: 700, padding: "14px 18px" },
      });
      return;
    }
    compare.toggle(id);
  };

  const toggleRow = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  const COL_SPAN = tableColumns.length;
  const [order, setOrder] = useState<ColumnOrder>(null);
  const ordered = orderProducts(products, order, id => compare.has(id));
  const basis = tableColumns.find(([key]) => key === order?.key)?.[2];

  const thBase =
    "bg-paper/95 backdrop-blur-md px-2 py-1.5 text-left text-sm font-bold text-ink-soft border-b border-line-strong [box-shadow:inset_0_-1px_0_var(--line-strong)]";

  return (
    <div
      role="region" tabIndex={0} aria-label="可排序產品比較表，窄螢幕可橫向捲動"
      className="rounded-card border bg-paper shadow-card max-xl:overflow-x-auto"
      style={{ borderColor: "var(--line)" }}
    >
      <table className="w-full border-collapse text-left text-base leading-[1.55] min-w-[1060px]">
        <caption className="p-4 text-left text-base leading-relaxed text-ink-soft"><span aria-live="polite">{order ? `按${basis}排列 · ${order.direction === "ascending" ? "升序" : "降序"}。再按表頭可反向或還原。` : "按表頭排序，再按可反向或還原。"}</span> 項數只計已收錄資料，唔代表保障多寡。</caption>
        <thead className="sticky top-0 z-20 xl:top-16">
          <tr className="border-b" style={{ borderColor: "var(--line-strong)" }}>
            {tableColumns.map(([key, label, by, width]) => {
              const direction = order?.key === key ? order.direction : undefined;
              const Icon = direction === "ascending" ? ArrowUp : direction === "descending" ? ArrowDown : ArrowUpDown;
              const next = nextOrder(order, key);
              const hint = next ? "按" + by + (next.direction === "ascending" ? "升序" : "降序") : "還原預設次序";
              return <th key={key} scope="col" aria-sort={direction} className={thBase} style={{ width }}>
                <button type="button" title={hint} aria-label={label + "：" + hint}
                  onClick={() => setOrder(next)}
                  className={cn("inline-flex min-h-10 items-center gap-1 whitespace-nowrap rounded-lg px-1 hover:bg-paper-2", direction && "bg-jade-wash text-jade")}>
                  {label}<Icon size={15} aria-hidden="true" />
                </button>
              </th>;
            })}
          </tr>
        </thead>
        <tbody>
          {ordered.map((p, i) => {
            const inTray = compare.has(p.id);
            const expanded = expandedId === p.id;
            const coverage = coverageRows(p);
            const keyCoverage = pickKeyCoverage(coverage, coverageKeywords);
            const point = keyCoverage.length ? null : deriveCardSellingPoints(p)[0];
            const homeRank = homeRanks?.get(p.id);
            const matchRank = matchRanks?.get(p.id);
            const tiers = p.plan_tiers ?? [];
            const sourceUrl = publicSourceLink(p.source_urls?.[0])?.url;
            const match = productMatchMap?.get(p.id);
            const enterDelay = i < 9 ? i * 0.05 : 0;
            return (
              <Fragment key={p.id}>
                <motion.tr
                  className={cn(
                    "group border-b transition-colors duration-200 hover:bg-paper-2",
                    expanded && "bg-paper-2/70",
                  )}
                  style={{ borderColor: "var(--line)" }}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: enterDelay }}
                >
                  {/* 保險公司 / 產品 */}
                  <td className="relative px-5 py-4 align-top">
                    <span
                      className="pointer-events-none absolute left-0 top-0 h-full w-[3px] "
                      style={{ background: getInsurerColor(p.insurer) }}
                      aria-hidden="true"
                    />
                    <span className="block text-base">
                      <span className="font-grotesk font-bold text-ink">{p.insurer}</span>
                      <span className="ml-1.5 text-ink-soft">{p.insurer_zh}</span>
                    </span>
                    <span className="mt-0.5 flex items-start gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/product/${p.id}`);
                        }}
                        className="text-left font-sans font-medium leading-snug text-ink underline-offset-2 transition-colors hover:text-red hover:underline"
                      >
                        {p.product_name_zh || p.product_name}
                      </button>
                    </span>
                    {recordStateLabel(p) && <span className="mt-1 block"><ProductRecordState product={p} /></span>}
                    {tiers.some(t => /只供(?:現有保單)?續保/.test(t) && !/歲[^；。]{0,12}只供(?:現有保單)?續保/.test(t)) && <p className="mt-1 text-xs font-semibold leading-normal text-ink-soft">有計劃或級別只供現有保單續保，請核對所選級別。</p>}
                    {matchRank && <MatchRank result={matchRank} />}
                    {!matchRank && match && match.totalSelected > 0 && <p className="mt-2 text-sm text-ink-soft">摘要對照 {match.matchedCount}/{match.totalSelected} · 仍要核對原文</p>}
                    {homeRank && <HomeRankingCard result={homeRank} showBadge />}
                    <VerifiedPromotion product={p} />
                    <button type="button" aria-expanded={expanded} onClick={() => toggleRow(p.id)} className="min-h-11 mt-1.5 inline-flex items-center gap-1 text-base font-medium text-ink-faint transition-colors group-hover:text-ink-soft">
                      <ChevronDown
                        size={13}
                        className={cn("transition-transform duration-300", expanded && "rotate-180")}
                      />
                      {expanded ? "收合詳情" : "展開保障詳情"}
                    </button>
                  </td>

                  <td className="px-4 py-4 align-top">
                    <p className="font-semibold text-ink">{premiumLabel(p)}</p>
                    <p className="mt-1 text-sm leading-relaxed text-ink-soft">{pendingIdentity(p) ? "產品身份待核，暫不列出報價。" : "唔同年齡／計劃／保障期，唔可直接比價。"}</p>
                    {!pendingIdentity(p) && <details className="mt-2" onClick={(event) => event.stopPropagation()}>
                      <summary className="min-h-11 cursor-pointer content-center text-sm font-semibold text-jade">查看保費資料快照</summary>
                      <p className="mt-2 whitespace-normal break-words text-sm leading-relaxed text-ink-soft">{p.premium_range}</p>
                      {premiumExamples(p).map(example => (
                        <p key={example.index} className="mt-2 text-sm text-ink-soft">
                          {example.item} <a href={officialOnly ? evidenceHref(p.id, example) : example.url} target="_blank" rel="noreferrer" className="text-jade underline">原文 ↗</a>
                        </p>
                      ))}
                    </details>}
                  </td>

                  {/* 計劃層級 */}
                  <td className="px-4 py-4 align-top">
                    <div className="flex flex-wrap gap-1.5">
                      {!tiers.length && "待核對"}
                      {tiers.slice(0, 2).map((t) => (
                        <span key={t} className="chip bg-paper-3 text-ink-soft">
                          {t}
                        </span>
                      ))}
                      {tiers.length > 2 && (
                        <span
                          className="chip bg-paper-3 font-grotesk text-ink-faint"
                          title={tiers.join("／")}
                        >
                          +{tiers.length - 2}
                        </span>
                      )}
                    </div>
                  </td>

                  {/* 重點保障（保額完整顯示） */}
                  <td className="px-4 py-4 align-top">
                    {point && <p><strong>{point.label}</strong> · {point.text} {point.source && <a className="text-jade underline" href={point.evidenceLink ?? publicSourceLink(point.source)?.url ?? `/documents?product=${encodeURIComponent(p.id)}`} target="_blank" rel="noreferrer">原文 ↗</a>}</p>}
                    {!point && !keyCoverage.length && "未有可核對嘅保障摘要"}
                    <PriorityCardRows product={p} priorities={priorities} />
                    <ul className="flex flex-col gap-1.5">
                      {keyCoverage.map((c) => (
                        <TableCoverageItem
                          key={c.item}
                          item={c}
                          productId={p.id}
                          color={color}
                          onOpenDoc={handleOpenDoc}
                        />
                      ))}
                    </ul>
                    {coverage.length > keyCoverage.length && (
                      <span className="mt-1.5 block text-[12px] text-ink-faint">
                        另有 {coverage.length - keyCoverage.length} 項，可展開詳情
                      </span>
                    )}
                  </td>

                  {/* 主要條款 */}
                  <td className="px-4 py-4 align-top text-ink-soft">
                    {p.exclusions?.[0] || "未提供（唔等於全部受保）"}<Link to={`/product/${p.id}`} className="mt-2 flex min-h-11 items-center text-jade underline">睇完整限制</Link>
                  </td>

                  {/* 文件 / 來源 */}
                  <td className="px-4 py-4 align-top">
                    <div className="flex flex-col items-start gap-2">
                      <span
                        className="inline-flex items-center gap-1.5 whitespace-nowrap text-base text-ink-faint"
                        title="已收錄嘅獨立 PDF 原檔數量，唔代表已核實"
                      >
                        <FileText size={13} />
                        {documentCount(p)} 份 PDF
                      </span>
                      {p.plan_official_urls ? (
                        <Link to={"/product/" + p.id + "#pd-tiers"} onClick={e => e.stopPropagation()}
                          className="inline-flex min-h-11 items-center text-jade underline">
                          分計劃睇官網
                        </Link>
                      ) : sourceUrl && (
                        <a
                          href={sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex min-h-11 items-center gap-1 text-base font-medium text-jade transition-colors hover:underline"
                        >
                          官方來源
                          <ExternalLink size={12} />
                        </a>
                      )}
                      {!p.plan_official_urls && purchaseUrl(p) && (
                        <a
                          href={purchaseUrl(p)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 rounded bg-red text-paper hover:bg-red/90 px-2 py-0.5 text-sm font-bold min-h-11 shadow-2xs active:scale-95 transition-all"
                          title="查看官方計劃及查詢途徑"
                        >
                          <span>官網資料及查詢</span>
                          <ExternalLink size={10} />
                        </a>
                      )}
                    </div>
                  </td>

                  {/* 比較 */}
                  <td className="px-4 py-4 text-center align-top">
                    {inTray || canOfferComparison(p) ? <button
                      type="button"
                      onClick={(e) => handleCompare(e, p.id)}
                      aria-pressed={inTray}
                      aria-label={inTray ? "移出比較" : "加入比較"}
                      className={cn(
                        "inline-flex h-12 w-12 items-center justify-center rounded-[8px] border transition-all duration-300",
                        inTray
                          ? "border-jade bg-jade-wash text-jade"
                          : "text-ink-soft hover:border-red hover:bg-red hover:text-paper",
                      )}
                      style={!inTray ? { borderColor: "var(--line-strong)" } : undefined}
                    >
                      {inTray ? <Check size={15} /> : <Plus size={15} />}
                    </button> : <span className="text-sm text-ink-soft">僅供查核</span>}
                  </td>
                </motion.tr>
                <AnimatePresence initial={false}>
                  {expanded && (
                    <ExpandedRow
                      key={`${p.id}-expanded`}
                      product={p}
                      color={color}
                      colSpan={COL_SPAN}
                      onOpenDoc={handleOpenDoc}
                    />
                  )}
                </AnimatePresence>
              </Fragment>
            );
          })}
        </tbody>
      </table>

      {/* 內置官方 PDF 原生抽屜閱讀器 */}
      <PdfViewerDrawer
        isOpen={activeDoc.isOpen}
        onClose={() => setActiveDoc((prev) => ({ ...prev, isOpen: false }))}
        pdfUrl={activeDoc.pdfUrl}
        documentName={activeDoc.documentName}
        page={activeDoc.page}
        itemTitle={activeDoc.itemTitle}
        limitText={activeDoc.limitText}
        quote={activeDoc.quote}
        productId={activeDoc.productId}
        coverageIndex={activeDoc.coverageIndex}
      />
    </div>
  );
}
