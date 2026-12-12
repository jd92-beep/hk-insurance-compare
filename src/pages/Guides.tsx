import { useEffect } from "react";
import { ArrowRight } from "lucide-react";
import { Link, useLocation } from "react-router";
import HarbourBanner from "@/components/HarbourBanner";
import { safeFragment } from "@/lib/data-integrity";
import Breadcrumbs from "@/components/Breadcrumbs";
import GuideCard from "@/components/guides/GuideCard";
import GlossarySection from "@/components/guides/GlossarySection";
import FaqAccordion from "@/components/guides/FaqAccordion";
import ClaimResourcesSection from "@/components/guides/ClaimResourcesSection";
import VhisSchemeFacts from "@/components/vhis/VhisSchemeFacts";
import FamilyResearchPanel from "@/components/research/FamilyResearchPanel";
import MedicalPathCompare from "@/components/research/MedicalPathCompare";
import TrustPanel from "@/components/trust/TrustPanel";
import { useInsuranceData } from "@/providers/InsuranceDataProvider";
import { GUIDES } from "@/components/guides/guides-data";

export default function Guides() {
  const { generatedAt } = useInsuranceData();
  const { hash } = useLocation();

  // The route is lazy loaded, so a direct link can arrive before its section exists.
  useEffect(() => {
    if (!hash) return;
    const target = document.getElementById(safeFragment(hash));
    if (!target) return;
    const frame = requestAnimationFrame(() => target.scrollIntoView({ block: "start" }));
    return () => cancelAnimationFrame(frame);
  }, [hash]);

  return (
    <>
      <HarbourBanner scene="guides">
        <Breadcrumbs items={[{ label: "首頁", to: "/" }, { label: "投保指南" }]} />
        <h1>投保前，要睇清啲咩？</h1>
        <p>揀一類保險，睇吓邊啲保障上限、不保事項同索償條件值得逐項比較。</p>
      </HarbourBanner>

      <div className="site-container grid items-start gap-9 py-10 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-14 lg:py-14">
        <nav aria-label="指南目錄" className="lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto" data-lenis-prevent>
          <h2 className="font-bold text-ink">按保險類別睇</h2>
          <ul className="mt-3 flex flex-wrap gap-x-5 border-y border-line py-2 lg:block">
            {GUIDES.map(({ id, shortName }) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  aria-current={hash === `#${id}` ? "location" : undefined}
                  className="flex min-h-11 items-center text-sm font-medium text-ink-soft hover:text-jade hover:underline aria-[current=location]:font-bold aria-[current=location]:text-jade"
                >
                  {shortName}
                </a>
              </li>
            ))}
          </ul>
          <a className="mt-2 inline-flex min-h-11 items-center text-sm font-bold text-jade hover:underline" href="#glossary">
            睇保險詞彙表
          </a>
        </nav>
        <div className="min-w-0 space-y-9">
          {GUIDES.map((guide) => (
            <GuideCard key={guide.id} guide={guide} />
          ))}
        </div>
      </div>

      <div id="glossary" className="scroll-mt-16">
        <GlossarySection />
      </div>

      <section id="vhis" className="site-container scroll-mt-28 py-16">
        <VhisSchemeFacts />
      </section>

      <section id="family" className="site-container scroll-mt-28 pb-16">
        <FamilyResearchPanel />
      </section>

      <section id="medical-path" className="site-container scroll-mt-28 pb-16">
        <MedicalPathCompare />
      </section>

      <section id="trust" className="site-container scroll-mt-28 pb-16">
        <TrustPanel snapshotDate={generatedAt} />
      </section>

      {/* S4 常見問題 */}
      <FaqAccordion />

      {/* S4.5 投保／索償教育資源（唔係中介人、唔提供投保建議） */}
      <ClaimResourcesSection />

      {/* S5 底部 CTA */}
      <section className="pb-24 md:pb-32">
        <div className="site-container">
          <div className="flex flex-col items-center gap-6 text-center">
            <h2 className="h3-style text-ink">睇完指南，實戰格價。</h2>
            <Link to="/categories" className="btn-primary group">
              開始比較
              <ArrowRight size={18} className="transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
