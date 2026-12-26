import type { Product } from "@/types/insurance";
import { recordStateLabel } from "@/lib/record-state-label";

/** Always visible text (not title-only), so touch and keyboard users receive it too. */
export default function ProductRecordState({ product }: { product: Pick<Product, "record_status" | "id" | "identity_unconfirmed" | "service_only" | "product_name_zh"> }) {
  const label = recordStateLabel(product);
  if (!label) return null;
  return <span className="inline-flex w-fit max-w-full rounded border border-amber/30 bg-amber-wash px-2 py-1 text-xs font-semibold leading-normal text-ink">{label}</span>;
}
