import { getInsurerColor } from "@/lib/insurer-colors";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { ArrowLeft, ArrowRight, Scale } from "lucide-react";
import { useMemo } from "react";
import Breadcrumbs from "@/components/Breadcrumbs";
import HarbourBanner from "@/components/HarbourBanner";
import EmptyState from "@/components/EmptyState";
import ProductCard from "@/components/ProductCard";
import {
  useCategories,
  useInsuranceData,
  useInsurers,
  useProducts,
} from "@/providers/InsuranceDataProvider";
import { categoryName } from "@/lib/categories";
import {
  INSURER_SORT_NOTE,
  categoryPath,
  groupInsurerProductsByCategory,
} from "@/lib/insurer-catalogue";
import type { Insurer } from "@/types/insurance";
import { safeFragment } from "@/lib/data-integrity";
import { cn } from "@/lib/utils";

/**
 * Density-aware card grid.
 * Many insurers ship 1 product per category — a 2/3-col grid would leave
 * an empty right gutter. Single products fill the row; 2+ use foldable cols.
 */
function productGridClass(count: number): string {
  // items-stretch: every card in a row shares the row height, so the grid reads as neat columns
  if (count <= 1) return "grid grid-cols-1 items-stretch gap-7";
  if (count === 2) return "grid grid-cols-1 items-stretch gap-7 fold:grid-cols-2";
  return "grid grid-cols-1 items-stretch gap-7 fold:grid-cols-2 lg:grid-cols-3";
}

function resolveInsurer(raw: string, insurers: Insurer[]): Insurer | undefined {
  const direct = insurers.find((ins) => ins.name === raw);
  if (direct) return direct;
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  return (
    insurers.find((ins) => ins.name === decoded) ??
    insurers.find((ins) => ins.name.toLowerCase() === decoded.toLowerCase()) ??
    insurers.find((ins) => ins.name_zh === decoded)
  );
}

