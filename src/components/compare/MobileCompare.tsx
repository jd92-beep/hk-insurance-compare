import { AIA_DEDUCTIBLE_CONFLICT } from "@/lib/vhis-aia-conflicts";
import { hideUnavailablePremium } from "@/lib/record-state-label";
import ProductRecordState from "@/components/ProductRecordState";
import { useMemo } from 'react';
import PremiumExample from "@/components/premium/PremiumExample";
import { Link } from 'react-router';
import { getInsurerColor } from "@/lib/insurer-colors";
import { X } from 'lucide-react';
import type { Product } from '@/types/insurance';
import { repeatsTravelSample, travelPreview } from "@/lib/travel-plan-rows";
import { compareEvidence } from "./benefit-sources";
import { BenefitCell } from './BenefitCells';
import { QuoteLink, TravelPlanPrices } from './TravelPlanPrices';
import { pendingIdentity, purchaseUrl } from '@/lib/product-availability';
import { ExclusionThemesCell, ExclusionsCell, KeyTermsCell, PremiumNotesCell, PremiumRangeCell } from '@/components/compare/cells';
import EvidenceChip from '@/components/EvidenceChip';
import { useInsuranceData } from '@/providers/InsuranceDataProvider';

function ProductHeading({ product }: { product: Product }) {
  return (
    <h3 className="mb-2 text-base font-bold text-ink">
      <span className="font-medium text-ink-soft">{product.insurer_zh} · </span>
      {product.product_name_zh || product.product_name}
    </h3>
  );
}

/** On a phone, put every selected product under the same question; no memory-heavy A/B/C tab switching. */
export default function MobileCompare({ products, onRemove }: { products: Product[]; onRemove?: (id: string, button: HTMLButtonElement) => void }) {
  const { benefits, clauses } = useMemo(() => compareEvidence(products), [products]);
  const { generatedAt } = useInsuranceData();
  return <div className="space-y-5">
    <section aria-label="級別及參考保費" className="overflow-hidden rounded-xl border border-line bg-paper">
      <h2 className="bg-paper-2 p-4 text-lg font-bold text-ink">{products.some(p => p.category === 'travel') ? '計劃級別及參考保費' : '產品所列級別'}</h2>
      {products.map(product => <div key={product.id} className="border-t-[3px] p-4" style={{ borderColor: getInsurerColor(product.insurer) }}>
        <div className="flex items-start justify-between gap-2">
          <Link to={`/product/${product.id}`} className="min-w-0 underline decoration-jade/50 underline-offset-4">
            <ProductHeading product={product} />
            <ProductRecordState product={product} />
          </Link>
          {onRemove && <button type="button" onClick={event => onRemove(product.id, event.currentTarget)} data-compare-remove={product.id}
            aria-label={`移除 ${product.product_name_zh || product.product_name}`}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-line text-ink">
            <X size={18} aria-hidden="true" />
          </button>}
        </div>
        <TravelPlanPrices product={product} />
      </div>)}
    </section>
    <h2 className="text-lg font-bold text-ink">重點保障</h2>
    {benefits.map((benefit, i) => (
      <details key={benefit.key} open={i === 0} className="rounded-xl border border-line bg-paper px-4 py-2">
        <summary className="min-h-11 cursor-pointer py-2 text-base font-bold text-ink">
          {benefit.label}
          {benefit.key === "deductible" && benefit.entries.some(group =>
            group.some(e => e.review && e.item.includes(AIA_DEDUCTIBLE_CONFLICT.cert))
          ) && <span className="ml-2 rounded-md bg-amber-wash px-1.5 py-1 text-xs text-ink">有官方資料差異</span>}
        </summary>
        {products.map((product, index) => (
          <div key={product.id} className="border-t border-line py-4">
            <ProductHeading product={product} />
            <BenefitCell benefit={benefit} product={product} index={index} />
          </div>
        ))}
      </details>
    ))}
    <details className="rounded-xl border border-line bg-paper p-4">
      <summary className="min-h-11 cursor-pointer py-2 text-lg font-bold text-ink">主要條款及自付條件</summary>
      {products.map((product, i) => (
        <div key={product.id} className="space-y-3 border-t border-line py-4">
          <ProductHeading product={product} />
          <KeyTermsCell product={product} sources={clauses[i].key_terms} />
        </div>
      ))}
    </details>
    <section className="rounded-xl border border-line bg-paper" aria-label="不保主題比較">
      <h2 className="border-b border-line bg-paper-2 px-4 py-4 text-lg font-bold text-ink">不保主題（字面檢索）</h2>
      {products.map(product => (
        <div key={product.id} className="border-b border-line p-4 last:border-0">
          <ProductHeading product={product} />
          <ExclusionThemesCell product={product} />
        </div>
      ))}
    </section>
    <section className="rounded-xl border border-line bg-paper" aria-label="不保事項比較">
      <h2 className="border-b border-line bg-paper-2 px-4 py-4 text-lg font-bold text-ink">咩情況唔保？</h2>
      {products.map((product, i) => (
        <div key={product.id} className="border-b border-line p-4 last:border-0">
          <ProductHeading product={product} />
          <ExclusionsCell product={product} sources={clauses[i].exclusions} />
        </div>
      ))}
    </section>
    <section className="rounded-xl border border-line bg-paper" aria-label="參考保費比較">
      <h2 className="border-b border-line bg-paper-2 p-4 text-lg font-bold text-ink">參考保費（唔係即時報價）</h2>
      {products.map(product => (
        <div key={product.id} className="border-b border-line p-4 last:border-0">
          <ProductHeading product={product} />
          {!hideUnavailablePremium(product) && !travelPreview(product) && <PremiumExample product={product} />}
          {!hideUnavailablePremium(product) && !repeatsTravelSample(product) && <PremiumRangeCell product={product} />}
          <PremiumNotesCell product={product} />
          {product.category !== "travel" && !product.plan_official_urls && purchaseUrl(product) &&
            <div className="mt-2"><QuoteLink product={product} /></div>}
          {product.category !== "travel" && product.plan_official_urls && purchaseUrl(product) &&
            <Link to={`/product/${encodeURIComponent(product.id)}#pd-tiers`} className="mt-2 inline-flex min-h-11 items-center text-base font-semibold text-jade underline">
              分計劃睇官網
            </Link>}
          <EvidenceChip product={product} generatedAt={generatedAt} className="mt-2" />
          <Link to={`/product/${product.id}`} className="mt-3 inline-flex min-h-11 items-center text-base font-semibold text-jade underline">
            {pendingIdentity(product) ? "查看待核原因" : "查看產品資料及來源"}
          </Link>
        </div>
      ))}
    </section>
  </div>;
}
