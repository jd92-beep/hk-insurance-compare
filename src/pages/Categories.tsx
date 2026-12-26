import { useMemo } from "react";
import { ArrowRight, Scale, Search } from "lucide-react";
import { Link } from "react-router";
import Breadcrumbs from "@/components/Breadcrumbs";
import HarbourBanner from "@/components/HarbourBanner";
import CategoryIndexCard from "@/components/category/CategoryIndexCard";
import CoverageMatrix from "@/components/category/CoverageMatrix";
import {
  useCategories,
  useInsuranceData,
  useInsurers,
  useProductDirectory,
} from "@/providers/InsuranceDataProvider";
import { useCompare, COMPARE_LIMIT } from "@/providers/CompareProvider";
import { useSearch } from "@/providers/SearchProvider";
import { CATEGORY_ORDER } from "@/lib/categories";
import { POPULAR_COMBOS } from "@/lib/compare-presets";

function ComparisonLinks() {
  const { items } = useCompare();
  const products = useProductDirectory();
  const basketProducts = items
    .map((id) => products.find((p) => p.id === id))
    .filter((p) => p !== undefined);

  return (
    <aside className="flex min-w-0 flex-col gap-4 rounded-2xl bg-ink p-5 text-paper">
      <h2 className="font-sans text-xl font-bold tracking-tight text-paper">並排睇保障</h2>
      {basketProducts.length ? (
        <ul className="space-y-1 text-sm">
          {basketProducts.map((p) => (
            <li key={p.id} className="break-words">{p.insurer_zh} {p.product_name_zh || p.product_name}</li>
          ))}
        </ul>
      ) : (
        <p>揀最多 {COMPARE_LIMIT} 份同類產品，逐項對照保障、上限同不保事項。</p>
      )}
      <Link
        to="/compare"
        className="inline-flex min-h-11 w-fit items-center gap-2 rounded-xl bg-amber-wash px-4 font-bold text-ink transition-colors hover:bg-paper"
      >
        <Scale size={18} aria-hidden="true" />
        {basketProducts.length ? `繼續比較（${basketProducts.length} 份）` : "去比較工具"}
      </Link>
      <div className="mt-auto border-t border-paper/25 pt-3">
        <p className="text-sm font-bold">比較示例（非推薦）</p>
        <ul>
          {POPULAR_COMBOS.map((combo) => (
            <li key={combo.categoryId}>
              <Link
                to={`/compare?ids=${combo.ids.join(",")}`}
                className="flex min-h-8 items-center justify-between gap-2 py-1 text-sm underline-offset-4 hover:underline"
              >
                {combo.label}
                <ArrowRight size={15} className="shrink-0" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}

export default function Categories() {
  const { loading, generatedAt, error } = useInsuranceData();
  const categories = useCategories();
  const insurers = useInsurers();
  const products = useProductDirectory();
  const search = useSearch();

  const insurersByCategory = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const product of products) {
      const names = map.get(product.category) ?? new Set<string>();
      names.add(product.insurer);
      map.set(product.category, names);
    }
    return map;
  }, [products]);

  const premiumTotal = products.filter((p) => p.premium_available).length;
  const medical = products.filter((p) => p.category === "medical");
  const motor = products.filter((p) => p.category === "motor");

  return (
    <>
      <HarbourBanner scene="categories">
        <Breadcrumbs items={[{ label: "首頁", to: "/" }, { label: "保險類別" }]} />
        <h1>按類別揀保險</h1>
        <p>揀一類保障，比較參考保費同條款。投保前記得核對保險公司嘅最新文件。</p>
        {!loading && !error && (
          <p className="text-sm tabular-nums">
            {categories.length} 個類別，{products.length} 份產品，{insurers.length} 間公司（按站內名稱計）。
          </p>
        )}
      </HarbourBanner>

      {loading || error ? (
        <div role="status" className="site-container min-h-[50vh] py-10 text-ink-soft">
          {error ? "暫時未能顯示保險類別。" : "載入保險類別中…"}
        </div>
      ) : (
        <>
          <section className="site-container grid gap-x-6 gap-y-7 py-8 fold:grid-cols-2 lg:grid-cols-3 md:py-12" aria-label="保險類別">
            {CATEGORY_ORDER.map((id) => {
              const category = categories.find((c) => c.id === id);
              if (!category) return null;
              return (
                <CategoryIndexCard
                  key={id}
                  category={category}
                  insurerCount={insurersByCategory.get(id)?.size ?? 0}
                />
              );
            })}
            <ComparisonLinks />
          </section>

          <section className="bg-sky-wash py-10 md:py-16">
            <div className="site-container grid items-start gap-7 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <h2 className="h3-style text-ink">邊間公司有呢類保險？</h2>
                <p className="mt-3 text-ink-soft">彩色格代表本站收錄咗呢間公司嘅相關產品。撳格仔就可以睇同類產品。</p>
                <dl className="mt-5 divide-y divide-line text-sm text-ink-soft">
                  {[
                    ["有公開保費嘅產品", `${premiumTotal} / ${products.length}`],
                    ["有公開保費嘅自願醫保", `${medical.filter((p) => p.premium_available).length} / ${medical.length}`],
                    ["汽車保險收錄數", `${motor.length} 份`],
                    ["資料快照", generatedAt],
                  ].map(([label, value]) => (
                    <div key={label} className="flex flex-wrap justify-between gap-x-3 py-3">
                      <dt>{label}</dt>
                      <dd className="font-bold tabular-nums text-ink">{value}</dd>
                    </div>
                  ))}
                </dl>
                <Link to="/insurers" className="mt-4 inline-flex min-h-11 items-center gap-2 font-bold text-jade hover:underline">
                  睇保險公司名錄 <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>
              <div className="min-w-0 rounded-2xl bg-paper p-4 md:p-6 lg:col-span-8">
                <CoverageMatrix insurers={insurers} categories={categories} products={products} />
              </div>
            </div>
          </section>

          <section className="site-container flex flex-wrap items-center justify-center gap-5 py-12">
            <h2 className="h3-style text-ink">已經有心水產品？</h2>
            <button type="button" onClick={search.openSearch} className="btn-primary">
              <Search size={17} aria-hidden="true" /> 搜尋產品
            </button>
          </section>
        </>
      )}
    </>
  );
}
