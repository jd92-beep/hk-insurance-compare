import { Link } from "react-router";
import type { TierBreakdown } from "@/lib/travel-benefit-rows";
import type { Product } from "@/types/insurance";
import { evidenceHref, sourceHref } from "@/lib/pdf-evidence";
import type { Benefit } from "./benefit-sources";
import { CoverageLimitCell } from "./cells";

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
  const value = benefit.limits[index];
  const tiers = benefit.tiers[index];
  const context = benefit.related?.[product.id];
  const relatedLinks = context?.links.map(([label, url]) => (
    <a key={url} href={url} target="_blank" rel="noopener noreferrer"
      className="inline-flex min-h-8 items-center text-sm font-semibold text-jade hover:underline">{label} ↗</a>
  ));
  if (!value && context?.note) return <div className="text-sm leading-relaxed text-ink-soft">
    <strong className="text-ink">未核到對等保障</strong>
    <p>{context.note}</p>
    <div className="flex flex-wrap gap-x-3">{relatedLinks}</div>
  </div>;
  if (!value) return <div className="text-sm leading-relaxed text-ink-soft">
    {benefit.standalone ? "未核到同類項目" : "未核到對應條款"}
    <Link className="mt-1 block w-fit font-semibold text-jade hover:underline" to={`/documents?product=${product.id}`}>查產品文件</Link>
  </div>;
  return <>
    {tiers ? <>
      {tiers.notes.map((note, i) => <p key={i} className="pt-2 text-sm leading-relaxed text-ink-soft">{note}</p>)}
    </> : <CoverageLimitCell limit={value} highlight={false} />}
    <div className="flex flex-wrap gap-x-3 text-sm font-semibold text-jade">
      {benefit.entries[index].map(entry => {
        const label = entry.page ? "原文 p." + entry.page : "來源";
        const href = sourceHref(entry.url, entry.page);
        const title = product.insurer_zh + " · " + entry.item + " · " + label;
        const classes = "inline-flex min-h-8 items-center hover:underline";
        return entry.review
          ? <Link key={entry.index} to={evidenceHref(product.id, entry)} className={classes} aria-label={title}>{label}</Link>
          : href && <a key={entry.index} href={href} className={classes} target="_blank" rel="noopener noreferrer" aria-label={title}>{label} ↗</a>;
      })}
      {relatedLinks}
    </div>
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
