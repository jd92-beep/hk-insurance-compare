import { useEffect, useMemo } from "react";
import { Link, useLocation, useParams, useSearchParams } from "react-router";
import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import {
  useCategories,
  useInsuranceData,
  useProduct,
} from "@/providers/InsuranceDataProvider";
import { categoryColor } from "@/lib/categories";
import { getInsurerColor } from "@/lib/insurer-colors";
import { comparableTiers, needsCrossTierOriginal, scopePlanText } from "@/lib/plan-scope";
import { evidenceEntries, evidenceHref, pendingEvidenceHref } from "@/lib/pdf-evidence";
import CrossTierOriginals, { type CrossTierOriginal } from "@/components/product/CrossTierOriginals";
import { canOfferComparison, isReferenceOnlyProduct, pendingIdentity, withPlanDestination } from "@/lib/product-availability";
import Breadcrumbs from "@/components/Breadcrumbs";
import EmptyState from "@/components/EmptyState";
import ProductHeader, { deriveSeriesInfo } from "@/components/product/ProductHeader";
import KeyFactsCard from "@/components/product/KeyFactsCard";
import ProductSideRail from "@/components/product/ProductSideRail";
import { isStandardBenefitTable } from "@/components/product/vhis-utils";
import AnchorNav from "@/components/product/AnchorNav";
import CoverageSection from "@/components/product/CoverageSection";
import PremiumSection from "@/components/product/PremiumSection";
import PlanTiersSection from "@/components/product/PlanTiersSection";
import { getPlanTierById, type PlanTierItem } from "@/components/product/plan-parser";
import KeyTermsSection from "@/components/product/KeyTermsSection";
import ExclusionsSection from "@/components/product/ExclusionsSection";
import SourcesSection from "@/components/product/SourcesSection";
import CitationsSection from "@/components/product/citation/CitationsSection";
import { clauseSourceLinks } from "@/components/product/citation/clause-source";
import type { ClauseSource } from "@/components/product/citation/clause-source";
import {
  buildCitationEntries,
  entriesForGroup,
} from "@/components/product/citation/citation-utils";
import { RelatedPreview } from "@/components/product/RelatedProducts";
import CompareCTA from "@/components/product/CompareCTA";
import SectionHeading, { EASE_OUT_EXPO } from "@/components/product/SectionHeading";

const SECTION_SCROLL_MARGIN = { scrollMarginTop: "110px" } as const;

function scopeClauses(
  claims: string[],
  sourceLinks: ClauseSource[],
  tier: PlanTierItem | null,
  tiers: readonly PlanTierItem[],
) {
  if (!tier) return { claims, sourceLinks };
  const entries = claims.flatMap((claim, index) => {
    const value = scopePlanText(claim, tier, tiers, "term");
    return value ? [{ text: value.text, source: sourceLinks[index] }] : [];
  });
  return { claims: entries.map(entry => entry.text), sourceLinks: entries.map(entry => entry.source) };
}

/**
 * The overview renders the series. A plan link filters summaries without changing PDF claims.
 */
