import { Link } from "react-router";
import ReviewedPlanRates from "@/components/vhis/ReviewedPlanRates";
import type { Product } from "@/types/insurance";
import PriceRangeBar from "@/components/PriceRangeBar";
import PremiumChip from "@/components/product/PremiumChip";
import { isReferenceOnlyProduct, pendingIdentity, pendingPremium } from "@/lib/product-availability";
import SectionHeading from "@/components/product/SectionHeading";
import CitationRef from "@/components/product/citation/CitationRef";
import type { CitationEntry } from "@/components/product/citation/citation-utils";
import { extractCertEntries, parsePremiumCurve } from "@/components/product/vhis-utils";
import QuotePathwayCard from "@/components/premium/QuotePathwayCard";
import AdditionalTravelQuote from "@/components/premium/AdditionalTravelQuote";
import PremiumExample from "@/components/premium/PremiumExample";
import { premiumExamples } from "@/lib/premium-sample";
import { usePolicyDate } from "@/hooks/use-policy-calendar";
import { repeatsTravelTariff } from "@/lib/travel-plan-rows";
import PremiumText from "@/components/premium/PremiumText";
import PlanOfficialLinks from "@/components/product/PlanOfficialLinks";
import { productLifecycle } from "@/lib/product-lifecycle";

/**
 * S2.2 保費資料：--paper-2 紙卡（左 4px 類別色邊）。
 * premium_range / premium_notes 原樣呈現；有公開保費 → 附對數尺規。
 * premium_notes 以「資料快照內的標準保費（年繳，港元）：」開頭 → parse 出年齡保費表，
 * 任何格式不符自動 fallback 純文字。標題旁可掛引文標記（citationEntries）。
 */
