import { publicSourceLink } from "@/lib/public-source-link";
import { PriorityCardRows } from "@/components/TravelPriorityResults";
import type { Priorities } from "@/lib/travel-priorities";
import { lazy, Suspense, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import { Check, ExternalLink, Heart, Plus } from "lucide-react";
import type { FlatProductItem } from "@/lib/price-sorting";
import { canOfferComparison, isReferenceOnlyProduct, pendingIdentity, pendingPremium, purchaseUrl, withPlanDestination } from "@/lib/product-availability";
import { useCompare } from "@/providers/CompareProvider";
import { useFavorites } from "@/providers/FavoritesProvider";
import { toastCompareToggle, toastFavoriteToggle } from "@/lib/ui-feedback";
import { getInsurerColor } from "@/lib/insurer-colors";
import { handleCardClickNavigation } from "@/lib/card-navigation";
import { comparableTiers, scopePlanText } from "@/lib/plan-scope";
import { deriveCardSellingPoints } from "@/lib/product-card-data";
import { usePolicyDate } from "@/hooks/use-policy-calendar";
import { premiumExamples } from "@/lib/premium-sample";
import Card3DGem from "@/components/fx/Card3DGem";
import TiltCard from "@/components/fx/TiltCard";
import { cn } from "@/lib/utils";

const PricedVhisEvidence = lazy(() => import("./PricedVhisEvidence"));
const PremiumExample = lazy(() => import("@/components/premium/PremiumExample"));

/** Never present another tier’s amount as the benefit of the priced tier. */
function PriceCardPoint({ item }: { item: FlatProductItem }) {
  if (item.priceCertificate && item.priceSource) {
    return (
      <Suspense fallback={<p className="mt-2 text-sm text-ink-soft">載入此級別保障…</p>}>
        <PricedVhisEvidence key={item.priceCertificate} cert={item.priceCertificate}
          name={item.title} policy={item.pricePlanSource} tariff={item.priceSource} />
      </Suspense>
    );
  }
  return <ScopedCardPoint item={item} />;
}

function ScopedCardPoint({ item }: { item: FlatProductItem }) {
  const points = useMemo(() => deriveCardSellingPoints(item.product), [item.product]);
  const tiers = item.tier ? comparableTiers(item.product) : [];
  const tier = item.product.plan_tiers.length === 1 && tiers.length === 1 ? undefined : item.tier;
  const scoped = tier ? points.flatMap(point => {
    const value = scopePlanText(point.text, tier, tiers, point.label === "條款重點" ? "term" : "coverage");
    return value ? [{ ...point, text: value.text }] : [];
  }) : points;
  const point = scoped[0] ?? points[0];
  if (!point) return <p className="mt-2 text-sm text-ink-soft">未有可核對嘅保障摘要。</p>;
  return (
    <p className="mt-2 border-t border-dashed border-line pt-2 text-sm leading-relaxed text-ink-soft">
      {scoped.length === 0 && <span className="block font-semibold">系列例子 · 未確認適用於此級別</span>}
      <strong className="text-ink">{point.label}：</strong>{point.text}
      {point.source && <a href={point.evidenceLink ?? publicSourceLink(point.source)?.url ?? `/documents?product=${encodeURIComponent(item.product.id)}`} className="ml-1 inline-block text-jade underline" target="_blank" rel="noreferrer">原文 ↗</a>}
    </p>
  );
}

export function MinimalQuoteCard({ item, priorities }: { item: FlatProductItem; priorities?: Priorities }) {
  const navigate = useNavigate();
  const compare = useCompare();
  const selected = compare.has(item.product.id);
  const compareAction = selected || canOfferComparison(item.product);
  const { isFavorite, toggleFavorite } = useFavorites();
  const isFav = isFavorite(item.product.id);
  const buyUrl = purchaseUrl(withPlanDestination(item.product, item.tier?.code ?? item.tier?.fullName));
  const detailHref = `/product/${item.product.id}${item.tier ? `?tier=${item.tier.id}` : ""}`;
  const highlightColor = getInsurerColor(item.product.insurer || item.insurerZh);

  return (
    <article
      style={{ "--accent": highlightColor } as React.CSSProperties}
      className="card-accent relative flex flex-col justify-between overflow-hidden rounded-xl border border-line bg-paper-2/70 p-4 shadow-xs transition-all hover:border-line-strong hover:bg-paper cursor-pointer"
      aria-label={`${item.insurerZh} ${item.title}`}
      onClick={(e) => handleCardClickNavigation(e, detailHref, navigate)}
    >
      <div
        className="absolute top-0 left-0 right-0 h-1"
        style={{ backgroundColor: highlightColor }}
        aria-hidden="true"
      />
      <div>
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <p className="text-xs font-semibold text-ink-soft flex items-center gap-1.5">
            <span className="inline-block w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: highlightColor }} />
            {item.insurerZh} <span className="font-grotesk">{item.insurer}</span>
          </p>
          <div className="flex items-center gap-1.5">
            <span className="rounded bg-amber-wash px-2 py-0.5 text-[11px] font-bold text-amber">
              {isReferenceOnlyProduct(item.product) ? "歷史參考" :
                pendingIdentity(item.product) ? "產品身份待核" : pendingPremium(item.product) ? "保費待核" :
                item.product.record_status !== "active" ? "內容未核實，不作保費排序" :
                item.priceSource && item.priceDisplay.includes("/月") ? "月繳例子，不作年繳排序" :
                item.product.premium_available ? "公開保費不可直接比較" :
                item.product.quote_method === "adviser" ? "需個別報價" : "需向保險公司查詢"}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                e.preventDefault();
                toggleFavorite(item.product.id);
                toastFavoriteToggle(item.title, !isFav);
              }}
              aria-label={isFav ? `取消收藏 ${item.title}` : `加入我的最愛 ${item.title}`}
              title={isFav ? "已在我的最愛（點擊取消）" : "加入我的最愛"}
              className={cn(
                "flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-all",
                isFav
                  ? "border-red/40 bg-red-wash text-red"
                  : "border-line bg-paper text-ink-faint hover:border-line-strong hover:text-red"
              )}
            >
              <Heart size={13} className={cn(isFav && "fill-red text-red")} />
            </button>
          </div>
        </div>

        <h4 className="mt-2 text-base font-bold leading-snug text-ink truncate" title={item.title}>
          <Link to={detailHref} className="hover:text-jade hover:underline">
            {item.title}
          </Link>
        </h4>
        <PriorityCardRows product={item.product} priorities={priorities} tier={item.tier} />

        {!item.isQuoteOnly && (
          <p className="mt-2 break-words text-sm text-ink-soft">{item.priceDisplay}
            {item.priceSource && <> <a href={publicSourceLink(item.priceSource)?.url ?? `/documents?product=${encodeURIComponent(item.product.id)}`} className="font-bold text-jade underline" target="_blank" rel="noreferrer">官方保費表 ↗</a></>}
          </p>
        )}
        {item.isQuoteOnly && !item.tier && item.product.premium_available &&
          (item.product.quote_method === "adviser" || (item.product.record_status !== "active" && !isReferenceOnlyProduct(item.product) && !pendingIdentity(item.product) && !pendingPremium(item.product))) && (
          <p className="mt-2 break-words text-sm text-ink-soft">{item.product.premium_range}</p>
        )}
        <PriceCardPoint item={item} />
        {!item.priceCertificate && item.tier?.roomType && (
          <p className="mt-1 text-xs text-ink-faint">
            房型規格：{item.tier.roomType}
          </p>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-line/60 pt-3 text-xs">
        <Link
          to={detailHref}
          className="font-bold text-ink hover:text-jade transition-colors"
        >
          睇計劃詳情 →
        </Link>
        {compareAction && Boolean(priorities?.selected.length) && (
          <button type="button" aria-pressed={selected} disabled={!selected && compare.isFull}
            className="min-h-11 rounded-lg border border-line-strong px-2 font-bold text-ink disabled:opacity-50"
            onClick={() => {
              compare.toggle(item.product.id);
              toastCompareToggle(item.product.product_name_zh || item.product.product_name, !selected);
            }}>
            {item.tier ? (selected ? "已加入整款產品" : "比較整款產品") : (selected ? "已加入比較" : "加入比較")}
          </button>
        )}
        {item.product.plan_official_urls && !item.tier ? (
          <Link className="font-bold text-jade underline" to={detailHref + "#pd-tiers"}>分計劃睇官網</Link>
        ) : buyUrl && (
          <a
            href={buyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-bold text-red hover:underline"
          >
            <span>官網資料及查詢</span>
            <ExternalLink size={11} aria-hidden="true" />
          </a>
        )}
      </div>
    </article>
  );
}

/**
 * 具有明確保費參考的平鋪產品卡片
 */
export function FlatPriceCard({ item, priorities }: { item: FlatProductItem; priorities?: Priorities }) {
  const navigate = useNavigate();
  const compare = useCompare();
  const { isFavorite, toggleFavorite } = useFavorites();
  const selected = compare.has(item.product.id);
  const compareAction = selected || canOfferComparison(item.product);
  const isFav = isFavorite(item.product.id);
  const buyUrl = purchaseUrl(withPlanDestination(item.product, item.tier?.code ?? item.tier?.fullName));
  const detailHref = `/product/${item.product.id}${item.tier ? `?tier=${item.tier.id}` : ""}`;
  const highlightColor = getInsurerColor(item.product.insurer || item.insurerZh);
  const [showPremiumDetail, setShowPremiumDetail] = useState(false);

  const tiers = useMemo(() => item.tier ? comparableTiers(item.product) : [], [item.product, item.tier]);
  const scopedTier = item.product.plan_tiers.length === 1 && tiers.length === 1 ? undefined : item.tier;
  const premiumDetail = item.priceCertificate ? undefined : scopedTier
    ? scopePlanText(item.product.premium_range, scopedTier, tiers, "premium")?.text
    : item.product.premium_range;
  const premiumNote = item.priceCertificate ? undefined : scopedTier
    ? scopePlanText(item.product.premium_notes, scopedTier, tiers, "premium-note")?.text
    : item.product.premium_notes;
  const today = usePolicyDate();
  const exampleTier = item.tier?.name;
  const hasSeparateExample = !item.priceCertificate && !item.priceObservation && Boolean(exampleTier || item.product.plan_tiers.length <= 1) &&
    premiumExamples(item.product, exampleTier, today).length > 0;

  return (
    <TiltCard glare={false} className="h-full rounded-card">
      <article
        className="depth-surface card-accent rounded-2xl group relative flex h-full cursor-pointer flex-col justify-between overflow-hidden border bg-paper"
        style={{ "--accent": highlightColor } as React.CSSProperties}
        aria-label={`${item.insurerZh} ${item.title}`}
        onClick={(e) => handleCardClickNavigation(e, detailHref, navigate)}
      >
        <div className="depth-z-bar h-1 shrink-0" aria-hidden="true" style={{ backgroundColor: highlightColor }} />
        <div className="p-5 md:p-6 flex flex-col justify-between h-full">
          <div>
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm font-semibold text-ink-soft">
                {item.insurerZh} <span className="font-grotesk">{item.insurer}</span>
              </p>
              {/* 互動式最愛收藏按鈕 */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  toggleFavorite(item.product.id);
                  toastFavoriteToggle(item.title, !isFav);
                }}
                aria-label={isFav ? `取消收藏 ${item.title}` : `加入我的最愛 ${item.title}`}
                title={isFav ? "已加入我的最愛（點擊取消）" : "加入我的最愛"}
                className={cn(
                  "shrink-0 flex items-center justify-center rounded-lg border p-1 shadow-xs transition-all duration-300",
                  isFav
                    ? "border-red/40 bg-red-wash/60 text-red shadow-sm scale-105 hover:scale-110"
                    : "border-line-strong/20 bg-paper-2/60 text-ink-soft hover:scale-105 hover:border-line-strong hover:bg-paper hover:shadow-sm"
                )}
              >
                {isFav ? (
                  <Heart size={18} className="fill-red text-red drop-shadow-xs" />
                ) : (
                  <Card3DGem size={20} color={highlightColor} glow={false} />
                )}
              </button>
            </div>

            <h3 className="mt-2 font-serif text-lg font-bold leading-snug text-ink">
              <Link to={detailHref} className="hover:text-jade hover:underline">
                {item.title}
              </Link>
            </h3>
            <PriorityCardRows product={item.product} priorities={priorities} tier={item.tier} />

            {/* 突出展示參考保費 */}
            <div className="mt-3 rounded-lg border border-jade/30 bg-jade-wash/30 p-3">
              <p className="text-[11px] font-bold text-jade">參考保費（快照數據）</p>
              <p className="mt-0.5 font-grotesk text-base font-bold text-ink">
                {item.priceDisplay}
              </p>
              {item.priceSortNote && <p className="mt-1 text-xs font-semibold text-ink-soft">{item.priceSortNote}</p>}
              {!item.priceObservation && !item.priceSource && <p className="mt-1 text-xs text-ink-soft">此卡未綁定個別來源日期；請核對來源，並非個人報價。</p>}
              {item.priceObservation && <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                試算日期：<time dateTime={item.priceObservation.checked}>{item.priceObservation.checked}</time>。{item.priceObservation.scenario} {item.priceObservation.conditions}
              </p>}
              {item.priceSource && <p className="mt-1 text-xs text-ink-soft">所列為已核對級別例子，未計徵費或個別核保調整；不是完整系列最低報價。 <a href={publicSourceLink(item.priceSource)?.url ?? `/documents?product=${encodeURIComponent(item.product.id)}`} target="_blank" rel="noreferrer" className="text-jade underline">官方保費表 ↗</a></p>}
              {(premiumDetail || premiumNote || hasSeparateExample) && (
                <details onToggle={event => setShowPremiumDetail(event.currentTarget.open)}>
                  <summary className="min-h-11 cursor-pointer py-2 text-sm text-ink">睇保費例子同適用條件</summary>
                  {premiumDetail && <p className="text-sm text-ink-soft">{premiumDetail}</p>}
                  {premiumNote && <p className="mt-2 text-sm text-ink-soft">{premiumNote}</p>}
                  {showPremiumDetail && hasSeparateExample && <div>
                    <p className="mt-2 text-sm text-ink-soft">另列此計劃已記錄的保費例子；日期及條件只屬該例子，不代表與上方排序價格相同。</p>
                    <Suspense fallback={<p className="text-sm">載入保費例子…</p>}><PremiumExample product={item.product} tier={exampleTier} /></Suspense>
                  </div>}
                </details>
              )}
            </div>

            <PriceCardPoint item={item} />

            {!item.priceCertificate && item.tier?.roomType && (
              <div className="mt-2 flex flex-wrap gap-1 text-[11px]">
                <span className="rounded border bg-paper-2 px-1.5 py-0.5 font-medium text-ink-soft" style={{ borderColor: "var(--line)" }}>
                  房型：{item.tier.roomType}
                </span>
                {item.tier.code && (
                  <span className="rounded bg-jade-wash px-1.5 py-0.5 font-bold text-jade font-grotesk">
                    {item.tier.code}
                  </span>
                )}
              </div>
            )}
          </div>

        <div className="mt-4 flex flex-col gap-2 border-t border-line pt-4">
          <div className={cn("grid gap-2", compareAction && "grid-cols-2")}>
            <Link
              to={detailHref}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-line-strong px-2 py-2 text-center text-sm font-bold text-ink hover:bg-paper-2"
            >
              睇計劃詳情
            </Link>
            {compareAction && <button
              type="button"
              aria-pressed={selected}
              disabled={!selected && compare.isFull}
              onClick={() => {
                if (!selected && compare.isFull) {
                  toastCompareToggle(item.product.product_name_zh || item.product.product_name, false, true);
                  return;
                }
                compare.toggle(item.product.id);
                toastCompareToggle(item.product.product_name_zh || item.product.product_name, !selected);
              }}
              className={cn(
                "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-sm font-bold transition-colors",
                selected
                  ? "border-jade bg-jade-wash text-jade"
                  : "border-ink bg-ink text-paper hover:bg-ink-soft"
              )}
            >
              {selected ? <Check size={16} /> : <Plus size={16} />}
              <span>{item.tier ? (selected ? "已加入整款產品" : "比較整款產品") : (selected ? "已加入" : "加入比較")}</span>
            </button>}
          </div>
          {item.product.plan_official_urls && !item.tier ? (
            <Link className="font-bold text-jade underline" to={detailHref + "#pd-tiers"}>分計劃睇官網</Link>
          ) : buyUrl && (
            <a
              href={buyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1 text-xs font-bold text-red hover:underline pt-1"
            >
              <span>官網資料及查詢</span>
              <ExternalLink size={11} />
            </a>
          )}
        </div>
        </div>
      </article>
    </TiltCard>
  );
}

/**
 * 價格排序時的整體視圖：有明確金額在前，Unknown 在後且為極簡報價卡
 */
export default function PriceSortedCards({ items, priorities }: { items: FlatProductItem[]; priorities?: Priorities }) {
  const pricedItems = items.filter((i) => !i.isQuoteOnly && i.numericPrice !== null);
  const quoteItems = items.filter((i) => i.isQuoteOnly || i.numericPrice === null);

  // The parent sorted each amount. Partition in that order without treating
  // a daily sample as cheaper than a five-day or annual premium.
  const groups = new Map<string, FlatProductItem[]>();
  for (const item of pricedItems) {
    const basis = item.priceBasis ?? "年繳或按年換算";
    const group = groups.get(basis);
    if (group) group.push(item);
    else groups.set(basis, [item]);
  }

  return (
    <div className="flex flex-col gap-8">
      <p className="rounded-xl border border-amber/30 bg-amber-wash/50 p-4 text-sm leading-relaxed text-ink" role="note">
        以下只按站內例子金額排列。同一計價單位亦可能使用不同年齡、保障額、地區及計劃條件，不能據此判斷邊份保險較平；請向保險公司索取相同條件的報價。
      </p>
      {[...groups].map(([basis, group]) => (
        <section className="flex flex-col gap-3" key={basis} aria-label={basis + "參考保費"}>
          <h3 className="text-base font-bold text-ink">{basis}參考保費（{group.length}）</h3>
          <div className="grid grid-cols-1 items-stretch gap-6 fold:grid-cols-2 lg:grid-cols-3">
            {group.map(item => <FlatPriceCard key={item.key} item={item} priorities={priorities} />)}
          </div>
        </section>
      ))}

      {/* Unknown / 需即時 Quote 價錢的極簡卡片 */}
      {quoteItems.length > 0 && (
        <div className="flex flex-col gap-3 pt-4 border-t border-line">
          <div className="flex items-center justify-between text-xs font-bold text-ink-soft">
            <span>未列入價格排序嘅計劃 ({quoteItems.length})</span>
            <span className="text-ink-faint">條件不同或未取得可比較保費</span>
          </div>
          <div className="grid grid-cols-1 items-stretch gap-4 fold:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {quoteItems.map((item) => (
              <MinimalQuoteCard key={item.key} item={item} priorities={priorities} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
