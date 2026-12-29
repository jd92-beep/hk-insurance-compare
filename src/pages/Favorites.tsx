import { hideUnavailablePremium } from "@/lib/record-state-label";
import ProductRecordState from "@/components/ProductRecordState";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  Heart,
  Trash2,
  Scale,
  ExternalLink,
  ChevronRight,
  ArrowRight,
} from "lucide-react";
import Breadcrumbs from "@/components/Breadcrumbs";
import HarbourBanner from "@/components/HarbourBanner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useFavorites } from "@/providers/FavoritesProvider";
import { useCompare, COMPARE_LIMIT } from "@/providers/CompareProvider";
import { usePolicySet } from "@/hooks/use-policy-set";
import { canOfferComparison, isReferenceOnlyProduct, purchaseUrl } from "@/lib/product-availability";
import { quotePathway } from "@/lib/quote-pathway";
import { getInsurerColor } from "@/lib/insurer-colors";
import { DEFAULT_CATEGORIES } from "@/lib/categories";
import { toastCompareToggle, toastFavoriteToggle } from "@/lib/ui-feedback";
import { handleCardClickNavigation } from "@/lib/card-navigation";
import TiltCard from "@/components/fx/TiltCard";
import {
  deriveCardPlanTiers,
  deriveCardSellingPoints,
  deriveCompactPremium,
} from "@/lib/product-card-data";
import { cn } from "@/lib/utils";
import type { Product } from "@/types/insurance";

