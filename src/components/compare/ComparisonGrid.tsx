import { hideUnavailablePremium } from "@/lib/record-state-label";
import { useMemo, type ReactNode } from "react";
import { usePolicyDate } from "@/hooks/use-policy-calendar";
import PremiumExample from "@/components/premium/PremiumExample";
import { premiumExamples } from "@/lib/premium-sample";
import type { Product } from "@/types/insurance";
import { repeatsTravelSample, travelPreview } from "@/lib/travel-plan-rows";
import { compareEvidence } from "./benefit-sources";
import { BenefitGroup } from "./BenefitCells";
import { TravelPlanPrices } from "./TravelPlanPrices";
import {
  DocumentsCell, EvidenceStatusCell, ExclusionThemesCell, ExclusionsCell, KeyTermsCell,
  PremiumNotesCell, PremiumRangeCell, SourceLinksCell,
} from "./cells";

export default function ComparisonGrid({ products, generatedAt }: { products: Product[]; generatedAt?: string }) {
  const today = usePolicyDate();
  const { benefits, clauses } = useMemo(() => compareEvidence(products), [products]);
  const travel = products.some(p => p.category === "travel");
  const group = (label: string) => <tr>
    <th colSpan={products.length + 1} className="bg-paper-3 px-5 py-3 text-left text-lg font-bold text-ink">{label}</th>
  </tr>;
  const row = (label: string, render: (p: Product, i: number) => ReactNode, key = label) => (
    <tr key={key} className="border-b border-line">
      <th scope="row" className="compare-label-col sticky left-0 z-10 border-r border-line bg-paper px-3 py-4 text-left align-top text-base font-semibold text-ink fold:px-4">{label}</th>
      {products.map((p, i) => (
        <td key={p.id} className="min-w-0 border-l border-line px-3 py-4 align-top text-base leading-relaxed text-ink lg:px-5">{render(p, i)}</td>
      ))}
    </tr>
  );
  return (
    <div className="overflow-x-auto rounded-xl border border-line" role="region" aria-label="保險資料比較表，可橫向捲動" tabIndex={0}>
      <table className="w-full table-fixed border-collapse" style={{ minWidth: 144 + products.length * 220 }}>
        <caption className="sr-only">按產品比較計劃級別、保障、主要條款及保費來源</caption>
        {/* The visible sticky selector above shares the same column widths. */}
        <thead><tr>
          <th scope="col" className="compare-label-col p-0"><span className="sr-only">比較項目</span></th>
          {products.map(p => <th key={p.id} scope="col" className="p-0">
            <span className="sr-only">{p.insurer_zh} · {p.product_name_zh || p.product_name}</span>
          </th>)}
        </tr></thead>
        <tbody>
          {group("01 重點保障")}
          {row(travel ? "計劃級別及參考保費" : "產品所列級別", p => <TravelPlanPrices product={p} />)}
          {!benefits.length && <tr><td colSpan={products.length + 1} className="p-5 text-base text-ink-soft">未核到可並排對照嘅保障，請查閱下方產品文件。</td></tr>}
        </tbody>
        {benefits.map(benefit => <BenefitGroup key={benefit.key} benefit={benefit} products={products} />)}
        <tbody>
          {group("02 主要條款及不保事項")}
          {row("主要條款及自付條件", (p, i) => <KeyTermsCell product={p} sources={clauses[i].key_terms} />)}
          {row("咩情況唔保？", (p, i) => <ExclusionsCell product={p} sources={clauses[i].exclusions} />)}
          {row("不保主題（字面檢索）", p => <ExclusionThemesCell product={p} />)}
        </tbody>
        <tbody>
          {group("03 保費條件及原文")}
          {products.some(p => !hideUnavailablePremium(p) && premiumExamples(p, undefined, today).length && !travelPreview(p, today)) && row("不同投保組合嘅保費例子", p =>
            hideUnavailablePremium(p) ? "未有可核實嘅新投保費" : travelPreview(p, today) ? "見上方計劃級別及參考保費。" :
              premiumExamples(p, undefined, today).length ? <PremiumExample product={p} /> : <span className="text-ink-soft">未有相同條件例子，請查下列保費資料。</span>)}
          {!products.every(repeatsTravelSample) && row("參考保費", p => <PremiumRangeCell product={p} />)}
          {row("保費有咩條件？", p => <PremiumNotesCell product={p} />)}
          {row("收錄文件", p => <DocumentsCell product={p} />)}
          {row("原文來源", p => <SourceLinksCell product={p} />)}
          {row("來源欄位狀態（非核實）", p => <EvidenceStatusCell product={p} generatedAt={generatedAt} />)}
        </tbody>
      </table>
    </div>
  );
}
