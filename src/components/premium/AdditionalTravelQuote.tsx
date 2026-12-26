import { ArrowUpRight } from "lucide-react";
import { additionalTravelQuote } from "@/lib/travel-plan-rows";
import type { Product } from "@/types/insurance";

export default function AdditionalTravelQuote({ product }: { product: Product }) {
  const quote = additionalTravelQuote(product);
  if (!quote) return null;
  return <div data-quote-channel={quote.channel} className="mt-3 border-t border-line pt-2 text-sm">
    <p className="font-semibold text-ink">{quote.channel}渠道 · 另行報價</p>
    <dl className="divide-y divide-line">
      {quote.plans.map(plan => (
        <div key={plan} className="flex min-h-10 flex-wrap items-center justify-between gap-x-1">
          <dt>{plan}</dt>
          <dd><a href={quote.url} target="_blank" rel="noopener noreferrer"
            aria-label={quote.channel + " " + plan + "：查詢渠道報價"}
            className="inline-flex min-h-10 items-center gap-1 font-semibold text-jade underline underline-offset-4">
            渠道報價<ArrowUpRight aria-hidden="true" size={15} />
          </a></dd>
        </div>
      ))}
    </dl>
  </div>;
}
