import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import type { Product } from '@/types/insurance';
import { resolveCoverage } from '@/components/compare/canonical-benefits';
import { CoverageLimitCell, DocumentsCell, EvidenceStatusCell, ExclusionThemesCell, ExclusionsCell, KeyTermsCell, PlanTiersCell, PremiumNotesCell, PremiumRangeCell, SourceLinksCell } from '@/components/compare/cells';
import { COMPARE_GLOSSARY_NOTE } from '@/lib/evidence-status';

/** Semantic table. Differences are textual differences, never a product winner. */
export default function ComparisonGrid({ products, generatedAt }: { products: Product[]; spare?: boolean; generatedAt?: string }) {
  const [differencesOnly, setDifferencesOnly] = useState(false);
  const resolved = useMemo(() => resolveCoverage(products), [products]);
  const rows = [...resolved.matched, ...resolved.others].filter(row => !differencesOnly || new Set(row.limits.map(value => value?.trim() || '未提供')).size > 1);
  const group = (label: string) => <tr><th colSpan={products.length + 1} className="bg-paper-3 px-5 py-4 text-left text-lg font-bold text-ink">{label}</th></tr>;
  const row = (label: string, render: (p: Product, i: number) => ReactNode) => <tr className="border-b border-line"><th scope="row" className="compare-label-col sticky left-0 z-10 min-w-0 border-r border-line bg-paper px-3 py-5 text-left align-top text-base font-semibold text-ink fold:px-4">{label}</th>{products.map((p,i) => <td key={p.id} className="min-w-0 px-3 py-5 align-top text-base leading-relaxed text-ink fold:px-5">{render(p,i)}</td>)}</tr>;
  return <div>
    <label className="mb-4 flex min-h-11 items-center gap-3 text-base font-semibold text-ink"><input type="checkbox" checked={differencesOnly} onChange={e => setDifferencesOnly(e.target.checked)} disabled={products.length < 2} className="h-5 w-5 accent-[var(--jade)]" />保障項目只睇文字差異</label>
    <div className="overflow-x-auto rounded-xl border border-line" role="region" aria-label="保險資料比較表，可橫向捲動" tabIndex={0}>
      <table className="w-full min-w-[520px] table-fixed border-collapse fold:min-w-[640px] lg:min-w-[720px]">
        <caption className="bg-paper-2 px-5 py-4 text-left text-base leading-relaxed text-ink-soft">每欄係一份產品嘅總覽。比較上限、保費及自付費時，請核對計算期間、年齡、級別同地區。參考保費以本站快照列示，實際報價請向保險公司查詢。未提供唔等於不保。</caption>
        <thead><tr><th scope="col" className="compare-label-col border-b border-line bg-paper p-3 text-left text-base text-ink fold:p-4">核對項目</th>{products.map(p => <th key={p.id} scope="col" className="border-b border-line bg-paper p-3 text-left align-top text-base font-bold text-ink fold:p-4">{p.insurer_zh}<span className="mt-2 block text-sm font-normal leading-relaxed text-ink-soft">{p.product_name_zh || p.product_name}</span></th>)}</tr></thead>
        <tbody>
          {group('01 先睇級別同限制')}
          {row('產品所列級別', p => <PlanTiersCell product={p} />)}
          {row('不保主題（字面檢索）', p => <ExclusionThemesCell product={p} />)}
          {row('咩情況唔保？', p => <ExclusionsCell product={p} />)}
          {row('主要條款（含自付條件）', p => <KeyTermsCell product={p} />)}
          {group('02 再睇保障摘要')}
          {rows.map(benefit => <tr key={benefit.key} className="border-b border-line"><th scope="row" className="compare-label-col sticky left-0 z-10 min-w-0 border-r border-line bg-paper px-3 py-5 text-left align-top text-base font-semibold text-ink fold:px-4">{benefit.label}</th>{products.map((p,i) => <td key={p.id} className="px-3 py-5 align-top fold:px-5"><CoverageLimitCell limit={benefit.limits[i]} highlight={false} /></td>)}</tr>)}
          {rows.length === 0 && <tr><td colSpan={products.length + 1} className="p-5 text-base text-ink-soft">{differencesOnly ? '摘要文字沒有顯示差異，唔代表實際保障完全相同。' : '本站未提供可對照保障。請核對公司文件。'}</td></tr>}
          {group('03 最後核對保費同原文')}
          {row('參考保費（非報價）', p => <PremiumRangeCell product={p} />)}
          {row('保費有咩條件？', p => <PremiumNotesCell product={p} />)}
          {row('記錄的文件名稱', p => <DocumentsCell product={p} />)}
          {row('原文來源', p => <SourceLinksCell product={p} />)}
          {row('來源欄位狀態（非核實）', p => <EvidenceStatusCell product={p} generatedAt={generatedAt} />)}
        </tbody>
      </table>
    </div>
    <p className="mt-3 text-sm leading-relaxed text-ink-soft">
      {COMPARE_GLOSSARY_NOTE}
      {' '}
      <Link to="/guides" className="inline-flex min-h-11 items-center font-semibold text-jade underline underline-offset-2">
        投保指南・詞彙
      </Link>
    </p>
  </div>;
}
