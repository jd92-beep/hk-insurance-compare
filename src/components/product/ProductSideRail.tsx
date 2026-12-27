import { publicSourceLink } from "@/lib/public-source-link";
import type { CoverageItem, Product } from "@/types/insurance";
import type { PlanTierItem } from "@/components/product/plan-parser";
import CertCodeChip from "@/components/product/CertCodeChip";
import { deriveKeyFacts, extractCertEntries, standardPremiumBasis } from "@/components/product/vhis-utils";
import { deriveCardSellingPoints } from "@/lib/product-card-data";
import { alignedBenefitAmounts } from "@/lib/explicit-benefit-tiers";
import { cn } from "@/lib/utils";

export interface ProductSideRailProps {
  product: Product;
  color: string;
  selectedTier?: PlanTierItem | null;
  scopedCoverage?: CoverageItem[];
  onSelectTier?: (tierId: string | null) => void;
  className?: string;
}

/**
 * 產品頁首重點卡片：只顯示有對應資料嘅計劃數字，報價同文件連結由 ProductHeader 統一顯示。
 * - 支援與特定子計劃（Plan Tier）動態連動，展示專屬限額與卡片；未選中時展示全局一覽。
 */
export default function ProductSideRail({
  product,
  color,
  selectedTier,
  scopedCoverage,
  onSelectTier,
  className,
}: ProductSideRailProps) {
  const facts = deriveKeyFacts(product);
  const claims = (selectedTier ? scopedCoverage : product.coverage) ?? [];
  const annualCount = claims.filter(claim => claim.item.includes("每年保障限額")).length;
  const lifetimeCount = claims.filter(claim => claim.item.includes("終身保障限額")).length;
  const certificateExample = selectedTier?.code && claims.some(claim =>
    claim.item.includes("每年保障限額") &&
    claim.source_url?.toUpperCase().includes(`VHIS-${selectedTier.code}-`));
  // Only point to an existing, explicitly scoped source discrepancy; do not
  // infer one from a numerical difference between unrelated plan levels.
  const discrepancyCert = selectedTier?.code && product.key_terms?.flatMap(term => {
    const cert = term.match(/\b([FS]\d{5}-\d{2}-\d{3}-\d{2})\b/i)?.[1];
    return cert?.toUpperCase().startsWith(`${selectedTier.code}-`) &&
      /產品頁.*(?:不同|不一致|差異)/.test(term) ? [cert.toUpperCase()] : [];
  })[0];

  const annualText = selectedTier
    ? scopedCoverage?.find(claim => claim.item.includes("每年保障限額"))?.limit
    : facts.annualLimitRaw;
  const annualLimit = annualText?.startsWith("未核實") ? undefined : annualText;
  const candidates = deriveCardSellingPoints(product).filter(point => point.text !== annualLimit);
  const summary = !annualLimit && alignedBenefitAmounts(product, candidates, selectedTier?.name);
  const points = selectedTier || summary ? [] : candidates.slice(0, 2);
  const lifetimeLimit = selectedTier
    ? scopedCoverage?.find(claim => claim.item.includes("終身保障限額"))?.limit
    : undefined;
  const standardPremium30 = selectedTier ? undefined : facts.premium30;

  const premiumBasis = standardPremium30 && standardPremiumBasis(extractCertEntries(product).find(c => c.kind === "standard")?.code);

  const hasFacts =
    Boolean(annualLimit) ||
    Boolean(lifetimeLimit) ||
    Boolean(standardPremium30) ||
    Boolean(selectedTier) ||
    Boolean(summary) ||
    points.length > 0;
  if (!hasFacts) return null;

  return (
    <aside
      className={cn("min-w-0 rounded-card border border-line bg-paper p-5 shadow-card md:p-6", className)}
      style={{ borderTop: `3px solid ${color}` }}
    >
      {/* 頂部標題列：選中計劃時標注專屬規格並提供重設按鈕 */}
      {selectedTier ? (
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-full bg-jade" />
            <span className="text-sm font-bold text-jade">
              重點一覽 · 計劃摘要
            </span>
          </div>
          {onSelectTier && (
            <button
              type="button"
              onClick={() => onSelectTier(null)}
              className="text-sm font-medium text-ink-soft hover:text-jade hover:underline cursor-pointer transition-colors"
            >
              重設回全覽 ↩
            </button>
          )}
        </div>
      ) : (
        <p className="font-serif text-2xl font-bold text-ink">
          重點一覽
        </p>
      )}

      {/* 選中計劃時的專屬卡片（計劃名稱、專屬認可編號、房型等） */}
      {selectedTier && (
        <div
          className="mt-3 rounded-[8px] border bg-paper-2/70 p-3"
          style={{ borderColor: "var(--line)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="font-sans text-[14px] font-bold text-ink">
              {selectedTier.name}
            </span>
            {selectedTier.code && (
              <CertCodeChip
                code={selectedTier.code}
                renewalOnly={selectedTier.renewalOnly}
              />
            )}
          </div>
          {(selectedTier.roomType ||
            (selectedTier.badges && selectedTier.badges.length > 0)) && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-sm">
              {selectedTier.roomType && (
                <span
                  className="rounded border bg-paper px-1.5 py-0.5 font-medium text-ink-soft"
                  style={{ borderColor: "var(--line)" }}
                >
                  房型：{selectedTier.roomType}
                </span>
              )}
              {selectedTier.badges
                ?.filter((b) => b !== selectedTier.roomType)
                .map((badge) => (
                  <span
                    key={badge}
                    className="rounded bg-jade-wash px-1.5 py-0.5 font-medium text-jade"
                  >
                    {badge}
                  </span>
                ))}
            </div>
          )}
        </div>
      )}

      {summary && <div className="mt-3">
        <table className="w-full text-sm leading-relaxed max-sm:block" aria-label="各級保障重點">
          <thead className="bg-paper-2 max-sm:sr-only">
            <tr className="text-ink-soft">
              <th scope="col" className="px-2 py-2 text-left">級別</th>
              {summary.columns.map(c => <th scope="col" key={c.label} className="text-balance px-2 py-2 text-right">{c.label}</th>)}
            </tr>
          </thead>
          <tbody className="max-sm:block">
            {summary.rows.map(row => <tr key={row.label} className="border-b border-line max-sm:block max-sm:py-2">
              <th scope="row" className="text-balance text-left max-sm:block sm:px-2 sm:py-2">{row.label}</th>
              {row.amounts.map((amount, index) => <td key={index}
                className="text-right font-semibold tabular-nums max-sm:flex max-sm:flex-wrap max-sm:justify-between max-sm:gap-x-2 sm:px-2 sm:py-2">
                <span className="text-left font-normal text-ink-soft sm:hidden" aria-hidden>{summary.columns[index].label}</span>
                <span className="ml-auto">{amount}</span>
              </td>)}
            </tr>)}
          </tbody>
        </table>
        <ul className="mt-3 space-y-1.5 text-sm leading-relaxed text-ink-soft">
          {summary.columns.map(c => <li key={c.label}>
            <a className="font-semibold text-jade underline" href={c.href} target="_blank" rel="noreferrer">{c.label}原文 ↗</a>
            {" "}{c.notes.join("；")}
          </li>)}
        </ul>
      </div>}

      <dl className="mt-3 flex flex-col gap-2.5">
        {annualLimit && (
          <div>
            <dt className="text-small text-ink-faint">
              {selectedTier
                ? `${selectedTier.name} 每年保障限額`
                : "每年保障限額"}
              {certificateExample ? "（已列認可級別示例；其他級別請核對官方保障表）" :
                annualCount > 1 && "（其中一級示例，其他級別請核對官方保障表）"}
            </dt>
            <dd className="font-grotesk text-lg font-bold leading-snug text-ink">
              {annualLimit}
            </dd>
          </div>
        )}
        {lifetimeLimit && (
          <div>
            <dt className="text-small text-ink-faint">
              終身保障限額{lifetimeCount > 1 && "（其中一級示例）"}
            </dt>
            <dd className="font-grotesk text-base font-bold leading-snug text-ink">
              {lifetimeLimit}
            </dd>
          </div>
        )}
        {discrepancyCert && <div className="border-t border-line pt-2 text-sm leading-relaxed text-ink-soft">
          <a href="#pd-terms" className="font-semibold text-jade underline">
            {discrepancyCert} 來源數字有差異，查看主要條款
          </a>
        </div>}
        {standardPremium30 && (
          <div>
            <dt className="text-small text-ink-faint">標準計劃 30 歲年繳保費（{premiumBasis ? premiumBasis + "・" : ""}資料快照）</dt>
            <dd className="font-grotesk text-base font-bold leading-[1.5] text-ink">
              男 HK${standardPremium30.male}
              <span className="mx-1.5 text-ink-faint">／</span>女 HK$
              {standardPremium30.female}
            </dd>
          </div>
        )}
        {points.map(point => (
          <div key={point.label + point.text} className="border-t border-line pt-2">
            <dt className="font-bold text-ink">{point.label}</dt>
            <dd className="mt-1 leading-relaxed text-ink-soft">{point.text}
              {point.source && <a className="ml-2 whitespace-nowrap text-sm font-semibold text-jade underline" href={point.evidenceLink ?? publicSourceLink(point.source)?.url ?? `/documents?product=${encodeURIComponent(product.id)}`} target="_blank" rel="noreferrer">核對原文 ↗</a>}
            </dd>
          </div>
        ))}
      </dl>
    </aside>
  );
}
