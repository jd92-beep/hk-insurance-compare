import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router";
import type { Product } from "@/types/insurance";
import { purchaseUrl } from "@/lib/product-availability";
import { travelPlanRows } from "@/lib/travel-plan-rows";
import { PlanTiersCell } from "./cells";

export function QuoteLink({ product, label = "官網報價" }: { product: Product; label?: string }) {
  const url = purchaseUrl(product);
  if (!url) return <span className="text-sm text-ink-soft">保費待核</span>;
  return <a href={url} target="_blank" rel="noopener noreferrer"
    aria-label={product.insurer_zh + "：" + label}
    className="inline-flex min-h-8 items-center gap-1 font-semibold text-jade underline decoration-jade/50 underline-offset-4 hover:decoration-jade">
    {label}<ArrowUpRight size={15} aria-hidden="true" />
  </a>;
}

export function TravelPlanPrices({ product }: { product: Product }) {
  const sample = travelPlanRows(product);
  if (!sample) return <PlanTiersCell product={product} />;
  const source = sample.source;
  const linkClass = "inline-flex min-h-8 items-center font-semibold text-jade hover:underline";
  return <div data-plan-schedule={product.id}>
    <p className="pb-1 text-sm font-semibold text-ink-soft">{sample.basis}</p>
    <dl className="divide-y divide-line">
      {sample.rows.map(({ name, price }) => (
        <div key={name} className="flex min-h-10 flex-wrap items-baseline justify-between gap-x-1 py-1.5">
          <dt className="text-sm font-semibold text-ink">{name}</dt>
          <dd className="ml-auto text-right font-bold tabular-nums text-ink">
            {price ?? <span className="text-sm"><QuoteLink product={product} /></span>}
          </dd>
        </div>
      ))}
    </dl>
    {sample.note && <p className="pt-1 text-sm leading-relaxed text-ink-soft">{sample.note}</p>}
    <div className="mt-1 flex flex-wrap items-center gap-x-4 text-sm">
      {source && (sample.local
        ? <Link to={source} className={linkClass}>查保費表</Link>
        : source === purchaseUrl(product) ? null
        : <a href={source} className={linkClass} target="_blank" rel="noopener noreferrer">查保費來源 ↗</a>)}
      {source && sample.rows.every(r => r.price) && purchaseUrl(product) && <QuoteLink product={product} />}
      <Link to={`/product/${product.id}#pd-tiers`} className={linkClass}>計劃詳情</Link>
    </div>
  </div>;
}
