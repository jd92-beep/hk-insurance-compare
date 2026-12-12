import { StampSealIcon } from "@/components/StampSealIcon";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router";
import { useProducts } from "@/providers/InsuranceDataProvider";
import { isReferenceOnlyProduct } from "@/lib/product-availability";
import { canonicalBenefitsFor } from "@/components/compare/canonical-benefits";
import type { Product } from "@/types/insurance";

/** Prefer a non-reference, non-archived product from the same category. */
function pickFeatured(travel: Product[]): Product[] {
  const active = travel.filter((p) => !isReferenceOnlyProduct(p) && p.record_status !== "archived");
  const pool = active.length >= 2 ? active : travel.filter((p) => !isReferenceOnlyProduct(p));
  // Stable order: more coverage rows first, then id for determinism (not a quality rank).
  return [...pool]
    .sort((a, b) => (b.coverage?.length ?? 0) - (a.coverage?.length ?? 0) || a.id.localeCompare(b.id))
    .slice(0, 3);
}

function coverageByKeywords(p: Product, keywords: string[]): string {
  for (const kw of keywords) {
    const hit = (p.coverage ?? []).find((c) => c.item.includes(kw));
    if (hit) return hit.limit;
  }
  return "未提供";
}

/** S5 精選比較預覽 —示範用，唔係推薦。 */
export default function FeaturedCompare() {
  const travel = useProducts("travel");
  const featured = pickFeatured(travel);
  const benefits = canonicalBenefitsFor("travel");
  const cancelKw = benefits.find((b) => b.id === "cancellation")?.keywords ?? ["取消旅程"];
  const medicalKw = benefits.find((b) => b.id === "medical")?.keywords ?? ["醫療"];

  const rows: { label: string; render: (p: Product) => string }[] = [
    { label: "保費（快照）", render: (p) => (p.premium_available ? p.premium_range : "官網報價／未公開") },
    { label: "醫療摘要", render: (p) => coverageByKeywords(p, medicalKw) },
    { label: "取消旅程", render: (p) => coverageByKeywords(p, cancelKw) },
    { label: "文件數", render: (p) => `${p.documents_found?.length ?? 0} 份` },
  ];

  if (featured.length < 2) return null;

  return (
    <section id="example" className="bg-paper-2">
      <div className="site-container grid items-center gap-8 py-12 md:py-16 lg:grid-cols-[1fr_2fr] lg:gap-12">
        <div>
          <h2 className="home-title">同一程旅行，保障有咩分別？</h2>
          <p className="mt-4 max-w-prose text-ink-soft">
            並排睇旅遊保險嘅參考保費同保障摘要。呢幾份只係示例，唔係推薦。實際保障範圍同限制請核對原文。
          </p>
          <Link to={"/compare?ids=" + featured.map(p => p.id).join(",")} className="btn-primary mt-6">
            睇詳細比較 <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
        <div className="min-w-0 overflow-x-auto rounded-2xl border bg-white" tabIndex={0} role="region" aria-label="旅遊保險比較示例">
          <table className="w-full min-w-[640px] table-fixed text-left text-sm leading-relaxed">
            <caption className="sr-only">旅遊保險示範比較（非推薦）</caption>
            <thead>
              <tr className="bg-jade-wash">
                <th scope="col" className="sticky left-0 w-28 bg-jade-wash p-4">比較項目</th>
                {featured.map(p => (
                  <th key={p.id} scope="col" className="p-4 align-top">
                    <Link className="text-base text-jade hover:underline" to={"/product/" + p.id}>{p.insurer_zh}
                      <span className="mt-1 block text-sm font-medium text-ink">{p.product_name_zh || p.product_name}</span>
                    </Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(row => (
                <tr key={row.label} className="border-t">
                  <th scope="row" className="sticky left-0 bg-white p-4">{row.label}</th>
                  {featured.map(p => <td className="break-words p-4" key={p.id}>{row.render(p)}</td>)}
                </tr>
              ))}
              <tr className="border-t">
                <th scope="row" className="sticky left-0 bg-white p-4">參考來源</th>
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
