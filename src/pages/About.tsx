import { OPERATOR_DISCLOSURE } from "@/lib/operator-disclosure";
import { useEffect } from "react";
import { Link, useLocation } from "react-router";
import { ArrowRight } from "lucide-react";
import Breadcrumbs from "@/components/Breadcrumbs";
import HarbourBanner from "@/components/HarbourBanner";
import MethodTimeline from "@/components/about/MethodTimeline";
import DataCredits from "@/components/vhis/DataCredits";
import DataLedger from "@/components/about/DataLedger";
import DisclaimerCard from "@/components/about/DisclaimerCard";
import { scrollToElement } from "@/lib/lenis";

export default function About() {
  const { hash } = useLocation();

  useEffect(() => {
    if (hash !== "#disclaimer" && hash !== "#disclosure") return;
    const frame = requestAnimationFrame(() => scrollToElement(hash));
    return () => cancelAnimationFrame(frame);
  }, [hash]);

  return (
    <>
      <HarbourBanner scene="about">
        <Breadcrumbs items={[{ label: "首頁", to: "/" }, { label: "關於數據" }]} />
        <h1>資料從邊度嚟？</h1>
        <p>我哋整理政府、保險公司同其他公開資料，方便比較並核對來源。</p>
      </HarbourBanner>
      <section id="disclosure" className="site-container scroll-mt-28 pt-8" aria-labelledby="disclosure-title">
        <div className="mx-auto max-w-[760px] border-b border-line pb-6">
          <h2 id="disclosure-title" className="h3-style text-ink">收費及利益披露</h2>
          <p className="mt-2 leading-relaxed text-ink-soft">
            截至 <time dateTime={OPERATOR_DISCLOSURE.asOf}>{OPERATOR_DISCLOSURE.asOf}</time>，{OPERATOR_DISCLOSURE.purpose}
            {OPERATOR_DISCLOSURE.payments}{OPERATOR_DISCLOSURE.scope}
          </p>
        </div>
      </section>
      <MethodTimeline />
      <DataLedger />
      <section className="site-container" aria-labelledby="source-credit-title">
        <div className="mx-auto max-w-[760px] border-t border-line pt-6">
          <h2 id="source-credit-title" className="h3-style text-ink">原文同資料使用</h2>
          <p className="mt-3 leading-relaxed text-ink-soft">
            保單、保費表同產品單張嘅版權屬各自權利人。查閱官方原檔時，請核對生效日期、計劃級別同批單。用本機 PDF 核對時，瀏覽器會先比對檔案版本；檔案唔會上傳。
          </p>
          <DataCredits />
        </div>
      </section>
      <DisclaimerCard />

      <section className="site-container pb-20 text-center">
        <h2 className="h3-style text-ink">發現資料有誤？</h2>
        <p className="mt-4 text-ink-soft">喺產品頁「資料來源」搵返原文，對照政府或保險公司公布嘅適用版本。</p>
        <Link to="/data-quality" className="mt-2 inline-flex min-h-11 items-center gap-2 font-bold text-jade hover:underline">
          查看資料核查 <ArrowRight size={16} aria-hidden="true" />
        </Link>
        <p className="mt-4 text-small text-ink-soft">所列公司及產品名稱用作識別資料來源。</p>
      </section>
    </>
  );
}
