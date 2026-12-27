import { officialOnly } from "@/lib/pdf-delivery";
import { publicSourceLink } from "@/lib/public-source-link";
import { evidenceEntries, sourceTarget } from "@/lib/pdf-evidence";
import { Link } from "react-router";
import { useState } from "react";
import type { TierBreakdown } from "@/lib/travel-benefit-rows";
import type { Product } from "@/types/insurance";
import { evidenceHref, sourceHref } from "@/lib/pdf-evidence";
import { htmlPage } from "@/lib/external-coverage";
import { externalPageCue } from "@/lib/external-page-cue";
import { supplementScope, type Benefit } from "./benefit-sources";
import { CoverageLimitCell } from "./cells";
import { certificateBenefits } from "./certificate-benefits";
import CertificateBenefitRows from "./CertificateBenefitRows";

type CellProps = { benefit: Benefit; product: Product; index: number };

function Level({ row }: { row: TierBreakdown["rows"][number] }) {
  return <dl data-benefit-tier="" className="py-1.5">
    <div className="flex flex-wrap items-baseline justify-between gap-x-1 text-ink">
      <dt className="text-sm font-semibold">{row.label}</dt>
      <dd className="ml-auto max-w-full text-end font-bold leading-relaxed tabular-nums [overflow-wrap:anywhere]">
        {row.value}
      </dd>
      {row.detail && <dd className="mt-0.5 basis-full text-end text-sm leading-relaxed tabular-nums text-ink-soft">{row.detail}</dd>}
    </div>
  </dl>;
}

function BenefitBody({ benefit, product, index }: CellProps) {
  const [showSupplements, setShowSupplements] = useState(false);
  const value = benefit.limits[index];
  const tiers = benefit.tiers[index];
  const context = benefit.related?.[product.id];
  const relatedLinks = context?.links.map(([label, url]) => {
    const display = publicSourceLink(url);
    if (display) return <a key={url} href={display.url} target="_blank" rel="noopener noreferrer"
      className="inline-flex min-h-8 items-center text-sm font-semibold text-jade hover:underline">
      {label}{display.historical ? "（官方歷史原檔）" : display.sourcePageOnly ? "（記錄頁碼；官方來源頁）" : ""} ↗</a>;
    const target = sourceTarget(url);
    const entry = target?.local ? evidenceEntries(product).find(e => e.review && sourceTarget(e.url, e.page)?.url === target.url && e.page === target.page) : undefined;
    return <Link key={url} to={entry ? evidenceHref(product.id, entry) : `/documents?product=${encodeURIComponent(product.id)}`}
      className="inline-flex min-h-8 items-center text-sm font-semibold text-jade hover:underline">{label} · {entry ? "查看摘錄" : "查產品文件（頁面待核對）"}</Link>;
  });
  if (!value && context?.note) return <div className="text-sm leading-relaxed text-ink-soft">
    <strong className="text-ink">未核到對等保障</strong>
    <p>{context.note}</p>
    <div className="flex flex-wrap gap-x-3">{relatedLinks}</div>
  </div>;
  if (!value) return <div className="text-sm leading-relaxed text-ink-soft">
    {benefit.standalone ? "未核到同類項目" : "未核到對應條款"}
    <Link className="mt-1 block w-fit font-semibold text-jade hover:underline" to={`/documents?product=${product.id}`}>查產品文件</Link>
  </div>;
  const levels = certificateBenefits(product, benefit, index);
  if (levels) return <CertificateBenefitRows {...{ product, benefit, index, levels }} />;
  const itemNames = benefit.items[index] ?? [];
  const originalItem = itemNames.length === 1 && itemNames[0] !== benefit.label ? itemNames[0] : null;
  return <>
    {originalItem && <p className="pb-1 text-sm font-semibold text-ink-soft">原項目：{originalItem}</p>}
    {tiers ? <>
      {tiers.notes.map((note, i) => <p key={i} className="pt-2 text-sm leading-relaxed text-ink-soft">{note}</p>)}
    </> : <CoverageLimitCell limit={value} highlight={false} />}
    <div className="flex flex-wrap gap-x-3 text-sm font-semibold text-jade">
      {benefit.entries[index].map(entry => {
        const cue = externalPageCue(entry);
        const html = htmlPage(entry);
        const page = entry.page ? (cue ? "原文位置 p." : "原文 p.") + entry.page : html ? "網頁摘錄" : "來源";
        const label = benefit.entries[index].length > 1 ? entry.item + " · " + page : page;
        const href = sourceHref(entry.url, entry.page);
        const title = product.insurer_zh + " · " + entry.item + " · " + page;
        const classes = "inline-flex min-h-8 items-center hover:underline";
        // Keep the saved text reachable when the live site changes or blocks access.
        return entry.review || cue || html || (officialOnly && sourceTarget(entry.url)?.local)
          ? <Link key={entry.index} to={evidenceHref(product.id, entry)} className={classes} aria-label={title}>{label}</Link>
          : href && <a key={entry.index} href={href} className={classes} target="_blank" rel="noopener noreferrer" aria-label={title}>{label} ↗</a>;
      })}
      {relatedLinks}
    </div>
    {benefit.supplemental[index].length > 0 && <div className="text-sm leading-relaxed">
      <button type="button" aria-expanded={showSupplements} onClick={() => setShowSupplements(open => !open)}
        className="min-h-8 font-semibold text-jade underline underline-offset-2">
        {showSupplements ? "收起" : "其他適用條款"}（{benefit.supplemental[index].length}）
      </button>
      {showSupplements && <ul className="space-y-1 pb-2">
        {benefit.supplemental[index].map(({ href, page, summary, item, limit, external }) => {
          const scope = supplementScope(limit);
          const short = external ? summary : summary.split(" · ").at(-1) || summary;
          const label = short.length > 48 ? short.slice(0, 48) + "…" : short;
          return <li key={href + item}>
            <Link to={href} title={summary} className="inline-block min-h-8 font-semibold text-jade underline underline-offset-2">
              {item}{scope ? `（${scope}）` : ""} · {label} · {page ? (external ? "原文位置 p." : "p.") + page : "外部網頁"}
            </Link>
          </li>;
        })}
      </ul>}
    </div>}
  </>;
}