/** 單一保險公司產品頁：按類別分組展示快照入面呢間公司嘅全部產品 */
export default function InsurerDetail() {
  const { insurerKey = "" } = useParams();
  const { hash, pathname } = useLocation();
  const navigate = useNavigate();
  const { loading, error, generatedAt } = useInsuranceData();
  const insurers = useInsurers();
  const products = useProducts();
  const categories = useCategories();

  const insurer = useMemo(() => resolveInsurer(insurerKey, insurers), [insurerKey, insurers]);
  const sections = useMemo(
    () => (insurer ? groupInsurerProductsByCategory(products, insurer.name) : []),
    [products, insurer],
  );
  const allProducts = useMemo(
    () => sections.flatMap((s) => s.products),
    [sections],
  );
  // Keep existing #cat-* deep links while rendering each product only once.
  const fragment = safeFragment(hash);
  const active = sections.find((section) => fragment === `cat-${section.categoryId}`)
    ?? (sections.length === 1 ? sections[0] : undefined);
  const visibleProducts = active?.products ?? allProducts;
  const sectionName = active ? categoryName(categories, active.categoryId) : "全部產品";

  if (loading) {
    return (
      <div className="site-container flex min-h-[60vh] items-center justify-center">
        <p className="text-small text-ink-faint">載入保險公司產品中…</p>
      </div>
    );
  }
  if (error) {
    return (
      <div className="site-container flex min-h-[60vh] items-center justify-center">
        <p className="text-small text-red">{error}</p>
      </div>
    );
  }
  if (!insurer) {
    return (
      <div className="site-container py-16">
        <EmptyState
          title="搵唔到呢間保險公司"
          description="請返回保險公司名錄再揀。"
        />
        <div className="mt-6 flex justify-center">
          <Link to="/insurers" className="btn-primary">
            返回保險公司名錄
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-w-0 pb-16">
      <HarbourBanner scene="company">
        <Breadcrumbs
          items={[
            { label: "首頁", to: "/" },
            { label: "保險公司", to: "/insurers" },
            { label: insurer.name_zh },
          ]}
        />
        <h1><span className="mr-3 inline-block h-[0.85em] w-2 rounded-full" aria-hidden="true" style={{ background: getInsurerColor(insurer.name) }} />{insurer.name_zh}</h1>
        <p>
          <span lang="en" className="font-bold">{insurer.name}</span> 有 {sections.length} 個類別，
          共 {allProducts.length} 份產品，當中 {insurer.premiumCount} 份有公開保費資料。
        </p>
        <p className="text-sm" data-testid="insurer-detail-disclaimer">
          快照 {generatedAt}，非全市場，唔提供適合度評分或報價。{INSURER_SORT_NOTE}
          <Link to="/data-quality" className="font-bold text-jade underline underline-offset-4">覆核狀態</Link>
        </p>
      </HarbourBanner>

      <div className="site-container flex flex-wrap items-center justify-between gap-2 py-3">
        <Link to="/insurers" className="inline-flex min-h-11 items-center gap-2 font-semibold text-jade hover:underline">
          <ArrowLeft size={17} aria-hidden="true" /> 返回公司名錄
        </Link>
        <Link to="/compare" className="inline-flex min-h-11 items-center gap-2 font-semibold text-jade hover:underline">
          <Scale size={17} aria-hidden="true" /> 比較清單
        </Link>
      </div>

      {sections.length > 1 && (
        <nav
          aria-label="按類別跳至產品"
          className="site-container flex flex-wrap items-center gap-2 pb-4"
          data-testid="insurer-category-jump"
        >
          <select
            aria-label="篩選公司產品類別"
            className="h-11 w-full rounded-xl border border-line-strong bg-white px-3 font-semibold text-ink fold-wide:hidden"
            value={active?.categoryId ?? ""}
            onChange={(event) => navigate(event.target.value ? `#cat-${event.target.value}` : pathname)}
          >
            <option value="">全部產品（{allProducts.length}）</option>
            {sections.map((section) => (
              <option key={section.categoryId} value={section.categoryId}>
                {categoryName(categories, section.categoryId)}（{section.products.length}）
              </option>
            ))}
          </select>
          {[undefined, ...sections].map((section) => {
            const selected = section === active;
            return (
              <Link
                key={section?.categoryId ?? "all"}
                to={section ? `#cat-${section.categoryId}` : pathname}
                aria-current={selected ? "location" : undefined}
                className={cn(
                  "hidden min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-bold transition-colors fold-wide:inline-flex",
                  selected ? "bg-ink text-paper" : "bg-paper-2 text-ink hover:bg-jade-wash",
                )}
              >
                {section ? categoryName(categories, section.categoryId) : "全部產品"}
                <span className="tabular-nums">{section?.products.length ?? allProducts.length}</span>
              </Link>
            );
          })}
        </nav>
      )}

      {visibleProducts.length === 0 ? (
        <section className="site-container py-8">
          <EmptyState
            title="暫時冇呢間公司嘅產品"
            description="返回公司名錄或類別頁繼續。"
          />
        </section>
      ) : (
        <section
          id={active ? `cat-${active.categoryId}` : undefined}
          className="site-container scroll-mt-[88px] py-4"
          aria-labelledby="insurer-products-title"
          data-testid="insurer-products-overview"
          data-insurer-category={active?.categoryId}
        >
          <div className="mb-6 flex min-h-11 flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
            <h2 id="insurer-products-title" aria-live="polite" className="h3-style text-ink">
              {sectionName}
            </h2>
            {active && (
              <Link
                to={categoryPath(active.categoryId)}
                className="inline-flex min-h-11 items-center gap-2 font-bold text-jade hover:underline"
              >
                睇全部公司 <ArrowRight size={17} aria-hidden="true" />
              </Link>
            )}
          </div>
          <div className={productGridClass(visibleProducts.length)}>
            {visibleProducts.map((product) => (
              <div key={product.id} className="min-w-0">
                <ProductCard
                  product={product}
                  categoryLabel={active ? undefined : categoryName(categories, product.category)}
                />
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="site-container flex flex-wrap items-center justify-center gap-5 pt-12">
        <h2 className="h3-style text-ink">想跨公司比較？</h2>
        <Link to="/compare" className="btn-primary">
          去比較工具 <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}
