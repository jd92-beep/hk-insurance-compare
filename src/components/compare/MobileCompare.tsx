import { useMemo } from 'react';
import { Link } from 'react-router';
import { X } from 'lucide-react';
import type { Product } from '@/types/insurance';
import { resolveCoverage } from '@/components/compare/canonical-benefits';
import { CoverageLimitCell, ExclusionThemesCell, ExclusionsCell, KeyTermsCell, PlanTiersCell, PremiumRangeCell } from '@/components/compare/cells';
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
export default function MobileCompare({ products, onRemove }: { products: Product[]; onRemove?: (id: string) => void }) {
  const resolved = useMemo(() => resolveCoverage(products), [products]);
  const { generatedAt } = useInsuranceData();
  return <div className="space-y-5">
    <section aria-label="已選產品" className="space-y-3">{products.map((p,i) => <article key={p.id} className="depth-surface rounded-xl border border-line bg-paper p-4"><div className="flex items-start justify-between gap-3"><div className="min-w-0 flex-1"><p className="text-base font-bold text-ink">{String.fromCharCode(65+i)} · {p.insurer_zh}</p><Link to={`/product/${p.id}`} className="mt-2 block text-base leading-relaxed text-jade underline">{p.product_name_zh || p.product_name}</Link><EvidenceChip product={p} generatedAt={generatedAt} className="mt-2" /></div>{onRemove && <button type="button" onClick={() => onRemove(p.id)} aria-label={`移除 ${p.product_name_zh || p.product_name}`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-line text-ink hover:bg-paper-2"><X size={20} aria-hidden="true" /></button>}</div></article>)}</section>
    <p className="rounded-xl border border-amber/30 bg-amber/5 p-4 text-base leading-relaxed text-ink">以下逐份顯示產品總覽。比較上限、保費及自付費時，請核對計算期間、年齡、級別同地區。未提供唔等於不保。</p>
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
      {products.map(product => (
        <div key={product.id} className="border-b border-line p-4 last:border-0">
          <ProductHeading product={product} />
          <ExclusionsCell product={product} />
        </div>
      ))}
    </section>
    <details className="rounded-xl border border-line bg-paper p-4">
      <summary className="min-h-11 cursor-pointer py-2 text-lg font-bold text-ink">產品所列級別及主要條款</summary>
      {products.map(product => (
        <div key={product.id} className="space-y-3 border-t border-line py-4">
          <ProductHeading product={product} />
          <PlanTiersCell product={product} />
          <KeyTermsCell product={product} />
        </div>
      ))}
    </details>
    {[...resolved.matched, ...resolved.others].map(benefit => (
      <details key={benefit.key} className="rounded-xl border border-line bg-paper p-4">
        <summary className="min-h-11 cursor-pointer py-2 text-lg font-bold text-ink">{benefit.label}</summary>
        {products.map((product, index) => (
          <div key={product.id} className="border-t border-line py-4">
            <ProductHeading product={product} />
            <CoverageLimitCell limit={benefit.limits[index]} highlight={false} />
          </div>
        ))}
      </details>
    ))}
    <section className="rounded-xl border border-line bg-paper" aria-label="參考保費比較">
      <h2 className="border-b border-line bg-paper-2 p-4 text-lg font-bold text-ink">參考保費（唔係即時報價）</h2>
      {products.map(product => (
        <div key={product.id} className="border-b border-line p-4 last:border-0">
          <ProductHeading product={product} />
          <PremiumRangeCell product={product} />
          <Link to={`/product/${product.id}`} className="mt-3 inline-flex min-h-11 items-center text-base font-semibold text-jade underline">
            核對完整條款及來源
          </Link>
        </div>
      ))}
    </section>
  </div>;
}
