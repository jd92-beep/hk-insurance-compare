import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, FileText, Shuffle } from "lucide-react";
import { Link } from "react-router";
import type { Product } from "@/types/insurance";
import { useCategories, useProductDirectory } from "@/providers/InsuranceDataProvider";
import { usePolicySet } from "@/hooks/use-policy-set";
import { CATEGORY_ORDER } from "@/lib/categories";
import { presetsFor } from "@/lib/compare-presets";
import { isReferenceOnlyProduct } from "@/lib/product-availability";
import { resolveCoverage } from "@/components/compare/canonical-benefits";

/** Preview same-category sets before opening the full comparison. */
export default function CompareStarter({ onStart }: { onStart: (ids: string[]) => void }) {
  const categories = useCategories();
  const directory = useProductDirectory();
  const ordered = useMemo(
    () =>
      [...categories].sort(
        (a, b) => CATEGORY_ORDER.indexOf(a.id as (typeof CATEGORY_ORDER)[number]) - CATEGORY_ORDER.indexOf(b.id as (typeof CATEGORY_ORDER)[number]),
      ),
    [categories],
  );
  const [catId, setCatId] = useState("travel");
  const [setIdx, setSetIdx] = useState(0);
  const { data, error, loading, retry } = usePolicySet(directory.filter(p => p.category === catId).map(p => p.id));
  const all = useMemo(() => data?.products ?? [], [data]);
  const sets = useMemo(() => presetsFor(catId, all), [catId, all]);
  const preset = sets[Math.min(setIdx, sets.length - 1)];
  const products = useMemo(
    () => (preset ? preset.ids.map((id) => all.find((p) => p.id === id && !isReferenceOnlyProduct(p))).filter((p): p is Product => Boolean(p)) : []),
    [preset, all],
  );
  const coverage = useMemo(() => (products.length ? resolveCoverage(products).matched.slice(0, 2) : []), [products]);
  const catName = categories.find((c) => c.id === catId)?.name_zh ?? "";

  const pick = (id: string) => {
    setCatId(id);
    setSetIdx(0);
  };

  return (
    <section className="site-container pb-14" aria-labelledby="preset-title">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div>
          <h2 id="preset-title" className="text-xl font-bold text-ink">試吓比較同類產品</h2>
          {preset && (
            <p className="mt-1 text-sm text-ink-soft">
              {preset.basis === "editorial" ? "編輯示例組合" : "按資料欄位選出"}，唔係排名或推薦。
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <label className="flex flex-wrap items-center gap-2 text-sm font-bold text-ink">
            保險類別
            <select
              className="min-h-11 max-w-full rounded-lg border border-line-strong bg-paper px-3 text-base font-semibold"
              value={catId}
              onChange={event => pick(event.target.value)}
            >
              {ordered.map(c => <option key={c.id} value={c.id}>{c.name_zh}</option>)}
            </select>
          </label>
          {sets.length > 1 && (
            <div className="flex items-center gap-2 text-sm font-bold text-ink-soft">
              <button
                type="button"
                onClick={() => setSetIdx((i) => (i - 1 + sets.length) % sets.length)}
                className="inline-flex size-11 items-center justify-center rounded-lg border border-line text-jade hover:bg-jade-wash"
                aria-label="上一組"
              >
                <ArrowLeft size={16} aria-hidden="true" />
              </button>
              <span aria-live="polite" className="tabular-nums">
                第 {Math.min(setIdx, sets.length - 1) + 1} / {sets.length} 組
              </span>
              <button
                type="button"
                onClick={() => setSetIdx((i) => (i + 1) % sets.length)}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-jade-wash px-3 text-jade transition-colors hover:bg-jade hover:text-paper"
              >
                <Shuffle size={15} aria-hidden="true" /> 換一組
              </button>
            </div>
          )}
        </div>
      </div>

      {loading ? <p role="status" className="py-10 text-ink-soft">載入呢個類別嘅示例…</p>
        : error ? <p role="alert" className="py-10 text-ink-soft">{error} <button type="button" className="btn-ghost min-h-11" onClick={retry}>重試</button></p>
        : products.length === 0 ? (
        <p className="py-10 text-ink-soft">呢個類別暫時未有足夠附來源摘要作示例。你可以自己揀產品，或者轉另一個類別。</p>
      ) : (
        <>
          <div className={`grid gap-x-8 divide-y divide-line md:divide-y-0 ${products.length === 2 ? "md:grid-cols-2" : "md:grid-cols-3"}`}>
            {products.map((p, i) => (
              <article key={p.id} className="flex min-w-0 flex-col py-5">
                <p className="text-sm font-semibold text-jade">
                  {p.insurer_zh} {p.insurer}
                </p>
                <h3 className="mt-1 break-words text-lg font-bold leading-snug text-ink md:min-h-[2.75em]">
                  <Link to={`/product/${p.id}`} className="underline-offset-4 hover:underline">
                    {p.product_name_zh || p.product_name}
                  </Link>
                </h3>
                <dl className="mt-4 grid flex-1 content-start gap-3 text-sm">
                  <div>
                    <dt className="text-ink-soft">產品參考保費</dt>
                    <dd className="mt-0.5 line-clamp-2 font-bold text-ink">{p.premium_available ? p.premium_range : "此比較示例未列參考保費"}</dd>
                  </div>
                  {coverage.map(row => (
                    <div key={row.key}>
                      <dt className="text-ink-soft">{row.label}</dt>
                      <dd className="mt-0.5 line-clamp-2 text-ink">{row.limits[i] ?? "未有摘要"}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-4 flex items-center gap-1.5 border-t border-line pt-2 text-sm text-ink-soft">
                  <FileText size={15} aria-hidden="true" /> {p.documents_found?.length ?? 0} 份官方文件
                  <Link to={`/product/${p.id}`} className="ml-auto inline-flex min-h-11 items-center gap-1 font-bold text-jade hover:underline">
                    詳情 <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </p>
              </article>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4 py-3">
            <button type="button" onClick={() => onStart(products.map((p) => p.id))} className="btn-primary">
              開始呢個比較 <ArrowRight size={18} aria-hidden="true" />
            </button>
            <Link to={`/category/${catId}`} className="btn-ghost">
              睇全部{catName}
            </Link>
          </div>
        </>
      )}
      <p className="mx-auto mt-6 max-w-[46em] text-sm leading-relaxed text-ink-soft">
        揀選方法：有編輯示例組合嘅類別先顯示示例；其餘按本站記錄嘅保費、來源欄位、保障摘要同文件數量揀，每間公司一份。欄位存在唔代表內容已核實。
        本站冇銷量數據，呢啲唔係人氣排名或推薦；保障同保費以官方文件為準。
      </p>
      <p className="mt-5 text-center text-sm text-ink-soft">
        亦可以去
        <Link to="/categories" className="mx-1 font-bold text-jade hover:underline">
          保險類別
        </Link>
        撳「加入比較」，最多 3 份並排。
      </p>
    </section>
  );
}
