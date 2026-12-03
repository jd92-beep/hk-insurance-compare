import { useState } from "react";
import { Link } from "react-router";
import type { Product } from "@/types/insurance";
import { copyShareText, legacyCopyShareText } from "@/lib/share-link";
import { type Priorities, type TravelTopic, topicEvidence, travelTopics } from "@/lib/travel-priorities";
import { comparableTiers, scopePlanText } from "@/lib/plan-scope";
import type { PlanTierItem } from "@/components/product/plan-parser";

function Evidence({ product, topic, tier, tiers = [] }: {
  product: Product;
  topic: TravelTopic;
  tier?: PlanTierItem;
  tiers?: PlanTierItem[];
}) {
  const { rows, restrictions, terms, excluded } = topicEvidence(product, topic);
  const scopedTier = product.plan_tiers.length === 1 && tiers.length === 1 ? undefined : tier;
  const scopedRows = scopedTier ? rows.flatMap(row => {
    const scoped = scopePlanText(row.limit, scopedTier, tiers);
    return scoped ? [{ ...row, limit: scoped.text }] : [];
  }) : rows;
  const scopedTerms = (values: string[]) => scopedTier
    ? values.flatMap(value => {
      const scoped = scopePlanText(value, scopedTier, tiers, "term");
      return scoped ? [scoped.text] : [];
    }) : values;
  const shownRestrictions = scopedTerms(restrictions);
  const [first, ...otherRows] = scopedRows;
  const notes = [...new Set([
    ...otherRows.map(row => scopedTier ? row.limit : row.item + " · " + row.limit),
    ...shownRestrictions.map(text => "限制 · " + text),
    ...scopedTerms(terms),
  ])].filter(note => !scopedTier || note !== first?.limit);
  if (!first && !notes.length) return <p className="text-sm text-ink-soft">{tier ? "呢個級別嘅保障摘要待核對" : "待核對 · 摘要未列明"}</p>;

  let label = "查看相關摘要 · 待核對";
  if (excluded) label = "原文列明不保";
  else if (shownRestrictions.length) label = "有相關限制，待核對";
  else if (first && !first.source_url) label = "摘要未附來源，待核對";
  else if (first?.quote && product.coverage.some(row => row.item !== first.item && row.quote === first.quote)) label = "多項保障共用摘錄，待核對";
  else if (first) label = tier ? "核對呢個級別嘅條款" : "待核對適用級別及條款";

  return (
    <div className="text-sm leading-relaxed">
      {first && <p className="break-words text-ink-soft">{!scopedTier && `${first.item} · `}{first.limit}</p>}
      <details onClick={event => event.stopPropagation()}>
        <summary className="min-h-11 cursor-pointer py-2.5 text-ink underline decoration-dotted underline-offset-4">{label}</summary>
        {notes.length > 0 && (
          <ul className="list-disc space-y-1 pl-5 text-ink-soft">
            {notes.map(note => <li key={note}>{note}</li>)}
          </ul>
        )}
        <div className="flex flex-wrap gap-x-4">
          <Link to={`/product/${product.id}${tier ? `?tier=${encodeURIComponent(tier.id)}` : ""}`} className="inline-flex min-h-11 items-center font-bold text-ink underline">{tier ? "核對呢個級別" : "核對產品級別及條款"}</Link>
          <Link to={`/data-quality?product=${encodeURIComponent(product.id)}`} className="inline-flex min-h-11 items-center text-ink underline">睇逐項來源記錄</Link>
        </div>
      </details>
    </div>
  );
}

export function PriorityCardRows({ product, priorities, tier }: {
  product: Product;
  priorities?: Priorities;
  tier?: PlanTierItem;
}) {
  if (!priorities?.selected.length || product.category !== "travel") return null;
  const topics = travelTopics.filter(topic => priorities.selected.includes(topic.id));
  const tiers = tier ? comparableTiers(product) : undefined;
  return (
    <div className="my-2 rounded-xl bg-paper-2 px-3 py-2">
      <dl aria-label="關心嘅保障" className="space-y-2">
        {topics.map(topic => (
          <div key={topic.id}>
            <dt className="text-sm font-bold">
              {topic.label}
              {priorities.required.includes(topic.id) && <span className="ml-2 text-xs text-ink-soft">一定要有</span>}
            </dt>
            <dd><Evidence product={product} topic={topic} tier={tier} tiers={tiers} /></dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function PriorityComparison({ products, priorities }: { products: Product[]; priorities: Priorities }) {
  const [copyState, setCopyState] = useState<"ready" | "done" | "manual">("ready");
  const topics = travelTopics.filter(topic => priorities.selected.includes(topic.id));
  const travel = products.filter(product => product.category === "travel");
  if (!travel.length || !topics.length) return null;

  const questions = topics.map(topic => topic.question).join("\n");
  async function copyQuestions() {
    const ok = await copyShareText(questions, navigator.clipboard?.writeText?.bind(navigator.clipboard), legacyCopyShareText);
    setCopyState(ok ? "done" : "manual");
  }

  return (
    <section aria-label="優先比較嘅旅保項目" className="mb-8 rounded-card border border-line bg-paper p-5 sm:p-7">
      <h2 className="font-serif text-2xl font-bold">你關心嘅旅保項目</h2>
      {topics.map(topic => (
        <div key={topic.id} className="mt-4 border-t border-line pt-4">
          <h3 className="font-bold">
            {topic.label}
            {priorities.required.includes(topic.id) && <span className="ml-2 text-sm text-ink-soft">一定要有</span>}
          </h3>
          <div className="mt-2 grid gap-3 sm:grid-cols-[repeat(auto-fit,minmax(12rem,1fr))]">
            {travel.map(product => (
              <div key={product.id} className="min-w-0 rounded-xl bg-paper-2 p-3">
                <p className="mb-1 text-sm font-bold">{product.insurer_zh} · {product.product_name_zh || product.product_name}</p>
                <Evidence product={product} topic={topic} />
              </div>
            ))}
          </div>
          <p className="mt-2 text-sm text-ink-soft">{topic.question}</p>
        </div>
      ))}
      <button type="button" className="btn-ghost mt-4" onClick={copyQuestions}>複製核對問題</button>
      <span role="status" className="ml-2 text-sm">{copyState === "done" && "已複製"}</span>
      {copyState === "manual" && (
        <textarea aria-label="手動複製核對問題" className="mt-2 block w-full rounded border p-2" readOnly
          value={questions} onFocus={event => event.target.select()} />
      )}
    </section>
  );
}