export default function PremiumSection({
  product,
  exampleSource = product,
  color,
  citationEntries,
  scopeName,
  selectedCert,
}: {
  product: Product;
  /** Validate the selected tier's examples against the complete evidence list,
   * not the one sales URL retained by withPlanDestination. */
  exampleSource?: Product;
  color: string;
  citationEntries?: CitationEntry[];
  scopeName?: string;
  selectedCert?: string;
}) {
  const certs = product.category === "medical" || Object.keys(product.plan_official_urls ?? {}).some(k => /^[SF]\d{5}$/.test(k))
    ? extractCertEntries(product)
    .filter(cert => !selectedCert || cert.code === selectedCert) : [];
  const curve = parsePremiumCurve(product.premium_notes);
  const premiumRange = product.premium_range?.trim();
  const premiumNotes = product.premium_notes?.trim();
  const now = usePolicyDate();
  const hasScopedPremium = Boolean(premiumRange || premiumNotes || (scopeName && premiumExamples(exampleSource, scopeName, now).length));
  const repeatedTariff = repeatsTravelTariff(product, scopeName);
  if (pendingIdentity(product)) return (
    <div>
      <SectionHeading index="02" title="保費資料（非即時報價）" />
      <div className="rounded-card bg-paper-2 p-6" role="note">
        <h3 className="font-bold text-ink">產品身份待核</h3>
        <p className="mt-2 text-ink-soft">未確認對應嘅香港保單及銷售渠道，暫不列出保費或報價連結。呢個狀態唔代表產品已停售。</p>
      </div>
    </div>
  );

  return (
    <div>
      <SectionHeading
        index="02"
        title={scopeName ? `${scopeName}保費資料` : "保費資料（非即時報價）"}
        aside={citationEntries && <CitationRef entries={citationEntries} />}
      />
      {/* A clipped off-screen animation can leave tall, deep-linked rate tables untappable. */}
      <div
        className="rounded-card bg-paper-2 p-8 max-md:p-6"
        style={{ borderLeft: `4px solid ${color}` }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-sans text-[18px] font-bold text-ink">{product.id === "critical-illness-aia" ? "簡介保費示例（非報價）" : "保費範圍"}</h3>
          {isReferenceOnlyProduct(product)
            ? <span className="chip bg-amber-wash font-bold text-amber">歷史資料，非現行報價</span>
            : pendingPremium(product)
              ? <span className="chip bg-amber-wash font-bold text-amber">保費待核</span>
              : <PremiumChip available={product.premium_available} />}
        </div>
        {productLifecycle(product).status === "unverified" && (
          <p role="note" className="mt-3 text-sm text-ink-soft">產品資料尚未完成逐項核實；以下為站內保費資料，請向保險公司核對現行金額及條件。</p>
        )}

        <PremiumExample product={exampleSource} tier={scopeName} showHistory />
        {!repeatedTariff && (premiumRange || (scopeName && !hasScopedPremium)) && (
          <PremiumText product={exampleSource} className="mt-4 font-sans text-[18px] font-medium leading-[1.7] text-ink"
            text={premiumRange || "暫未有可確認屬於呢個計劃嘅公開保費。"} />
        )}

        {curve ? (
          <div className="mt-5">
            <p className="mb-2.5 text-small font-bold text-ink-soft">
              資料快照內的標準保費（年繳，港元）
            </p>
            <div
              className="overflow-hidden rounded-card border bg-paper"
              style={{ borderColor: "var(--line)" }}
            >
              <table className="w-full border-collapse text-left text-[14.5px]">
                <thead>
                  <tr className="border-b" style={{ borderColor: "var(--line-strong)" }}>
                    <th className="bg-paper-3 px-4 py-2.5 text-small font-bold text-ink-soft">
                      年齡
                    </th>
                    <th className="bg-paper-3 px-4 py-2.5 text-right text-small font-bold text-ink-soft">
                      男性
                    </th>
                    <th className="bg-paper-3 px-4 py-2.5 text-right text-small font-bold text-ink-soft">
                      女性
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {curve.rows.map((row) => (
                    <tr
                      key={row.age}
                      className="border-b transition-colors duration-200 last:border-b-0 hover:bg-paper-2"
                      style={{ borderColor: "var(--line)" }}
                    >
                      <td className="px-4 py-2.5 font-medium text-ink">{row.age} 歲</td>
                      <td className="px-4 py-2.5 text-right font-grotesk font-bold text-ink">
                        HK${row.male}
                      </td>
                      <td className="px-4 py-2.5 text-right font-grotesk font-bold text-ink">
                        HK${row.female}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {curve.tail && (
              <p className="mt-3 max-w-[38em] text-[15px] leading-[1.8] text-ink-soft">
                {curve.tail}
              </p>
            )}
          </div>
        ) : (
          premiumNotes && premiumNotes !== premiumRange && (
            <PremiumText product={exampleSource} text={premiumNotes} className="mt-3 max-w-[38em] text-[15px] leading-[1.8] text-ink-soft" />
          )
        )}

        {certs.length === 1 && <ReviewedPlanRates key={certs[0].code} cert={certs[0].code} />}
        {certs.length > 0 && (
          <nav className="mt-4 flex flex-wrap gap-2" aria-label="按認可編號查保費及條款">
            {certs.map(({ code, renewalOnly }) => (
              <Link key={code} to={`/vhis?cert=${code}`} className="btn-ghost min-h-11 text-sm">
                {code} {renewalOnly ? "續保資料" : "保費及條款"}
              </Link>
            ))}
          </nav>
        )}

        {!scopeName && product.premium_available && (
          <div className="mt-6">
            <PriceRangeBar product={product} />
            <p className="mt-1 text-small text-ink-faint">
              先核對計劃級別、年齡、自付費及生效日期；續保價可能不同。
            </p>
          </div>
        )}

        {!isReferenceOnlyProduct(product) && !pendingPremium(product) && <div className="mt-6">
          {!scopeName && product.plan_official_urls
            ? <PlanOfficialLinks product={product} />
            : <QuotePathwayCard product={product} showSnapshot={false} />}
          {!scopeName && <AdditionalTravelQuote product={product} />}
        </div>}
      </div>
    </div>
  );
}
