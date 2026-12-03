import { useState } from "react";
import { Link } from "react-router";
import type { Product } from "@/types/insurance";
import { evidenceEntries, evidenceHref, sourceTarget } from "@/lib/pdf-evidence";
import { topicEvidence, travelTopics, writePriorities, type Priorities, type TopicId } from "@/lib/travel-priorities";

// Some legacy records attach the same quotation to unrelated benefits.
const eventWords: Record<TopicId, RegExp> = {
  medical: /醫療|求診|住院/,
  delay: /延誤/,
  baggage: /行李|個人財物/,
  cancel: /取消旅程|旅程取消|取消行程/,
  ski: /滑雪|冬季運動/,
  rental: /租車|租用車輛|租賃車輛/,
};

export function TravelShortlist({ products, priorities }: { products: Product[]; priorities: Priorities }) {
  const topics = travelTopics.filter(topic => priorities.selected.includes(topic.id));
  const [choice, setChoice] = useState<TopicId>();
  const topic = topics.find(item => item.id === choice) ?? topics.find(item => priorities.required.includes(item.id)) ?? topics[0];
  if (!topic) return null;

  const candidates = products.flatMap(product => {
    const evidence = topicEvidence(product, topic);
    if (evidence.excluded) return [];
    const sourced = evidence.rows.filter(row => sourceTarget(row.source_url));
    // Prefer a distinct excerpt over one shared across unrelated benefit rows.
    const conditional = sourced.find(item =>
      item.quote && item.quote.length <= 180 && eventWords[topic.id].test(item.quote) &&
      /因|如|若|只限|僅限|須|必須|不適用|不承保|被盜/.test(item.quote) &&
      !product.coverage.some(other => other !== item && other.quote === item.quote)
    );
    const row = conditional ?? sourced[0];
    const note = evidence.restrictions[0] ?? evidence.terms[0];
    if (!row && !note) return [];
    const withSource = topics.filter(item => topicEvidence(product, item).rows.some(r => sourceTarget(r.source_url)));
    const requiredCount = withSource.filter(item => priorities.required.includes(item.id)).length;
    return [{ product, row, note, condition: conditional?.quote, requiredCount, count: withSource.length }];
  }).sort((a, b) =>
    b.requiredCount - a.requiredCount ||
    b.count - a.count ||
    Number(Boolean(b.condition)) - Number(Boolean(a.condition)) ||
    Number(Boolean(b.row)) - Number(Boolean(a.row))
  ).slice(0, 2);

  const params = writePriorities(new URLSearchParams(), priorities);
  params.set("ids", candidates.map(({ product }) => product.id).join(","));
  return (
    <section aria-label="值得比較嘅旅保計劃" className="mt-4 rounded-card border border-jade/40 bg-paper px-4 py-4 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-serif text-xl font-bold text-ink sm:text-2xl">按你關心嘅保障比較</h2>
        {topics.length > 1
          ? <select aria-label="切換比較項目" className="min-h-11 rounded-lg border border-line bg-paper px-2 font-bold" value={topic.id} onChange={event => setChoice(event.target.value as TopicId)}>
              {topics.map(item => <option key={item.id} value={item.id}>{item.label}{priorities.required.includes(item.id) && " · 一定要有"}</option>)}
            </select>
          : <span className="rounded-lg bg-jade-wash px-2 py-1 text-sm font-bold">{topic.label}</span>}
      </div>
      <p className="mt-3 border-l-2 border-jade pl-3 text-sm leading-relaxed"><strong>要核對：</strong>{topic.question}</p>
      {candidates.length === 0 && <p className="mt-4">暫時搵唔到有相關摘要嘅候選計劃。可以更改關心項目或查看下面嘅產品資料。</p>}
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {candidates.map(({ product, row, note, condition, requiredCount }) => {
          const entry = row && evidenceEntries(product).find(item => item.kind === "coverage" && item.index === product.coverage.indexOf(row));
          return (
            <article key={product.id} className="min-w-0 rounded-xl border border-line bg-paper-2 px-3 py-3 sm:px-4">
              <h3 className="font-bold text-ink"><Link to={`/product/${product.id}`} className="underline decoration-line-strong underline-offset-4">{product.product_name_zh || product.product_name}</Link></h3>
              <p className="mt-1 text-sm leading-relaxed"><strong>{condition ? "索償條件摘要（待核對）" : "保障摘要（待核對）"} · </strong>{condition ?? (row ? row.item + " · " + row.limit : "未列明賠償條件")}</p>
              {note && <p className="mt-1 text-sm leading-relaxed"><strong>相關條款 · </strong>{note}</p>}
              {requiredCount < priorities.required.length && <p className="mt-1 text-sm font-semibold">部分必須項目仍欠來源，要另外核對。</p>}
              <Link className="inline-flex min-h-11 items-center text-sm font-bold text-ink underline" to={entry ? evidenceHref(product.id, entry) : `/product/${product.id}`}>{entry ? "查看資料來源 →" : "查看產品資料 →"}</Link>
            </article>
          );
        })}
      </div>
      {candidates.length === 2 && <Link className="btn-primary mt-3" to={{ pathname: "/compare", search: params.toString() }}>並排比較呢兩款</Link>}
      {candidates.length > 0 && <p className="mt-2 text-xs text-ink-soft">優先展示有較多所選項目附來源嘅產品。所選保障及賠償條件仍須按計劃級別核對。</p>}
    </section>
  );
}