export default function ProductDetail() {
  const { productId } = useParams<{ productId: string }>();
  const { hash } = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const product = useProduct(productId);
  const { loading, error } = useInsuranceData();
  const categories = useCategories();

  const category = categories.find((c) => c.id === product?.category);
  const catName = category?.name_zh ?? product?.category ?? "";
  const displayTitle = product ? deriveSeriesInfo(product, catName).title : "";

  // 解析當前產品的多個子計劃
  const planTiers = useMemo(
    () => (product ? comparableTiers(product) : []),
    [product]
  );

  // URL 參數中指定的子計劃（例如 ?tier=f00074 或 ?tier=standard）
  const tierParam = searchParams.get("tier");
  const requestedTier = useMemo(
    () => getPlanTierById(planTiers, tierParam),
    [planTiers, tierParam]
  );
  const selectedTier = planTiers.length > 1 ? requestedTier ?? null : null;

  useEffect(() => {
    if (hash !== "#pd-tiers" || !product) return;
    let cancelled = false;
    let frame = 0;
    // Wait for the layout's route scroll reset, including direct links while data loads.
    void import("@/lib/lenis").catch(() => undefined).then(() => {
      if (!cancelled) frame = window.requestAnimationFrame(() =>
        document.getElementById("pd-tiers")?.scrollIntoView({ block: "start", behavior: "instant" }),
      );
    });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frame);
    };
  }, [hash, product]);

  const handleSelectTier = (tierId: string | null) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (tierId) {
          next.set("tier", tierId);
        } else {
          next.delete("tier");
        }
        return next;
      },
      { replace: true }
    );
  };

  // SEO：<title> = 「{產品名}｜{公司} — 保險明選」（附錄 6）
  useEffect(() => {
    if (!product) return;
    const prev = document.title;
    document.title = `${displayTitle}｜${product.insurer_zh || product.insurer} — 保險明選`;
    return () => {
      document.title = prev;
    };
  }, [product, displayTitle]);

  // 載入中
  if (loading) {
    return (
      <div className="site-container py-24">
        <div className="h-4 w-56 animate-pulse rounded bg-paper-3" />
        <div className="mt-8 h-10 w-2/3 animate-pulse rounded bg-paper-3" />
        <div className="mt-4 h-5 w-1/3 animate-pulse rounded bg-paper-3" />
        <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="flex flex-col gap-4 lg:col-span-8">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-16 animate-pulse rounded-card bg-paper-2" />
            ))}
          </div>
          <div className="h-80 animate-pulse rounded-card bg-paper-2 lg:col-span-4" />
        </div>
      </div>
    );
  }

  // productId 無效 / 載入失敗 → EmptyState
  if (error || !product) {
    return (
      <div className="site-container py-24">
        <Breadcrumbs
          items={[{ label: "首頁", to: "/" }, { label: "產品詳情" }]}
          className="mb-8"
        />
        <EmptyState
          title="搵唔到呢份產品"
          description={
            error ??
            "連結可能已過期或網址錯誤。請由類別頁重新揀選。"
          }
        />
        <p className="mt-8">
          <Link to="/categories" className="font-bold text-red hover:underline">
            ← 瀏覽全部保險類別
          </Link>
        </p>
      </div>
    );
  }

  const color = categoryColor(product.category);

  // 引文：全頁編號 + 按 claim_field 分組，分畀各 section 標題旁嘅內文標記
  const citationEntries = selectedTier ? [] : buildCitationEntries(product.citations);
  const hasCitations = citationEntries.length > 0;
  const clauseLinks = clauseSourceLinks(product);
  const coverage = product.coverage ?? [];
  const scopedLimits = selectedTier
    ? coverage.map(claim => scopePlanText(claim.limit, selectedTier, planTiers))
    : undefined;
  const visibleCoverage = scopedLimits ? coverage.flatMap((claim, index) => {
    const value = scopedLimits[index];
    return value ? [{ ...claim, limit: value.text }] : [];
  }) : coverage;
  const terms = scopeClauses(product.key_terms ?? [], clauseLinks.key_terms, selectedTier, planTiers);
  const exclusions = scopeClauses(product.exclusions ?? [], clauseLinks.exclusions, selectedTier, planTiers);
  const premiumRange = selectedTier ? scopePlanText(product.premium_range, selectedTier, planTiers, "premium")?.text ?? "" : product.premium_range;
  const premiumNotes = selectedTier ? scopePlanText(product.premium_notes, selectedTier, planTiers, "premium-note")?.text ?? "" : product.premium_notes;
  // Disclosure is separate from scoped benefits and prices, so it cannot be
  // consumed by comparisons, sorting or premium extraction.
  const originals: Record<"coverage" | "premium" | "terms" | "exclusions", CrossTierOriginal[]> = {
    coverage: [], premium: [], terms: [], exclusions: [],
  };
  if (selectedTier) {
    const evidence = evidenceEntries(product);
    const coverageEvidence = new Map(evidence.filter(entry => entry.kind === "coverage").map(entry => [entry.index, entry]));
    coverage.forEach((row, index) => {
      if (!needsCrossTierOriginal(row.limit, scopedLimits?.[index]?.text, planTiers, "coverage")) return;
      const entry = coverageEvidence.get(index);
      originals.coverage.push({ label: row.item, text: row.limit, sources: [{
        href: entry ? evidenceHref(product.id, entry) : pendingEvidenceHref(product.id, "coverage", row.item),
        label: entry ? "查看此項資料來源" : "查找來源（待核實）",
      }] });
    });
    for (const [topic, section] of [["key_terms", "terms"], ["exclusions", "exclusions"]] as const) {
      product[topic].forEach((text, index) => {
        const scoped = scopePlanText(text, selectedTier, planTiers, "term")?.text;
        if (!needsCrossTierOriginal(text, scoped, planTiers, "term")) return;
        const source = clauseLinks[topic][index];
        originals[section].push({ label: topic === "key_terms" ? `條款 ${index + 1}` : `不保事項 ${index + 1}`,
          text, sources: [{ href: source.href, label: source.exact ? "查看此項資料來源" : "查找來源（待核實）" }] });
      });
    }
    if (needsCrossTierOriginal(product.premium_notes, premiumNotes, planTiers, "premium-note")) {
      const refs = evidence.filter(entry => entry.kind === "citation" &&
        /^premium_notes(?:\[\d+\])?$/.test(product.citations?.[entry.index]?.claim_field ?? ""));
      originals.premium.push({ label: "保費備註", text: product.premium_notes,
        sources: refs.length ? refs.map(entry => ({ href: evidenceHref(product.id, entry),
          label: `查看來源：${entry.document}${entry.page ? ` · 第 ${entry.page} 頁` : ""}` })) :
          [{ href: `/documents?${new URLSearchParams({ product: product.id })}`, label: "查看系列資料來源（待核對）" }] });
    }
  }
  const destination = withPlanDestination(product, selectedTier?.code ?? selectedTier?.fullName);
  // A historical booklet can still contain a distinct illustration for each
  // term. Keep its archive notice without showing the other terms' amounts.
  const referenceOnly = isReferenceOnlyProduct(product) && !product.premium_available;
  const premiumProduct = selectedTier && (!referenceOnly || premiumNotes) ? {
    ...destination, premium_range: premiumRange, premium_notes: premiumNotes,
    premium_available: product.premium_available && Boolean(premiumRange || premiumNotes),
  } : product;
  const showKeyFacts = product.category === "medical" && !selectedTier;

  return (
    <div className="min-w-0 max-w-full overflow-x-clip">
      {/* S1 產品頁首 */}
      <ProductHeader product={destination} scopeName={selectedTier?.name} />
      {tierParam && !requestedTier && (
        <p role="note" className="site-container text-sm text-ink-soft">
          未能辨識連結指定嘅計劃，以下係系列總覽。
        </p>
      )}

      {(product.show_scope_note || product.service_only) && product.note && (
        <p className="site-container mb-4 text-sm leading-relaxed text-ink-soft">{product.note}</p>
      )}
      <div className="site-container mb-6 grid items-stretch gap-6 empty:mb-0 lg:grid-cols-12">
        <ProductSideRail
          product={product}
          color={getInsurerColor(product.insurer)}
          selectedTier={selectedTier}
          scopedCoverage={visibleCoverage}
          onSelectTier={handleSelectTier}
          className={showKeyFacts ? "lg:col-span-7" : "lg:col-span-12"}
        />
        {showKeyFacts && (
          <div className="min-w-0 lg:col-span-5">
            <KeyFactsCard product={product} className="min-w-0" />
          </div>
        )}
      </div>

      {/* S2 內容：錨點導航（xl+）+ 全寬主欄（已徹底移除側欄限制，多欄對比矩陣表格用盡寬度） */}
      <section className="pb-20 pt-2 max-md:pb-14">
        <div className="site-container flex min-w-0 flex-col gap-8 fold-wide:flex-row fold-wide:items-start xl:gap-10">
          {/* xl 闊度顯示左側錨點導航 */}
          <AnchorNav className="sticky top-[140px] hidden self-start xl:block" />
          {/* 主欄：全寬展開，不再受 xl:max-w-[780px] 限制，多欄對比表格完全用盡右側寬度 */}
          <div className="flex w-full min-w-0 flex-1 flex-col gap-14">
            <section id="pd-coverage" style={SECTION_SCROLL_MARGIN}>
              <CoverageSection
                key={`${product.id}:${selectedTier?.id ?? "series"}`}
                coverage={coverage}
                supplements={clauseLinks.supplements}
                productId={product.id}
                standardTable={
                  product.category === "medical" &&
                  isStandardBenefitTable(coverage)
                }
                citationEntries={entriesForGroup(citationEntries, "coverage")}
                scopedLimits={scopedLimits}
                scopeName={selectedTier?.name}
              />
              <CrossTierOriginals rows={originals.coverage} section="coverage" />
            </section>
            <section id="pd-premium" style={SECTION_SCROLL_MARGIN}>
              <PremiumSection
                product={premiumProduct}
                exampleSource={product}
                selectedCert={selectedTier?.code}
                color={color}
                scopeName={selectedTier?.name}
                citationEntries={entriesForGroup(citationEntries, "premium")}
              />
              <CrossTierOriginals rows={originals.premium} section="premium" />
            </section>
            <section id="pd-tiers" style={SECTION_SCROLL_MARGIN}>
              <PlanTiersSection
                product={product}
                tiers={planTiers}
                selectedTier={selectedTier}
                onSelectTier={handleSelectTier}
              />
            </section>
            <section id="pd-terms" style={SECTION_SCROLL_MARGIN}>
              <KeyTermsSection
                category={product.category}
                terms={terms.claims}
                sourceLinks={terms.sourceLinks}
                scopeName={selectedTier?.name}
                citationEntries={entriesForGroup(citationEntries, "terms")}
              />
              <CrossTierOriginals rows={originals.terms} section="terms" />
            </section>
            <section id="pd-exclusions" style={SECTION_SCROLL_MARGIN}>
              <ExclusionsSection
                exclusions={exclusions.claims}
                sourceLinks={exclusions.sourceLinks}
                scopeName={selectedTier?.name}
                citationEntries={entriesForGroup(citationEntries, "exclusions")}
              />
              <CrossTierOriginals rows={originals.exclusions} section="exclusions" />
            </section>
            {/* Keep the source anchor useful even when no clause could be identified. */}
            {!hasCitations && !selectedTier && (
              <section id="pd-citations" style={SECTION_SCROLL_MARGIN}>
                <SectionHeading index="06" title="資料出處" />
                <p className="text-ink-soft">{pendingIdentity(product)
                  ? product.note || "未確認對應嘅香港保單，暫時冇可供核對嘅原文。"
                  : "未收錄獨立條款引文。請按各項保障標示嘅來源及下方文件核對。"}</p>
              </section>
            )}
            {hasCitations && (
              <section id="pd-citations" style={SECTION_SCROLL_MARGIN}>
                <CitationsSection key={product.id} citations={product.citations ?? []} />
              </section>
            )}
            {selectedTier && (
              <section id="pd-citations" style={SECTION_SCROLL_MARGIN}>
                <Link className="font-bold text-jade underline" to={`/documents?${new URLSearchParams({ product: product.id })}`}>
                  在 PDF 中心查閱系列資料出處
                </Link>
              </section>
            )}
            <section id="pd-sources" style={SECTION_SCROLL_MARGIN}>
              <SourcesSection product={product} />
            </section>
          </div>
        </div>
      </section>

      <RelatedPreview current={product} catName={catName} />

      {/* Do not suggest comparisons from a corrected classification or an unidentified record. */}
      {canOfferComparison(product) && (
        <section className="py-14 max-md:py-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-12% 0px" }}
            transition={{ duration: 0.5, ease: EASE_OUT_EXPO }}
            className="site-container flex flex-col items-center gap-6 text-center"
          >
            <h2 className="h3-style text-ink">同其他{catName}並排睇？</h2>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <CompareCTA productId={product.id} />
              <Link to={`/category/${product.category}`} className="btn-ghost">
                <ArrowLeft size={16} />
                返{catName}類別
              </Link>
            </div>
          </motion.div>
        </section>
      )}
    </div>
  );
}
