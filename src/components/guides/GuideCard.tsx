import { ArrowRight } from "lucide-react";
import { Link, useNavigate } from "react-router";
import type { GuideEntry } from "@/components/guides/guides-data";
import { CATEGORY_META } from "@/lib/categories";
import { handleCardClickNavigation } from "@/lib/card-navigation";

export default function GuideCard({ guide }: { guide: GuideEntry }) {
  const meta = CATEGORY_META[guide.id];
  const navigate = useNavigate();
  const detailHref = `/category/${guide.id}`;

  return (
    <article
      id={guide.id}
      tabIndex={-1}
      className="group cursor-pointer scroll-mt-24 border-b border-line pb-9 last:border-0"
      onClick={(e) => handleCardClickNavigation(e, detailHref, navigate)}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 className="flex items-center gap-3 text-2xl font-bold leading-tight text-ink">
          <span
            className="cat-icon h-8 w-8 shrink-0 text-jade"
            style={{
              WebkitMaskImage: `url(${meta?.icon ?? "/cat-home.svg"})`,
              maskImage: `url(${meta?.icon ?? "/cat-home.svg"})`,
            }}
            aria-hidden="true"
          />
          {guide.shortName}點揀
        </h2>
        <Link
          to={detailHref}
          aria-label={`比較${guide.shortName}`}
          className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-jade hover:underline"
        >
          去格價
          <ArrowRight size={16} className="transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
        </Link>
      </div>
      <ul className="mt-5 grid gap-x-10 gap-y-6 md:grid-cols-2">
        {guide.tips.map((tip) => (
          <li key={tip.title}>
            <h3 className="font-bold leading-relaxed text-ink">{tip.title}</h3>
            <p className="mt-1.5 max-w-[36em] text-ink-soft">{tip.detail}</p>
            {tip.source && <a href={tip.source.href} target="_blank" rel="noreferrer"
              className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-jade underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jade">
              {tip.source.label} <span className="sr-only">（新分頁開啟）</span>
            </a>}
          </li>
        ))}
      </ul>
    </article>
  );
}
