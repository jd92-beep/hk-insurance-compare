import { publicSourceLink } from "@/lib/public-source-link";
import ProductRecordState from "@/components/ProductRecordState";
import VerifiedPromotion from "@/components/VerifiedPromotion";
import { quotePathway } from "@/lib/quote-pathway";
import { Link } from "react-router";
import { ExternalLink } from "lucide-react";
import type { Product } from "@/types/insurance";
import { useCategories } from "@/providers/InsuranceDataProvider";
import HarbourBanner from "@/components/HarbourBanner";
import Breadcrumbs from "@/components/Breadcrumbs";
import { canOfferComparison } from "@/lib/product-availability";
import CompareCTA from "@/components/product/CompareCTA";
import PlanOfficialLinks from "@/components/product/PlanOfficialLinks";

/** 超長產品名（多計劃並列）門檻 — product.md 附錄 4 */
const LONG_NAME = 40;

/** 自願醫保認可編號（例如 F00040 / S00013） */
const CERT_CODE = /[SF]\d{5}/g;

/** 系列產品資訊（多計劃並列名 → 主標短名＋計劃全名列表） */
export function deriveSeriesInfo(product: Product, catName: string): {
  isSeries: boolean;
  /** 主標題：系列產品 → 「公司中文名 + 拉丁名 + 系列短名」，否則產品原名 */
  title: string;
  /** 各計劃全名（系列產品先用） */
  planNames: string[];
  /** 認可編號列表（自願醫保） */
  certCodes: string[];
} {
  const nameZh = product.product_name_zh || product.product_name;
  const isSeries = nameZh.length > LONG_NAME;
  const certCodes = [...new Set(nameZh.match(CERT_CODE) ?? [])];
  if (!isSeries) {
    return { isSeries, title: nameZh, planNames: [], certCodes };
  }
  const seriesBase =
    product.category === "medical" ? "自願醫保系列" : `${catName.replace(/（.*?）/g, "")}系列`;
  const title = `${product.insurer_zh} ${product.insurer} ${seriesBase}`.trim();
  const planNames = nameZh
    .split("／")
    .map((s) => s.trim())
    .filter(Boolean);
  return { isSeries, title, planNames, certCodes };
}

export default function ProductHeader({ product, scopeName }: { product: Product; scopeName?: string }) {
  const categories = useCategories();
  const category = categories.find((c) => c.id === product.category);
  const catName = category?.name_zh ?? product.category;
  const nameZh = product.product_name_zh || product.product_name;
  const series = deriveSeriesInfo(product, catName);
  const { isSeries } = series;
  const tiers = product.plan_tiers ?? [];
  const sources = product.source_urls ?? [];
  const firstSource = publicSourceLink(sources[0]);

  const { buyUrl, buyLabel } = quotePathway(product);
  const choosePlan = !scopeName && !!product.plan_official_urls;
  const plans = series.planNames.length ? series.planNames : tiers;

  return (
    <>
      <HarbourBanner scene="product" category={product.category} compact>
        <Breadcrumbs
          items={[
            { label: "首頁", to: "/" },
            { label: catName, to: `/category/${product.category}` },
            { label: "產品詳情" },
          ]}
        />
        <h1 className="[overflow-wrap:anywhere]">{series.title}</h1>
        <ProductRecordState product={product} />
        {!isSeries && (
          <p className="break-words">
            {product.insurer_zh} {product.insurer}
            {product.product_name && product.product_name !== nameZh && ` · ${product.product_name}`}
          </p>
        )}
        {scopeName && <p className="break-words font-bold">計劃詳情：{scopeName}</p>}
      </HarbourBanner>

      <div className="site-container py-4">
        {isSeries && !scopeName && (
          <details className="mb-3 text-sm">
            <summary className="cursor-pointer font-bold text-ink">系列包括 {plans.length} 個計劃</summary>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-ink-soft">
              {plans.map(name => <li key={name} className="break-words">{name}</li>)}
            </ul>
          </details>
        )}
        {!scopeName && <VerifiedPromotion product={product} />}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {product.canonical_product_id ? (
            <Link className="btn-primary min-h-11" to={`/product/${encodeURIComponent(product.canonical_product_id)}`}>
              查看正確分類的保障及保費
            </Link>
          ) : canOfferComparison(product) && <CompareCTA productId={product.id} fromPlan={!!scopeName} className="w-full sm:w-auto" />}
          {choosePlan ? <PlanOfficialLinks product={product} /> : buyUrl && (
            <a
              href={buyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 font-bold text-jade underline-offset-4 hover:underline"
            >
              {scopeName && product.plan_official_urls ? "睇該計劃官網" : buyLabel ?? "官方計劃及查詢途徑"} <ExternalLink size={16} aria-hidden="true" />
            </a>
          )}
          {!choosePlan && firstSource && firstSource.url !== buyUrl && (
            <a
              href={firstSource.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 font-bold text-jade underline-offset-4 hover:underline"
            >
              {firstSource.sourcePageOnly ? "睇官方來源頁" : "睇來源資料"} <ExternalLink size={16} aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </>
  );
}
