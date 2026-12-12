import { useEffect } from "react";
import { Link, useLocation } from "react-router";
import { ArrowRight } from "lucide-react";
import Breadcrumbs from "@/components/Breadcrumbs";
import HarbourBanner from "@/components/HarbourBanner";
import MethodTimeline from "@/components/about/MethodTimeline";
import DataLedger from "@/components/about/DataLedger";
import DisclaimerCard from "@/components/about/DisclaimerCard";
import { scrollToElement } from "@/lib/lenis";

export default function About() {
  const { hash } = useLocation();

  useEffect(() => {
    if (hash !== "#disclaimer") return;
    const frame = requestAnimationFrame(() => scrollToElement("#disclaimer"));
    return () => cancelAnimationFrame(frame);
  }, [hash]);

  return (
    <>
      <HarbourBanner scene="about">
        <Breadcrumbs items={[{ label: "首頁", to: "/" }, { label: "關於數據" }]} />
        <h1>資料從邊度嚟？</h1>
        <p>我哋將保險公司嘅官方文件整理成比較表，唔賣保險，亦唔收轉介費。</p>
      </HarbourBanner>
      <MethodTimeline />
      <DataLedger />
      <DisclaimerCard />

      <section className="site-container pb-20 text-center">
        <h2 className="h3-style text-ink">發現資料有誤？</h2>
        <p className="mt-4 text-ink-soft">去產品頁「官方來源」核實最新版本，或者查閱逐項核查結果。</p>
        <Link to="/data-quality" className="mt-2 inline-flex min-h-11 items-center gap-2 font-bold text-jade hover:underline">
          查看資料核查 <ArrowRight size={16} aria-hidden="true" />
        </Link>
        <p className="mt-4 text-small text-ink-soft">獨立資料項目，與保險公司無從屬關係；商標權屬各持有人。</p>
      </section>
    </>
  );
}
