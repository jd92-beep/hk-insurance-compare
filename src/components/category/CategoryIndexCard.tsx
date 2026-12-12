import { ArrowUpRight } from "lucide-react";
import { Link, useNavigate } from "react-router";
import type { Category } from "@/types/insurance";
import { ACTIVITIES, activityPhoto } from "@/lib/landing-photos";
import { handleCardClickNavigation } from "@/lib/card-navigation";
import { CATEGORY_META } from "@/lib/categories";

export default function CategoryIndexCard({
  category,
  insurerCount,
}: {
  category: Category;
  insurerCount: number;
}) {
  const navigate = useNavigate();
  const scene = ACTIVITIES.find((item) => item.category === category.id);
  const detailHref = `/category/${category.id}`;

  return (
    <article
      className="group flex min-w-0 cursor-pointer flex-col gap-3 border-b border-line pb-5"
      onClick={(e) => handleCardClickNavigation(e, detailHref, navigate)}
    >
      <div className="grid grid-cols-[32%_1fr] items-center gap-4 fold:block">
        {scene && (
          <div className="aspect-square overflow-hidden rounded-2xl bg-sky-wash fold:mb-4 fold:aspect-[16/9]">
            <img
              src={activityPhoto(scene)}
              alt=""
              width={1536}
              height={1024}
              loading="lazy"
              className="h-full w-full object-cover object-[70%_10%] motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:scale-105"
            />
          </div>
        )}
        <div className="min-w-0">
          <h2 className="font-sans text-xl font-bold leading-snug tracking-tight text-ink">
            <Link
              to={detailHref}
              className="flex items-center justify-between gap-2 transition-colors group-hover:text-jade"
            >
              {category.name_zh}
              <ArrowUpRight size={20} className="shrink-0 text-jade" aria-hidden="true" />
            </Link>
          </h2>
          <p className="mt-2 leading-relaxed text-ink-soft">
            {scene?.line ?? CATEGORY_META[category.id]?.tagline}
          </p>
        </div>
      </div>
      <p className="mt-auto flex flex-wrap gap-x-3 text-sm tabular-nums text-ink-soft">
        <span>{category.count} 份產品</span>
        <span>{insurerCount} 間公司</span>
        <span className="font-semibold text-jade">
          {category.insurers_with_premium > 0
            ? `${category.insurers_with_premium} 間有公開保費`
            : "未收錄公開保費"}
        </span>
      </p>
    </article>
  );
}
