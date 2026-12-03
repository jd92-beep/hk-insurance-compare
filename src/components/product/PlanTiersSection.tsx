import { Link } from "react-router";
import type { Product } from "@/types/insurance";
import { evidenceEntries, evidenceHref, sourceHref } from "@/lib/pdf-evidence";
import { scopePlanText } from "@/lib/plan-scope";
import type { PlanTierItem } from "@/components/product/plan-parser";
import SectionHeading from "@/components/product/SectionHeading";
import { renderTierText } from "@/components/product/tier-text";
import { cn } from "@/lib/utils";

export default function PlanTiersSection({
  product,
  tiers,
  selectedTier,
  onSelectTier,
}: {
  product: Product;
  tiers: PlanTierItem[];
  selectedTier: PlanTierItem | null;
  onSelectTier: (tierId: string | null) => void;
}) {
  if (!product.plan_tiers?.length) return null;

  const sources = new Map(
    evidenceEntries(product)
      .filter(entry => entry.kind === "coverage")
      .map(entry => [entry.index, evidenceHref(product.id, entry)]),
  );
  const benefitRows = (product.coverage ?? []).map((claim, index) => ({
    key: `coverage-${index}`,
    label: claim.item,
    href: sources.get(index),
    values: tiers.map(tier => scopePlanText(claim.limit, tier, tiers)),
  }));
  const premiumRows = [
    { key: "premium-range", label: "公開參考保費", text: product.premium_range },
    { key: "premium-notes", label: "保費基準及例子", text: product.premium_notes },
  ].filter((row, index, rows) => row.text && rows.findIndex(other => other.text?.trim() === row.text.trim()) === index)
    .map(row => ({
      key: row.key,
      label: row.label,
      href: undefined,
      values: tiers.map(tier => scopePlanText(row.text, tier, tiers, "premium")),
    }));
  const rows = [...benefitRows, ...premiumRows].filter(row => row.values.some(value => value?.kind === "tier"));
  const showMatrix = tiers.length > 1 && rows.length > 0;
  const official = sourceHref(product.source_urls?.[0]);

  return (
    <div>
      <SectionHeading index="03" title="計劃層級" />
      {(showMatrix || selectedTier) && (
        <div role="group" aria-label="睇指定計劃資料" className="mb-4 flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={!selectedTier}
            onClick={() => onSelectTier(null)}
            className={cn("chip min-h-11 cursor-pointer border font-bold", !selectedTier ? "bg-ink text-paper" : "border-line bg-paper")}
          >
            系列總覽
          </button>
          {tiers.map(tier => (
            <button
              key={tier.id}
              type="button"
              aria-pressed={selectedTier?.id === tier.id}
              onClick={() => onSelectTier(tier.id)}
              className={cn("chip min-h-11 cursor-pointer border font-bold", selectedTier?.id === tier.id ? "bg-ink text-paper" : "border-line bg-paper")}
            >
              {tier.name}
            </button>
          ))}
        </div>
      )}

      {!selectedTier && showMatrix && (
        <details className="mb-4 rounded-card border border-line bg-paper" open>
          <summary className="min-h-11 cursor-pointer px-4 py-3 font-bold text-ink">比較同一產品嘅計劃</summary>
          <div aria-label="計劃級別比較表" role="region" tabIndex={0} className="overflow-x-auto">
            <table className="w-full min-w-max border-collapse text-sm">
              <thead className="bg-paper-2">
                <tr className="border-y border-line">
                  <th scope="col" className="p-3 text-left">項目</th>
                  {tiers.map(tier => (
                    <th key={tier.id} scope="col" className="min-w-40 max-w-72 whitespace-normal p-3 text-left">
                      {tier.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(({ key, label, href, values }) => (
                  <tr key={key} className="border-b border-line last:border-b-0">
                    <th scope="row" className="p-3 text-left align-top font-medium">
                      {href ? <Link className="text-jade underline" to={href}>{label}</Link> : label}
                    </th>
                    {values.map((value, index) => (
                      <td key={tiers[index].id} className="min-w-40 max-w-72 whitespace-normal break-words p-3 align-top text-ink-soft">
                        {value?.kind === "tier" ? value.text :
                          value?.kind === "shared" ? "共用資料見保障一覽" : "此級別未有可核對資料"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
      {!selectedTier && (
        <ul aria-label="系列級別資料" className="space-y-2">
          {Array.from(new Set(product.plan_tiers)).filter(line => line.trim()).map(line => (
            <li key={line} className="rounded-card border border-line bg-paper p-4 leading-relaxed text-ink">
              {renderTierText(line)}
            </li>
          ))}
        </ul>
      )}
      {official && (
        <a href={official} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-11 items-center font-bold text-jade underline">
          睇官方計劃資料
        </a>
      )}
    </div>
  );
}