export default function Favorites() {
  const navigate = useNavigate();
  const { favorites, removeFavorite, clearFavorites, count } = useFavorites();
  const { data, loading, error, retry } = usePolicySet(favorites);
  const compare = useCompare();

  const [activeCategory, setActiveCategory] = useState<string>("all");

  const products = data?.products;

  const categories = data?.categories;

  // 類別名稱對照表
  const categoryNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of DEFAULT_CATEGORIES) {
      map.set(c.id, c.name_zh);
    }
    if (categories) {
      for (const c of categories) {
        map.set(c.id, c.name_zh);
      }
    }
    return map;
  }, [categories]);

  // 根據 ID 從快照數據查找產品物件
  const favoriteProducts = useMemo(() => {
    if (!products) return [];
    const productMap = new Map<string, Product>();
    for (const p of products) {
      productMap.set(p.id, p);
    }
    return favorites
      .map((id) => productMap.get(id))
      .filter((p): p is Product => Boolean(p));
  }, [favorites, products]);

  // 取得所有存在的類別供篩選
  const availableCategories = useMemo(() => {
    const cats = new Map<string, { id: string; name: string; count: number }>();
    for (const p of favoriteProducts) {
      const catId = p.category;
      const catName = categoryNameMap.get(catId) || catId;
      const existing = cats.get(catId);
      if (existing) {
        existing.count += 1;
      } else {
        cats.set(catId, { id: catId, name: catName, count: 1 });
      }
    }
    return Array.from(cats.values());
  }, [favoriteProducts, categoryNameMap]);

  // 根據選擇的分類進行過濾
  const filteredProducts = useMemo(() => {
    if (activeCategory === "all") return favoriteProducts;
    return favoriteProducts.filter((p) => p.category === activeCategory);
  }, [favoriteProducts, activeCategory]);

  // Exclude duplicate/unknown records before limiting the selection. An old
  // saved comparison can still be read and its entries removed individually.
  const eligible = filteredProducts.filter(canOfferComparison);
  const batch = eligible.slice(0, COMPARE_LIMIT);
  const handleAddAllToCompare = () => {
    if (!batch.length) return;
    compare.replace(batch.map((p) => p.id));
    toastCompareToggle(`${batch.length} 份最愛計劃`, true);
  };

  return (
    <>
      <HarbourBanner scene="favorites" compact>
        <Breadcrumbs items={[{ label: "首頁", to: "/" }, { label: "我的最愛" }]} />
        <h1>我的最愛計劃</h1>
        <p>收藏只會儲存喺呢個瀏覽器。清除瀏覽器資料，收藏亦會一併刪除。</p>
      </HarbourBanner>

      <div className="site-container pb-16">
        {favoriteProducts.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-line py-5">
            <span className="font-bold text-ink">共 {favoriteProducts.length} 份</span>
            {availableCategories.length > 1 && (
              <label className="flex flex-wrap items-center gap-2 text-sm font-bold text-ink">
                保險類別
                <select
                  className="min-h-11 max-w-full rounded-lg border border-line-strong bg-paper px-3 text-base font-semibold"
                  value={activeCategory}
                  onChange={event => setActiveCategory(event.target.value)}
                >
                  <option value="all">全部 ({favoriteProducts.length})</option>
                  {availableCategories.map(cat => (
                    <option key={cat.id} value={cat.id}>{cat.name} ({cat.count})</option>
                  ))}
                </select>
              </label>
            )}
            <div className="flex flex-wrap items-center gap-2 md:ml-auto">
              <button
                type="button"
                onClick={handleAddAllToCompare}
                disabled={!batch.length}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-jade px-4 text-sm font-bold text-paper transition-colors hover:bg-ink disabled:opacity-50"
              >
                <Scale size={16} aria-hidden="true" />
                {batch.length ? `一鍵加入比較（前 ${batch.length} 份）` : "未有可加入比較嘅計劃"}
              </button>
              {eligible.length < filteredProducts.length && (
                <span className="text-sm text-ink-soft">身份待核或重複記錄唔會加入比較。</span>
              )}
              <AlertDialog>
                <AlertDialogTrigger className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-bold text-ink-soft transition-colors hover:bg-red-wash hover:text-red">
                  <Trash2 size={16} aria-hidden="true" />清空所有
                </AlertDialogTrigger>
                <AlertDialogContent className="rounded-2xl bg-paper">
                  <AlertDialogTitle>確定清空所有最愛計劃？</AlertDialogTitle>
                  <AlertDialogDescription className="text-ink-soft">
                    清空後將無法復原瀏覽器中保存嘅 {count} 份收藏。
                  </AlertDialogDescription>
                  <AlertDialogFooter>
                    <AlertDialogCancel className="min-h-11 rounded-lg">取消</AlertDialogCancel>
                    <AlertDialogAction onClick={clearFavorites} className="min-h-11 rounded-lg bg-red text-paper hover:bg-red-deep">
                      確認清空
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        )}

        {loading || error ? (
          <div role="status" className="py-12 text-ink-soft">{error ? <>{error} <button type="button" className="btn-ghost min-h-11" onClick={retry}>重試</button></> : "載入收藏中…"}</div>
        ) : favoriteProducts.length === 0 ? (
          <div className="flex flex-col items-center py-12 text-center">
            <Heart size={36} className="fill-red-wash text-red" aria-hidden="true" />
            <h2 className="mt-4 text-xl font-bold text-ink">你仲未收藏任何保險計劃</h2>
            <p className="mt-2 max-w-md text-ink-soft">
              撳產品卡上嘅心形按鈕，就可以喺呢度搵返心儀嘅計劃，再並排比較保障。
            </p>
            <Link to="/categories" className="btn-primary mt-6">
              瀏覽所有分類 <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <nav aria-label="直接瀏覽保險類別" className="mt-4 flex flex-wrap justify-center gap-x-5">
              {[
                ["medical", "探索自願醫保"],
                ["travel", "探索旅遊保險"],
                ["critical-illness", "探索危疾保險"],
              ].map(([id, label]) => (
                <Link key={id} to={`/category/${id}`} className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-jade hover:underline">
                  {label} <ChevronRight size={14} aria-hidden="true" />
                </Link>
              ))}
            </nav>
          </div>
        ) : filteredProducts.length === 0 ? (
          /* 該分類無最愛項目 */
          <div className="py-12 text-center text-ink-soft">
            <p className="text-sm">此分類下暫無收藏之計劃。</p>
            <button
              type="button"
              onClick={() => setActiveCategory("all")}
              className="mt-3 text-sm font-bold text-jade hover:underline"
            >
              檢視全部最愛 ({count})
            </button>
          </div>
        ) : (
          /* 最愛產品網格 */
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((product) => {
              const highlightColor = getInsurerColor(product.insurer || product.insurer_zh);
              const pathway = quotePathway(product);
              const buyUrl = pathway.buyUrl || purchaseUrl(product);
              const detailHref = `/product/${product.id}`;
              const isCompared = compare.has(product.id);

              return (
                <TiltCard key={product.id} max={8} glare className="h-full rounded-card">
                  <article
                    className="depth-surface group relative flex h-full cursor-pointer flex-col justify-between overflow-hidden rounded-card border border-line bg-paper shadow-xs transition-shadow hover:shadow-lift"
                    onClick={(e) => handleCardClickNavigation(e, detailHref, navigate)}
                  >
                    <div
                      className="h-1.5 depth-z-bar"
                      style={{ background: highlightColor }}
                      aria-hidden="true"
                    />

                    <div className="p-5 md:p-6 flex flex-col justify-between h-full">
                      <div>
                        {/* 公司與頂部操作 */}
                        <div className="flex items-start justify-between gap-3">
                          <p className="flex min-w-0 items-center gap-1.5 text-sm font-semibold text-ink-soft">
                            <span
                              className="inline-block h-2 w-2 rounded-full shrink-0"
                              style={{ backgroundColor: highlightColor }}
                            />
                            <span>
                              {product.insurer_zh}{" "}
                              <span className="font-grotesk">{product.insurer}</span>
                            </span>
                          </p>

                          {/* 取消收藏按鈕（心形/垃圾桶切換） */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              e.preventDefault();
                              removeFavorite(product.id);
                              toastFavoriteToggle(
                                product.product_name_zh || product.product_name,
                                false
                              );
                            }}
                            className="group/btn flex size-11 shrink-0 items-center justify-center rounded-lg border border-red/30 bg-red-wash/40 text-red transition-colors hover:bg-red hover:text-paper"
                            aria-label={`從我的最愛移除 ${product.product_name_zh || product.product_name}`}
                            title="從我的最愛移除"
                          >
                            <Trash2 size={15} className="transition-transform group-hover/btn:scale-110" />
                          </button>
                        </div>

                        {/* 產品標題 */}
                        <h2 className="mt-2 break-words text-lg font-bold leading-snug text-ink">
                          <Link
                            to={detailHref}
                            className="hover:text-jade hover:underline"
                          >
                            {product.product_name_zh || product.product_name}
                          </Link>
                        </h2>

                        <ProductRecordState product={product} />

                        {/* 計劃層級標籤 */}
                        {(() => {
                          const tiersData = deriveCardPlanTiers(product);
                          const sellingPoints = deriveCardSellingPoints(product);
                          const compactPrem = hideUnavailablePremium(product)
                            ? { text: "保費及現售資格待核", subtext: "未有可核實嘅新投保費" }
                            : deriveCompactPremium(product);

                          return (
                            <div className="mt-2.5 flex flex-col gap-2.5">
                              {/* 級別膠囊 */}
                              {tiersData.tiers.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {tiersData.vhisSummary ? <span className="text-sm text-ink-soft">{tiersData.vhisSummary}</span> :
                                    tiersData.tiers.slice(0, 3).map((tier, idx) => (
                                    <span
                                      key={idx}
                                      className="border-l-2 border-jade pl-2 text-sm font-medium text-ink-soft"
                                    >
                                      {tier}
                                    </span>
                                  ))}
                                  {tiersData.deductibles && (
                                    <span className="text-sm text-ink-soft">
                                      自付費{tiersData.multiple && "例子"}：{tiersData.deductibles}
                                    </span>
                                  )}
                                </div>
                              )}

                              {/* 精選官方核心保障賣點 */}
                              {sellingPoints.length > 0 && (
                                <ul className="space-y-2 text-sm">
                                  {sellingPoints.slice(0, 2).map((sp, idx) => (
                                    <li key={idx} className="flex items-baseline gap-1.5 leading-snug">
                                      <span className="text-jade font-bold shrink-0 text-sm">✓</span>
                                      <span className="text-ink">
                                        <strong className="font-semibold text-ink-strong">{sp.label}：</strong>
                                        <span className="text-ink-soft">{sp.text}</span>
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              )}

                              {/* 參考保費單行條 */}
                              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-paper-2 px-3 py-2">
                                <span className="text-sm font-medium text-ink-faint">
                                  {compactPrem.subtext || "官方快照"}
                                </span>
                                <span className="min-w-0 space-y-2 break-words text-sm font-semibold leading-relaxed text-ink">
                                  {compactPrem.text.split("；").filter(Boolean).map((part, i) => (
                                    <span key={i} className="block border-line [&:not(:first-child)]:border-t [&:not(:first-child)]:pt-2">{part}</span>
                                  ))}
                                </span>
                              </div>
                            </div>
                          );
                        })()}
                      </div>

                      {/* 底部按鈕組 */}
                      <div className="mt-5 flex flex-col gap-2 border-t border-line/70 pt-4">
                        <div className="grid grid-cols-2 gap-2">
                          <Link
                            to={detailHref}
                            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-line-strong px-2 py-2 text-center text-sm font-bold text-ink hover:bg-paper-2 transition-colors"
                          >
                            睇計劃詳情
                          </Link>
                          {isCompared || canOfferComparison(product) ? <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              compare.toggle(product.id);
                              toastCompareToggle(
                                product.product_name_zh || product.product_name,
                                !isCompared
                              );
                            }}
                            className={cn(
                              "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-sm font-bold transition-colors",
                              isCompared
                                ? "border-jade bg-jade-wash text-jade"
                                : "border-ink bg-ink text-paper hover:bg-ink-soft"
                            )}
                          >
                            <Scale size={13} />
                            <span>{isCompared ? "移出比較" : "加入比較"}</span>
                          </button> : (
                            <span className="flex items-center justify-center text-sm text-ink-soft">
                              {product.canonical_product_id ? "重複記錄" : "產品身份待核"}
                            </span>
                          )}
                        </div>

                        {/* 官方投保 / 報價 */}
                        {!hideUnavailablePremium(product) && !isReferenceOnlyProduct(product) && (product.plan_official_urls ? (
                          <Link to={detailHref + "#pd-tiers"} className="inline-flex min-h-11 items-center justify-center font-bold text-jade underline">
                            分計劃睇官網
                          </Link>
                        ) : buyUrl && (
                          <a
                            href={buyUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center justify-center gap-1 text-sm font-bold text-red hover:underline pt-1"
                          >
                            <span>{product.quote_method === "adviser" ? "官方計劃及查詢途徑" : "前往保險公司官方投保 / 報價"}</span>
                            <ExternalLink size={12} />
                          </a>
                        ))}
                      </div>
                    </div>
                  </article>
                </TiltCard>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