// On narrow screens each product gets its own stack under the same benefit.
export function BenefitCell(props: CellProps) {
  return <div data-benefit={props.benefit.key} className="[&>dl]:border-b [&>dl]:border-line/70">
    {props.benefit.tiers[props.index]?.rows.map(row => <Level key={row.label} row={row} />)}
    <BenefitBody {...props} />
  </div>;
}

// Use real table rows, not independent lists: even a wrapped condition in one
// column must move the next level of every other column down by the same amount.
export function BenefitGroup({ benefit, products }: { benefit: Benefit; products: Product[] }) {
  const depth = Math.max(0, ...benefit.tiers.map(t => t?.rows.length ?? 0));
  return <tbody data-benefit={benefit.key} className="border-b border-line">
    {Array.from({ length: depth + 1 }, (_, line) => (
      <tr key={line}>
        {line === 0 && <th rowSpan={depth + 1} scope="rowgroup" className="compare-label-col sticky left-0 z-10 border-r border-line bg-paper px-3 py-4 text-left align-top text-base font-semibold text-ink fold:px-4">
          {benefit.label}
        </th>}
        {products.map((product, i) => {
          const rows = benefit.tiers[i]?.rows ?? [];
          if (line > rows.length) return null;
          const row = rows[line];
          return <td key={product.id} rowSpan={row ? 1 : depth + 1 - line}
            className={`min-w-0 border-l border-line px-3 align-top text-base leading-relaxed text-ink lg:px-5 ${line === 0 ? (row ? "pt-2" : "pt-4") : ""} ${row ? "relative after:absolute after:inset-x-3 after:bottom-0 after:border-b after:border-line/70 lg:after:inset-x-5" : "pb-3"}`}>
            {row ? <Level row={row} /> : <BenefitBody benefit={benefit} product={product} index={i} />}
          </td>;
        })}
      </tr>
    ))}
  </tbody>;
}
