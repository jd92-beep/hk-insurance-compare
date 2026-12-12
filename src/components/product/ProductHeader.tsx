import VerifiedPromotion from "@/components/VerifiedPromotion";
import { quotePathway } from "@/lib/quote-pathway";
import { labelForSourceUrl } from "@/components/product/vhis-utils";
import { ExternalLink } from "lucide-react";
import { Link } from "react-router";
import type { Product } from "@/types/insurance";
import { useCategories, useInsuranceData } from "@/providers/InsuranceDataProvider";
import HarbourBanner from "@/components/HarbourBanner";
import Breadcrumbs from "@/components/Breadcrumbs";
import CompareCTA from "@/components/product/CompareCTA";
import PremiumChip from "@/components/product/PremiumChip";
import { productLifecycle } from "@/lib/product-lifecycle";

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

function domainOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** 頁首官方文件快連：認得嘅 vhis.gov.hk 文件用標籤，否則用域名；最多 4 條 */
function quickDocLinks(product: Product): { url: string; text: string }[] {
  const links = (product.source_urls ?? []).map((url) => ({
    url,
    text: labelForSourceUrl(url)?.label ?? domainOf(url),
  }));
  // 同一標籤只留第一條，所有原始連結仍然可喺「官方來源」查閱。
  const seen = new Set<string>();
  return links
    .filter((l) => {
      if (seen.has(l.text)) return false;
      seen.add(l.text);
      return true;
    })
    .slice(0, 4);
}

export default function ProductHeader({ product, scopeName }: { product: Product; scopeName?: string }) {
  const categories = useCategories();
  const { generatedAt } = useInsuranceData();
  const category = categories.find((c) => c.id === product.category);
  const catName = category?.name_zh ?? product.category;
  const nameZh = product.product_name_zh || product.product_name;
  const series = deriveSeriesInfo(product, catName);
  const { isSeries } = series;
  const tiers = product.plan_tiers ?? [];
  const docs = product.documents_found ?? [];
  const sources = product.source_urls ?? [];
  const productType = (product as Product & { product_type?: string }).product_type;

  const { buyUrl, buyLabel } = quotePathway(product);
  const links = quickDocLinks(product);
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
        {!isSeries && (
          <p className="break-words">
            {product.insurer_zh} {product.insurer}
            {product.product_name && product.product_name !== nameZh && ` · ${product.product_name}`}
          </p>
        )}
        {scopeName && <p className="break-words font-bold">計劃詳情：{scopeName}</p>}
      </HarbourBanner>

      <div className="site-container grid items-start gap-6 py-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-10">
        <div className="min-w-0">
          {isSeries && !scopeName && (
            <div className="mb-5">
              <h2 className="font-bold text-ink">系列包括 {plans.length} 個計劃</h2>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-soft marker:text-jade">
                {plans.map(name => <li key={name} className="break-words">{name}</li>)}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-ink-soft">
            {!scopeName && <PremiumChip available={product.premium_available} className="text-sm text-ink" />}
            {productType && <span className="font-semibold">{productType}</span>}
            {docs.length > 0 && <span className="break-words">收錄文件：{docs.join("、")}</span>}
          </div>
          {productLifecycle(product).status === "unverified" && (
            <p role="note" className="mt-4 border-l-4 border-amber bg-amber-wash p-3 text-sm leading-relaxed text-ink">
              這份資料尚未完成逐項核實；部分內容可能已核對，保障、保費及適用條件請按來源再確認。
            </p>
          )}
          {!scopeName && <VerifiedPromotion product={product} />}
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
            <CompareCTA productId={product.id} fromPlan={!!scopeName} className="w-full sm:w-auto" />
            {buyUrl && (
              <a
                href={buyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1.5 font-bold text-jade underline-offset-4 hover:underline"
              >
                {buyLabel ?? "往官網即時報價／核對"} <ExternalLink size={16} aria-hidden="true" />
              </a>
            )}
            {sources[0] && sources[0] !== buyUrl && (
              <a
                href={sources[0]}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1.5 font-bold text-jade underline-offset-4 hover:underline"
              >
                睇官方產品頁 <ExternalLink size={16} aria-hidden="true" />
              </a>
            )}
          </div>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            本站唔提供即時保費試算。快照文字／年齡表只係參考；真正報價請用保險公司官網。
          </p>
        </div>

        <aside aria-label="來源參考" className="min-w-0 border-t border-line pt-5 text-sm text-ink-soft lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
          <h2 className="text-base font-bold text-ink">來源參考</h2>
          <p className="mt-1">整理自保險公司官方文件快照，唔代表現行版本已逐條核實。資料僅供參考，以官方文件為準。</p>
          <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 [&>dd]:break-words [&>dd]:text-right [&>dd]:font-semibold [&>dd]:text-ink">
            <dt>保險公司</dt>
            <dd>{product.insurer} {product.insurer_zh}</dd>
            <dt>類別</dt>
            <dd><Link to={`/category/${product.category}`} className="text-jade hover:underline">{catName}</Link></dd>
            <dt>計劃層級數</dt>
            <dd>{tiers.length} 個</dd>
            {series.certCodes.length > 0 && (
              <>
                <dt>認可編號</dt>
                <dd>{series.certCodes.join("、")}</dd>
              </>
            )}
            <dt>官方文件</dt>
            <dd>{docs.length} 份</dd>
            <dt>資料快照</dt>
            <dd>{generatedAt}</dd>
          </dl>
          {sources.length > 0 && (
            <ul aria-label="官方來源" className="mt-3 flex flex-wrap gap-x-4 border-t border-line pt-1">
              {links.map(({ url, text }) => (
                <li key={url} className="min-w-0">
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center gap-1 font-bold text-jade underline-offset-4 hover:underline"
                  >
                    <span className="[overflow-wrap:anywhere]">{text}</span>
                    <ExternalLink className="shrink-0" size={14} aria-hidden="true" />
                  </a>
                </li>
              ))}
              {sources.length > links.length && (
                <li className="basis-full">
                  <a className="font-semibold text-jade hover:underline" href="#pd-sources">
                    另有 {sources.length - links.length} 條來源，見下方「官方來源」
                  </a>
                </li>
              )}
            </ul>
          )}
        </aside>
      </div>
    </>
  );
}
