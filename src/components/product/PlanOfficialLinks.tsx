import { ExternalLink } from "lucide-react";
import type { Product } from "@/types/insurance";
import { comparableTiers } from "@/lib/plan-scope";
import { purchaseUrl, withPlanDestination } from "@/lib/product-availability";

/** A series is not a single quote path. Do not silently default to its standard plan. */
export default function PlanOfficialLinks({ product }: { product: Product }) {
  const tiers = comparableTiers(product);
  return (
    <nav aria-label="按計劃前往保險公司官網" className="mt-3 flex flex-wrap items-center gap-x-4">
      <span className="font-bold text-ink">分計劃睇官網</span>
      {tiers.map(tier => {
        const key = tier.code ?? tier.fullName;
        const url = purchaseUrl(withPlanDestination(product, key));
        return url ? <a key={tier.id} href={url} target="_blank" rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-jade underline">
          {tier.name}{tier.code && ` · ${tier.code}`}{tier.renewalOnly && !tier.name.includes("只供") && "（只供續保）"} <ExternalLink size={13} aria-hidden="true" />
        </a> : null;
      })}
    </nav>
  );
}
