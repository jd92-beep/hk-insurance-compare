import { safeFragment } from "@/lib/data-integrity";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, ArrowUpDown, ChevronDown, Search } from "lucide-react";
import { Link, useLocation } from "react-router";
import Breadcrumbs from "@/components/Breadcrumbs";
import HarbourBanner from "@/components/HarbourBanner";
import EmptyState from "@/components/EmptyState";
import InsurerCard from "@/components/insurers/InsurerCard";
import {
  useCategories,
  useInsuranceData,
  useInsurers,
  useProductDirectory,
} from "@/providers/InsuranceDataProvider";
import { CATEGORY_ORDER, categoryColor } from "@/lib/categories";
import {
  INSURER_SORT_NOTE,
  buildInsurerCardModels,
  filterInsurerCardModels,
  filterInsurerCardModelsByCategory,
  sortInsurerCardModels,
} from "@/lib/insurer-catalogue";
import { getLenis } from "@/lib/lenis";
import { cn } from "@/lib/utils";

type SortKey = "coverage" | "name" | "premium";

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "coverage", label: "類別及產品數" },
  { value: "name", label: "公司名 A-Z" },
  { value: "premium", label: "有公開保費優先" },
];

/** 滾到指定公司卡（Lenis 優先，避開 sticky 欄） */
function scrollToInsurer(name: string, toolbarHeight: number): void {
  const el = document.getElementById(name);
  if (!el) return;
  const offset = 80 + toolbarHeight;
  const lenis = getLenis();
  if (lenis) {
    lenis.scrollTo(el, { offset: -offset, duration: 0.5, easing: (t) => 1 - Math.pow(1 - t, 4) });
  } else {
    window.scrollTo({
      top: window.scrollY + el.getBoundingClientRect().top - offset,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }
}

/**
 * 保險公司名錄 `/insurers`（company-first）
 * 卡片以公司為核心；點擊進入 `/insurers/:insurerKey` 睇晒該公司產品（按類別分組）。
 * 保留 `#INSURER` 錨點滾動＋閃框，兼容舊連結／瀏覽器腳本。
 */
export default function Insurers() {
  const { loading, error } = useInsuranceData();
  const insurers = useInsurers();
  const products = useProductDirectory();
  const categories = useCategories();
  const location = useLocation();
  const toolbarRef = useRef<HTMLDivElement>(null);

  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [sortKey, setSortKey] = useState<SortKey>("coverage");
  const [query, setQuery] = useState("");
  const [flashId, setFlashId] = useState<string | null>(null);
  const [showCategoryChips, setShowCategoryChips] = useState(false);

  const premiumTotal = useMemo(
    () => products.filter((p) => p.premium_available).length,
    [products],
  );

  const cardModels = useMemo(
    () => buildInsurerCardModels(products, insurers),
    [products, insurers],
  );

  const filtered = useMemo(() => {
    let list = filterInsurerCardModelsByCategory(cardModels, categoryFilter);
    list = filterInsurerCardModels(list, query);
    if (sortKey === "name") {
      return [...list].sort((a, b) => a.insurer.name.localeCompare(b.insurer.name));
    }
    if (sortKey === "premium") {
      return [...list].sort(
        (a, b) =>
          b.premiumCount - a.premiumCount ||
          b.totalProducts - a.totalProducts ||
          a.insurer.name.localeCompare(b.insurer.name),
      );
    }
    return sortInsurerCardModels(list);
  }, [cardModels, categoryFilter, sortKey, query]);

  const productsByInsurer = useMemo(() => {
    const map = new Map<string, typeof products>();
    for (const p of products) {
      const list = map.get(p.insurer) ?? [];
      list.push(p);
      map.set(p.insurer, list);
    }
    return map;
  }, [products]);

  // Compatibility for saved directory links, e.g. /insurers#AXA.
  useEffect(() => {
    if (insurers.length === 0 || !location.hash) return;
    const hash = safeFragment(location.hash).toLowerCase();
    const target = insurers.find((ins) => ins.name.toLowerCase() === hash);
    if (!target) return;
    setCategoryFilter("all");
    setQuery("");
    let clearFlash: number;
    const timer = window.setTimeout(() => {
      scrollToInsurer(target.name, toolbarRef.current?.offsetHeight ?? 0);
      setFlashId(target.name);
      clearFlash = window.setTimeout(() => setFlashId(null), 1500);
    }, 350);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(clearFlash);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [insurers.length, location.hash]);

  const resetFilters = () => {
    setCategoryFilter("all");
    setSortKey("coverage");
    setQuery("");
  };

  if (loading || error) {
    return (
      <div role="status" className="site-container min-h-[60vh] pt-[68px] text-ink-soft">
        {error || "載入保險公司名錄中…"}
      </div>
    );
  }

  return (
    <div>
      <HarbourBanner scene="insurers">
        <Breadcrumbs items={[{ label: "首頁", to: "/" }, { label: "保險公司" }]} />
        <h1>保險公司名錄</h1>
        <p>
          收錄 {insurers.length} 間公司嘅 {products.length} 份產品，當中 {premiumTotal} 份有公開保費資料。
        </p>
        <p className="text-sm">{INSURER_SORT_NOTE}</p>
      </HarbourBanner>

      <div
        className="sticky top-16 z-30 border-y border-line bg-paper/95 backdrop-blur"
        ref={toolbarRef}
        data-testid="insurers-filter-bar"
      >
        <div className="site-container flex items-center gap-2 py-3 md:gap-3">
          <label className="relative flex min-w-0 flex-1 items-center sm:max-w-sm">
            <Search size={18} className="pointer-events-none absolute left-3 text-jade" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="公司名"
              className="h-11 w-full min-w-0 pl-10 pr-1 text-ink placeholder:text-ink-soft"
              aria-label="搜尋保險公司"
            />
          </label>

          <label className="relative flex items-center">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-11 w-[clamp(6.5rem,32vw,12rem)] appearance-none truncate rounded-xl border border-line-strong bg-white pl-3 pr-7 text-sm font-medium text-ink"
              aria-label="按類別篩選公司"
            >
              <option value="all">全部類別</option>
              {CATEGORY_ORDER.map((catId) => (
                <option key={catId} value={catId}>
                  {categories.find((c) => c.id === catId)?.name_zh ?? catId}
                </option>
              ))}
            </select>
            <ChevronDown size={16} className="pointer-events-none absolute right-2 text-ink-soft" aria-hidden="true" />
          </label>

          <label className="relative flex items-center">
            <ArrowUpDown size={17} className="pointer-events-none absolute left-3 z-10 text-ink" aria-hidden="true" />
            <select
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as SortKey)}
              className="h-11 w-11 appearance-none rounded-xl border border-line-strong bg-white pl-11 text-sm font-medium text-ink sm:w-auto sm:pl-10 sm:pr-7"
              aria-label="排序方式"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
            <ChevronDown size={16} className="pointer-events-none absolute right-2 hidden text-ink-soft sm:block" aria-hidden="true" />
          </label>

          <button
            type="button"
            onClick={() => setShowCategoryChips((v) => !v)}
            className="ml-auto hidden min-h-11 shrink-0 items-center gap-2 rounded-xl px-2 text-sm font-bold text-jade hover:bg-jade-wash md:inline-flex"
            aria-expanded={showCategoryChips}
          >
            快選類別
            <ChevronDown size={16} className={cn("transition-transform", showCategoryChips && "rotate-180")} aria-hidden="true" />
          </button>
        </div>
        {showCategoryChips && (
          <div className="site-container hidden border-t border-line py-2 md:block">
            <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]" role="group" aria-label="按類別篩選公司（標籤）">
              <button
                type="button"
                onClick={() => setCategoryFilter("all")}
                aria-pressed={categoryFilter === "all"}
                className={cn(
                  "chip min-h-10 shrink-0 border text-sm transition-colors",
                  categoryFilter === "all"
                    ? "border-ink bg-ink text-paper"
                    : "bg-paper text-ink-soft hover:bg-paper-3",
                )}
                style={categoryFilter === "all" ? undefined : { borderColor: "var(--line-strong)" }}
              >
                全部公司
              </button>
              {CATEGORY_ORDER.map((catId) => {
                const name = categories.find((c) => c.id === catId)?.name_zh ?? catId;
                const active = categoryFilter === catId;
                return (
                  <button
                    key={catId}
                    type="button"
                    onClick={() => setCategoryFilter(active ? "all" : catId)}
                    aria-pressed={active}
                    className={cn(
                      "chip min-h-10 shrink-0 border text-sm transition-colors",
                      active ? "border-ink bg-ink text-paper" : "bg-paper text-ink-soft hover:bg-paper-3",
                    )}
                    style={active ? undefined : { borderColor: "var(--line-strong)" }}
                  >
                    <span
                      className="mr-1 inline-block h-2 w-2 rounded-full align-middle"
                      style={{ background: categoryColor(catId) }}
                      aria-hidden="true"
                    />
                    {name}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* S3 公司卡網格 */}
      <section className="site-container pb-8 pt-5" aria-label="保險公司卡片">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-sm text-ink-soft">
          <p role="status" className="tabular-nums">
            顯示 <strong className="text-ink">{filtered.length}</strong> / {insurers.length} 間公司
            <span className="ml-3 sm:hidden">{SORT_OPTIONS.find((option) => option.value === sortKey)?.label}</span>
          </p>
          {(query || categoryFilter !== "all" || sortKey !== "coverage") && filtered.length > 0 && (
            <button type="button" className="min-h-9 font-bold text-jade hover:underline" onClick={resetFilters}>
              重設篩選
            </button>
          )}
        </div>
        {filtered.length === 0 ? (
          <EmptyState
            title="搵唔到符合條件嘅公司"
            description="重設篩選或改搜尋字。"
            onReset={resetFilters}
            resetLabel="重設篩選"
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 fold:grid-cols-2 lg:grid-cols-3">
            {filtered.map((model) => (
              <InsurerCard
                key={model.insurer.name}
                insurer={model.insurer}
                products={productsByInsurer.get(model.insurer.name) ?? []}
                categories={categories}
                categoryCounts={model.categoryCounts}
                flash={flashId === model.insurer.name}
              />
            ))}
          </div>
        )}
      </section>

      <section className="site-container flex flex-col items-center gap-4 py-12 text-center">
        <h2 className="h3-style text-ink">揀好公司，並排睇產品</h2>
        <div className="flex flex-wrap items-center justify-center gap-5">
          <Link to="/compare" className="btn-primary">
            去比較工具 <ArrowRight size={17} aria-hidden="true" />
          </Link>
          <Link to="/categories" className="inline-flex min-h-11 items-center font-bold text-jade hover:underline">
            瀏覽保險類別
          </Link>
        </div>
      </section>
    </div>
  );
}
