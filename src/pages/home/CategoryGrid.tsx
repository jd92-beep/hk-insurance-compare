import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { Link } from "react-router";
import { useCategories } from "@/providers/InsuranceDataProvider";
import { ACTIVITIES } from "@/lib/landing-photos";
import { useReducedMotion } from "@/hooks/use-reduced-motion";

export default function CategoryGrid() {
  const rail = useRef<HTMLDivElement>(null);
  const categories = useCategories();
  const reduced = useReducedMotion();
  const [start, setStart] = useState(true);
  const [end, setEnd] = useState(false);

  useEffect(() => {
    const list = rail.current;
    if (!list) return;
    const update = () => {
      setStart(list.scrollLeft < 2);
      setEnd(list.scrollLeft + list.clientWidth >= list.scrollWidth - 2);
    };
    const observer = new ResizeObserver(update);
    observer.observe(list);
    list.addEventListener("scroll", update, { passive: true });
    return () => { observer.disconnect(); list.removeEventListener("scroll", update); };
  }, []);

  function move(direction: number) {
    const list = rail.current;
    if (!list) return;
    const [a, b] = list.querySelectorAll("a");
    list.scrollBy({ left: direction * (b.offsetLeft - a.offsetLeft), behavior: reduced ? "instant" : "smooth" });
  }

  return (
    <section id="categories-grid" aria-labelledby="browse-title" className="site-container scroll-mt-16 py-12 md:py-16">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h2 id="browse-title" className="home-title">想比較邊類保險？</h2>
        <div className="flex items-center gap-2">
          <Link to="/categories" className="mr-4 hidden py-2 font-bold text-jade hover:underline sm:block">全部類別</Link>
          <button className="rail-button" aria-label="上一個類別" disabled={start} onClick={() => move(-1)}><ArrowLeft size={20} /></button>
          <button className="rail-button" aria-label="下一個類別" disabled={end} onClick={() => move(1)}><ArrowRight size={20} /></button>
        </div>
      </div>
      <div ref={rail} className="category-rail">
        {ACTIVITIES.map(activity => {
          const category = categories.find(c => c.id === activity.category);
          return (
            <Link key={activity.id} to={"/category/" + activity.category} className="group">
              <div className="overflow-hidden rounded-2xl bg-paper-2">
                <img loading="lazy" src={activity.photo} alt={activity.alt} width={600} height={400}
                  className="aspect-[3/2] w-full object-cover motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:scale-105" />
              </div>
              <h3 className="mt-4 flex items-center justify-between gap-1 font-extrabold group-hover:text-jade">
                {category?.name_zh || activity.title}<ArrowUpRight size={19} className="shrink-0 text-jade" aria-hidden="true" />
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{activity.line}</p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
