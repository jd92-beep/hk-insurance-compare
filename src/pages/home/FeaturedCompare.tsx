import { usePolicyDate } from "@/hooks/use-policy-calendar";
import { FEATURED_TRAVEL_IDS } from "@/lib/catalogue-release";
import { documentCount } from "@/lib/catalogue-sort";
import { featuredMatrix } from "@/lib/featured-lines";
import { QuoteLink } from "@/components/compare/TravelPlanPrices";
import { travelPlanRows, travelPreview } from "@/lib/travel-plan-rows";
import PremiumExample from "@/components/premium/PremiumExample";
import { getInsurerColor } from "@/lib/insurer-colors";
import { StampSealIcon } from "@/components/StampSealIcon";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router";
import { useProducts } from "@/providers/InsuranceDataProvider";
import { eligibleForRanking } from "@/lib/product-availability";
import { resolveCoverage } from "@/components/compare/canonical-benefits";
import type { Product } from "@/types/insurance";

// Fixed examples with different trip and annual assumptions. FWD and bolttech share one schedule;
// never select both merely because their catalogue rows are the longest.
function pickFeatured(travel: Product[]): Product[] {
  return FEATURED_TRAVEL_IDS.flatMap(id => {
    const product = travel.find(row => row.id === id);
    return product && eligibleForRanking(product) ? [product] : [];
  });
}

export function FeaturedPremium({ product }: { product: Product }) {
  const sample = travelPlanRows(product);
  const preview = travelPreview(product, usePolicyDate());
  const published = !sample?.source && preview?.method === "published-table";
  return <>
    <QuoteLink product={product} />
    {published && <PremiumExample product={product} />}
    {!sample?.source && !published && <p className="mt-1 text-sm text-ink-soft">此比較示例未列參考保費</p>}
    {sample?.source && <>
      <p className="mt-1 text-sm font-semibold text-ink-soft">{sample.local && "公開費表例子 · "}{sample.basis}</p>
      {sample.rows.map(row => <div key={row.name} className="flex justify-between gap-2 border-b border-line/60 py-1">
        <span>{row.name}</span><strong className="tabular-nums">{row.price}</strong>
      </div>)}
      <p className="mt-2 text-sm text-ink-soft">{sample.note}</p>
    </>}
  </>;
}

/** S5 精選比較預覽 —示範用，唔係推薦。 */
export default function FeaturedCompare() {
  const travel = useProducts("travel");
  const featured = pickFeatured(travel);
  const { matched } = resolveCoverage(featured);
  const groups = [
    { key: "medical", label: "醫療摘要" },
    { key: "cancellation", label: "取消旅程" },
  ].map(({ key, label }) => {
    const limits = matched.find(row => row.key === key)?.limits;
    return { key, label, rows: featuredMatrix(featured.map((_, i) => limits?.[i] ?? "待核對原文"), featured) };
  });
  const samePolicy = new Set(featured.map(p => p.coverage[0]?.source_url)).size < featured.length;
  if (featured.length < 2) return null;

  return (
    <section id="example" className="bg-paper-2">
      <div className="site-container grid gap-6 py-12 md:py-16">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><h2 className="home-title">旅遊保險，保障有咩分別？</h2>
          <p className="mt-4 max-w-prose text-ink-soft">
            各欄嘅目的地、日數同投保條件未必相同。單次同全年保費唔可以直接比價。以下只係示例，唔係推薦。
          </p>
          {samePolicy && <p className="mt-1 text-sm text-ink-soft">部分欄位引用同一份保障表，唔代表唔同保障。</p>}
          </div>
          <Link to={"/compare?ids=" + featured.map(p => p.id).join(",")} className="btn-primary mt-6">
            睇詳細比較 <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
        <p id="featured-compare-hint" className="-mb-4 text-sm font-semibold text-ink-soft min-[950px]:hidden">
          <span aria-hidden="true">↔ </span>左右滑動比較各計劃；用鍵盤可按左右方向鍵。
        </p>
        <div className="min-w-0 overflow-x-auto rounded-2xl border bg-white" tabIndex={0} role="region" aria-label="旅遊保險比較示例" aria-describedby="featured-compare-hint">
          <table className="w-full min-w-[870px] table-fixed text-left text-sm leading-relaxed">
            <caption className="sr-only">旅遊保險示範比較（非推薦）</caption>
            <thead>
              <tr className="bg-jade-wash">
                <th scope="col" className="sticky left-0 w-28 bg-jade-wash p-4">比較項目</th>
                {featured.map(p => (
                  <th key={p.id} scope="col" className="border-t-4 p-4 align-top" style={{ borderTopColor: getInsurerColor(p.insurer) }}>
                    <Link className="text-base text-jade hover:underline" to={"/product/" + p.id}>{p.insurer_zh}
                      <span className="mt-1 block text-sm font-medium text-ink">{p.product_name_zh || p.product_name}</span>
                    </Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr className="border-t">
                <th scope="row" className="sticky left-0 bg-white p-4 align-top">保費參考</th>
                {featured.map(p => <td className="border-l border-line p-4 align-top" key={p.id}>
                  <FeaturedPremium product={p} />
                </td>)}
              </tr>
            </tbody>
            {groups.map(({ key, label, rows }) => <tbody key={key} className="border-t" data-benefit={key}>
              {rows.map((row, i) => (
                <tr key={i}>
                  {i === 0 && <th scope="rowgroup" rowSpan={rows.length} className="sticky left-0 bg-white p-4 align-top">{label}</th>}
                  {row.map((lines, col) => <td className="border-l border-line px-4 align-top" key={featured[col].id}>
                    <div className={i === 0 ? "pt-3" : i === rows.length - 1 ? "pb-3" : ""}>
                      {lines.map((line, j) => "label" in line ? (
                        <div key={j} className="flex items-baseline justify-between gap-2 border-b border-line/60 py-1" data-plan-limit="">
                          <span>{line.label}</span><strong className="shrink-0 tabular-nums">{line.value}</strong>
                        </div>
                      ) : <p key={j} className={line.heading ? "py-1 font-semibold text-jade" : "py-1 text-ink-soft"}>{line.note}</p>)}
                    </div>
                  </td>)}
                </tr>
              ))}
            </tbody>)}
            <tbody>
              <tr className="border-t">
                <th scope="row" className="sticky left-0 bg-white p-4 align-top">收錄 PDF</th>
                {featured.map(p => <td key={p.id} className="border-l border-line p-4">{documentCount(p)} 份</td>)}
              </tr>
              <tr className="border-t">
                <th scope="row" className="sticky left-0 bg-white p-4 align-top">參考來源</th>
                {featured.map(p => (
                  <td key={p.id} className="p-3">
                    <Link to={"/documents?product=" + p.id} className="inline-flex items-center gap-2 font-bold text-jade hover:underline"
                      aria-label={p.insurer_zh + "：核對原文"}>
                      <StampSealIcon size={42} /> 核對原文
                    </Link>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
