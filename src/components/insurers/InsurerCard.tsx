import { getInsurerColor } from "@/lib/insurer-colors";
import { ArrowRight } from "lucide-react";
import { Link, useNavigate } from "react-router";
import type { Category, Insurer, Product } from "@/types/insurance";
import { categoryColor, categoryName } from "@/lib/categories";
import { type InsurerCategoryCount, insurerDetailPath } from "@/lib/insurer-catalogue";
import { handleCardClickNavigation } from "@/lib/card-navigation";
import { cn } from "@/lib/utils";

export default function InsurerCard({
  insurer,
  products,
  categories,
  categoryCounts,
  flash = false,
}: {
  insurer: Insurer;
  products: Pick<Product, "id" | "category" | "product_name_zh" | "product_name">[];
  categories: Category[];
  categoryCounts: InsurerCategoryCount[];
  flash?: boolean;
}) {
  const navigate = useNavigate();
  const detailHref = insurerDetailPath(insurer.name);

  return (
    <article
      id={insurer.name}
      data-insurer-card={insurer.name}
      style={{ "--accent": getInsurerColor(insurer.name), borderTop: "4px solid var(--accent)" } as React.CSSProperties}
      className={cn(
        "card-accent row-span-5 grid min-w-0 cursor-pointer grid-cols-1 grid-rows-subgrid gap-y-3 rounded-2xl border border-line bg-white p-5 transition-colors hover:border-jade focus-within:border-jade",
        flash && "ring-2 ring-jade ring-offset-2",
      )}
      onClick={(event) => handleCardClickNavigation(event, detailHref, navigate)}
    >
      <h2 className="font-sans leading-snug">
        <Link to={detailHref} className="block break-words text-xl font-bold tracking-tight text-ink hover:text-jade">
          {insurer.name_zh}
          <span className="mt-1 block text-base font-medium tracking-normal text-ink-soft" lang="en">{insurer.name}</span>
        </Link>
      </h2>

      <div className="flex flex-wrap content-start gap-1.5" aria-label="站內類別覆蓋">
        {categoryCounts.map(({ categoryId, count }) => {
          const name = categoryName(categories, categoryId);
          return (
            <Link
              key={categoryId}
              to={`${detailHref}#cat-${categoryId}`}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-lg bg-paper-2 px-2 text-sm font-semibold text-ink transition-colors hover:bg-jade-wash"
              title={`${insurer.name_zh}・${name}：${count} 份`}
            >
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: categoryColor(categoryId) }} aria-hidden="true" />
              {name} <span className="tabular-nums text-ink-soft">{count}</span>
            </Link>
          );
        })}
      </div>

      <p className="text-sm tabular-nums text-ink-soft">
        共 {insurer.productCount} 份產品，{insurer.premiumCount > 0
          ? `${insurer.premiumCount} 份有公開保費`
          : "未收錄公開保費"}
      </p>

      <ul className="border-t border-line pt-2 text-sm">
        {products.slice(0, 3).map((product) => (
          <li key={product.id}>
            <Link
              to={`/product/${product.id}`}
              className="block truncate py-1 text-ink hover:text-jade hover:underline focus-visible:whitespace-normal"
              title={product.product_name_zh || product.product_name}
            >
              {product.product_name_zh || product.product_name}
              <span className="text-ink-soft">（{categoryName(categories, product.category)}）</span>
            </Link>
          </li>
        ))}
      </ul>

      <Link to={detailHref} className="inline-flex min-h-9 w-fit items-center gap-2 self-end font-bold text-jade hover:underline">
        睇產品 <span className="sr-only">：{insurer.name_zh}</span>
        <ArrowRight size={17} aria-hidden="true" />
      </Link>
    </article>
  );
}
