import { publicSourceLink } from "@/lib/public-source-link";
import type { PremiumSample, Product } from "@/types/insurance";
import { useState } from "react";
import { usePolicyDate } from "@/hooks/use-policy-calendar";
import { Link } from "react-router";
import { evidenceEntries, evidenceHref } from "@/lib/pdf-evidence";
import { premiumSourceLinks } from "@/lib/premium-source-links";
import { matchesTravelPeriod, travelTariffPeriods } from "@/lib/travel-plan-rows";
import { premiumExamples, sampleAmount, sampleColumns, sampleTimeContext, sampleTitle } from "@/lib/premium-sample";

export default function PremiumExample({ product, tier }: { product: Product; tier?: string }) {
  const now = usePolicyDate();
  return <>{premiumExamples(product, tier, now).map((sample, i) =>
    <ExampleTable key={[product.id, tier, i].join(":")} product={product} sample={sample} tier={tier} />
  )}</>;
}

function ExampleTable({ product, sample, tier }: { product: Product; sample: PremiumSample; tier?: string }) {
  const [period, setPeriod] = useState("");
  const offerProofs = sample.trialOffer ? evidenceEntries(product).filter(entry =>
    entry.kind === "citation" && entry.review?.source === sample.trialOffer?.source &&
    product.citations?.[entry.index]?.claim_field === "promo") : [];
  const offerLink = !offerProofs.length && sample.trialOffer && publicSourceLink(sample.trialOffer.source);
  const periods = product.category === "travel" && sample.rows.some(row => row.tariffOnly)
    ? travelTariffPeriods(sample.rows.map(row => row.plan)) : [];
  const rows = period ? sample.rows.filter(r => matchesTravelPeriod(r.plan, period)) : sample.rows;
  const byAge = sample.rows[0].noAge === undefined;
  const columns = sampleColumns(sample);
  const sourceFor = premiumSourceLinks(product, sample);
  const sources = [...new Set(sample.rows.map(r => r.source ?? sample.source))];
  const sourceLabel = (url: string) => {
    const rows = sample.rows.filter(r => (r.source ?? sample.source) === url);
    if (sample.illustration) {
      const groups = [...new Set(rows.map(row => row.plan.split("｜")[0]))];
      if (groups.length === 1 && /^(男|女)$/.test(groups[0])) return `${groups[0]}性版`;
    }
    // One carrier can use the same tier names in separate single and annual PDFs.
    if (product.category === "travel" && sample.method === "published-table") {
      const periods = [...new Set(rows.map(row => row.plan.split(" · ")[1]))];
      if (periods.length <= 2 && periods.every(period => /^(?:單次\d+日|全年)/.test(period))) {
        return periods.join("／");
      }
    }
    const names = [...new Set(rows.map(r => r.tier && r.tier.length < r.plan.length ? r.tier : r.plan))];
    if (names.length <= 3) return names.join("／");
    const plans = [...new Set(rows.map(r => r.plan.split(" · ")[0].split("＋")[0].replace(/ [A-D]$/, "")))];
    return plans.length <= 3 ? plans.join("／") : `${names[0]}等 ${names.length} 項`;
  };
  return (
    <section data-premium-example={sample.method} className="my-3 min-w-0 rounded-xl border border-line bg-paper p-3 text-sm text-ink">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <strong>{sampleTitle(sample)}</strong>
        <time className="tabular-nums text-ink-soft" dateTime={sample.checked}>{sample.checked}</time>
      </div>
      <p className="my-1.5 leading-relaxed">{sample.scenario}</p>
      <p className="mb-1.5 leading-relaxed text-ink-soft">{sampleTimeContext(sample)}</p>
      {periods.length > 1 && <label className="mb-2 flex flex-wrap items-center gap-2 font-semibold">
        旅程日數
        <select value={period} onChange={e => setPeriod(e.target.value)}
          className="min-h-11 rounded-lg border border-line bg-paper-2 px-3 text-ink">
          <option value="">全部日數</option>
          {periods.map(p => <option key={p} value={p}>{p}</option>)}
        </select>
      </label>}
      {rows.length > 8 && <p className="mb-1 text-xs font-medium text-ink-soft">
        共 {rows.length} 行 · 在表內上下捲動查看
      </p>}
      <div key={period} className={rows.length > 8 ? "max-h-96 overflow-auto border-y border-line" : "overflow-x-auto"}
        role={rows.length > 8 ? "region" : undefined} aria-label={rows.length > 8 ? "各級別試算保費" : undefined}
        tabIndex={rows.length > 8 ? 0 : undefined} data-lenis-prevent={rows.length > 8 || undefined}>
      <table className="w-full text-right tabular-nums">
        <caption className="sr-only">{tier || product.product_name_zh} · {sampleTitle(sample)} · {sample.currency}</caption>
        <thead className="sticky top-0 bg-paper text-ink-soft"><tr>
          <th className="text-left" scope="col">{sample.rows.every(row => /^(男|女)$/.test(row.plan)) ? "性別" : "級別／條件"}</th>
          {columns.map(key => <th key={key} scope="col">{byAge ? key.slice(3) + " 歲" : sample.groupOfferUntil ? "全單總額" : "參考保費"}</th>)}
        </tr></thead>
        <tbody>{rows.map(r => (
          <tr className="border-t border-line" key={r.plan}>
            <th scope="row" className="min-w-16 break-words py-2 pr-1 text-left font-medium">{r.plan}</th>
            {columns.map(column => {
              const link = sourceFor(r, column);
              const amount = sampleAmount(sample, r[column]);
              return (
                <td key={column} className="whitespace-nowrap pl-2 text-[13px] font-bold">
                  {link ? (
                    <Link to={link.href} title={link.summary} className="inline-flex min-h-9 items-center text-jade underline underline-offset-4"
                      aria-label={`${r.plan} · ${byAge ? column.slice(3) + " 歲 · " : ""}${amount} · 核對${sample.illustration ? "小冊子" : "保費表"}第 ${link.page} 頁`}>
                      {amount}
                    </Link>
                  ) : amount}
                </td>
              );
            })}
          </tr>
        ))}</tbody>
      </table>
      </div>
      <p className="mt-1 text-ink-soft">{sample.conditions}</p>
      {offerLink && <a className="block w-fit py-1.5 font-semibold text-jade underline"
        href={offerLink.url} target="_blank" rel="noopener noreferrer">核對官網優惠期及資格 ↗</a>}
      {offerProofs.length > 0 && <details className="mt-2">
        <summary className="cursor-pointer py-1.5 font-semibold text-jade">核對試算優惠條款</summary>
        <ul>{offerProofs.map(entry => <li key={entry.fingerprint}>
          <Link className="inline-block py-1.5 text-jade underline underline-offset-4" to={evidenceHref(product.id, entry)}>
            {entry.item} · 原文第 {entry.page} 頁
          </Link>
        </li>)}</ul>
      </details>}
      <p className="mt-1 text-ink-soft">只供參考，唔係你嘅即時報價。</p>
      {sources.map(url => {
        const source = publicSourceLink(url);
        return source ? <a key={url} className="block w-fit py-1.5 font-semibold text-jade underline" href={source.url} target="_blank" rel="noopener noreferrer">
          {sources.length > 1 && sourceLabel(url) + "："}
          <span className="whitespace-nowrap">{source.sourcePageOnly ? "查來源頁（版本另核）" : sample.illustration ? "查來源小冊子" : sample.method === "published-table" ? "查保費表" : sample.method === "official-display" ? "查來源資料" : "去官網重新試算"} ↗</span>
        </a> : <Link key={url} to={`/documents?product=${encodeURIComponent(product.id)}`} className="block w-fit py-1.5 font-semibold text-jade underline">查產品文件記錄</Link>;
      })}
    </section>
  );
}
