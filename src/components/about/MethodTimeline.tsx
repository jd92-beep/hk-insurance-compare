import { BookOpenCheck, Files, TableProperties } from "lucide-react";
import { useCategories, useInsuranceData, useInsurers, useProductDirectory } from "@/providers/InsuranceDataProvider";

export default function MethodTimeline() {
  const { generatedAt } = useInsuranceData();
  const categories = useCategories();
  const products = useProductDirectory();
  const insurers = useInsurers();

  const steps = [
    {
      icon: Files,
      title: "查閱保單同公開資料",
      body: `逐間記錄產品名、計劃級別、保障同賠償上限。快照涵蓋 ${insurers.length || "—"} 間公司、${categories.length || "—"} 類保險，唔代表全市場。`,
    },
    {
      icon: BookOpenCheck,
      title: "保留原文連結",
      body: "產品頁「資料來源」列出產品頁、單張、條款同保費表。部分文件由分銷商或第三方提供，請核對簽發公司、版本及適用渠道。",
    },
    {
      icon: TableProperties,
      title: "逐項整理同類產品",
      body: `將 ${products.length || "—"} 份產品嘅保費、保障、條款、不保事項同來源按欄排列。快照日期（${generatedAt || "未提供"}）唔代表條款仍然有效。`,
    },
  ];

  return (
    <section className="site-container py-12 md:py-16">
      <h2 className="h3-style text-ink">由原文到比較表</h2>
      <ol className="mt-6 grid gap-6 md:grid-cols-3 md:gap-10">
        {steps.map(({ icon: Icon, title, body }) => (
          <li key={title} className="border-t border-line pt-5">
            <h3 className="flex items-center gap-3 text-lg font-bold text-ink">
              <Icon className="shrink-0 text-jade" size={22} aria-hidden="true" />
              {title}
            </h3>
            <p className="mt-3 max-w-[36em] text-ink-soft">{body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
