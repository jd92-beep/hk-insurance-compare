import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router";
import { useInsurers } from "@/providers/InsuranceDataProvider";

export default function GuidesTeaser() {
  const insurers = useInsurers();
  const resources = [
    ["/guides#glossary", "自付費、等候期係咩？", "保險詞彙表"],
    ["/guides#vhis", "標準同靈活計劃有咩分別？", "自願醫保制度重點"],
    ["/guides#family", "屋企人已有邊啲保障？", "家庭保障清單"],
    ["/insurers", "邊間公司有我想搵嘅保險？", insurers.length ? insurers.length + " 間保險公司嘅資料" : "公司名錄"],
    ["/data-quality", "邊啲資料仲要核實？", "來源同摘錄核查"],
  ];
  return (
    <section className="home-guide site-container grid items-center gap-9 py-14 md:grid-cols-2 md:gap-16 md:py-24">
      <img src="/illustrations/life.webp" loading="lazy" alt="一家三代喺海旁公園相聚" width={750} height={500} className="w-full rounded-2xl" />
      <div>
        <h2 className="home-title mb-6">投保前，先問清楚</h2>
        {resources.map(([url, title, label]) => (
          <Link to={url} key={url} className="flex items-center justify-between gap-4 border-t py-4 leading-normal hover:text-jade">
            <span className="font-bold">{title}<span className="mt-1 block text-sm font-normal text-ink-soft">{label}</span></span>
            <ArrowUpRight size={20} className="shrink-0 text-jade" aria-hidden="true" />
          </Link>
        ))}
      </div>
    </section>
  );
}
