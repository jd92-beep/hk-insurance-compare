import { usePolicyDate } from "@/hooks/use-policy-calendar";
import { publicSourceLink } from "@/lib/public-source-link";
import { hideUnavailablePremium } from "@/lib/record-state-label";
import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router";
import type { Product } from "@/types/insurance";
import { purchaseUrl } from "@/lib/product-availability";
import { quoteDestination } from "@/lib/quote-destination";
import { travelPlanRows, travelPreview } from "@/lib/travel-plan-rows";
import { sampleAmount, sampleTimeContext, sampleTitle } from "@/lib/premium-sample";
import { PlanTiersCell } from "./cells";
import AdditionalTravelQuote from "@/components/premium/AdditionalTravelQuote";
import PremiumExample from "@/components/premium/PremiumExample";

export function QuoteLink({ product }: { product: Product }) {
  const { url, label } = quoteDestination(product);
  if (!url) return <span className="text-sm text-ink-soft">{label}</span>;
  return <a href={url} target="_blank" rel="noopener noreferrer"
    aria-label={product.insurer_zh + "：" + label}
    className="inline-flex min-h-8 items-center gap-1 font-semibold text-jade underline decoration-jade/50 underline-offset-4 hover:decoration-jade">
    {label}<ArrowUpRight size={15} aria-hidden="true" />
  </a>;
}

export function TravelPlanPrices({ product }: { product: Product }) {
  const now = usePolicyDate();
  if (hideUnavailablePremium(product)) return <PlanTiersCell product={product} />;
  const sample = travelPlanRows(product);
  if (!sample) return <PlanTiersCell product={product} />;
  const preview = travelPreview(product, now);
  if (preview && (preview.method === "published-table" || product.premium_trials?.length)) return <div data-plan-schedule={product.id}>
    <PremiumExample product={product} />
    <div className="flex flex-wrap items-center gap-x-4">
      <QuoteLink product={product} />
      <Link to={`/product/${product.id}#pd-tiers`} className="font-semibold text-jade hover:underline">計劃詳情</Link>
    </div>
    <AdditionalTravelQuote product={product} />
  </div>;
  const source = preview?.source ?? sample.source;
  const rows = preview ? preview.rows.map(r => ({ name: r.plan, price: sampleAmount(preview, r.noAge) })) : sample.rows;
  const linkClass = "inline-flex min-h-8 items-center font-semibold text-jade hover:underline";
  const directSchedule = <div data-plan-schedule={product.id} data-premium-example={preview?.method}>
    <p className="pb-1 text-sm font-semibold text-ink-soft">
      {preview ? <>{sampleTitle(preview)} · <time dateTime={preview.checked}>{preview.checked}</time></> : <>{sample.local && "公開費表例子 · "}{sample.basis}</>}
    </p>
    {preview && <p className="mb-1 text-sm leading-relaxed">{preview.scenario}</p>}
    {preview && <p className="mb-1 text-sm leading-relaxed text-ink-soft">{sampleTimeContext(preview)}</p>}
    <dl className="divide-y divide-line">
      {rows.map(({ name, price }) => (
        <div key={name} className="flex min-h-10 flex-wrap items-baseline justify-between gap-x-1 py-1.5">
          <dt className="text-sm font-semibold text-ink">{name}</dt>
          <dd className="ml-auto text-right font-bold tabular-nums text-ink">
            {price ?? <span className="text-sm"><QuoteLink product={product} /></span>}
          </dd>
        </div>
      ))}
    </dl>
    {(preview || sample.note) && <p className="pt-1 text-sm leading-relaxed text-ink-soft">{preview?.conditions ?? sample.note}</p>}
    <div className="mt-1 flex flex-wrap items-center gap-x-4 text-sm">
      {source && (sample.local
        ? <Link to={source} className={linkClass}>查保費表</Link>
        : source === purchaseUrl(product) ? null
        : publicSourceLink(source) ? <a href={publicSourceLink(source)!.url} className={linkClass} target="_blank" rel="noopener noreferrer">{publicSourceLink(source)!.sourcePageOnly ? "查來源頁（版本另核）" : "查保費來源"} ↗</a>
        : <Link to={`/documents?product=${encodeURIComponent(product.id)}`} className={linkClass}>查產品文件記錄</Link>)}
      {source && rows.every(r => r.price) && purchaseUrl(product) && <QuoteLink product={product} />}
      <Link to={`/product/${product.id}#pd-tiers`} className={linkClass}>計劃詳情</Link>
    </div>
  </div>;
  return <>{directSchedule}<AdditionalTravelQuote product={product} /></>;
}
