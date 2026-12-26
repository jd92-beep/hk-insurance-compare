import { AIA_DEDUCTIBLE_CONFLICT } from "@/lib/vhis-aia-conflicts";
import { Link } from "react-router";
import type { Product } from "@/types/insurance";
import { evidenceHref, type EvidenceEntry } from "@/lib/pdf-evidence";
import CertificateSourceNote from "@/components/vhis/CertificateSourceNote";
import type { Benefit } from "./benefit-sources";
import { certificateRanges, type CertificateBenefits } from "./certificate-benefits";

type Props = {
  product: Product;
  benefit: Benefit;
  index: number;
  levels: CertificateBenefits;
};

export default function CertificateBenefitRows({ product, benefit, index, levels }: Props) {
  const sources = (entry: EvidenceEntry) => <>
    <Link to={evidenceHref(product.id, entry)}
      aria-label={product.insurer_zh + " · " + entry.item + " · 原文 p." + entry.page}
      className="inline-flex min-h-11 items-center whitespace-nowrap font-semibold text-jade hover:underline">
      原文 p.{entry.page}
    </Link>
    {benefit.supplemental[index].filter(link => link.item === entry.item).map(link =>
      <Link key={link.href} to={link.href} aria-label={entry.item + " · " + link.summary} title={link.summary}
        className="inline-flex min-h-11 items-center font-semibold text-jade underline">
        {link.external ? "其他出處" : "附加條件"}{link.page ? " p." + link.page : ""}
      </Link>)}
  </>;
  return <div className="space-y-4 text-sm leading-relaxed text-ink" data-certificates={benefit.key}>
    {levels.individual.map(entry =>
      <div key={entry.fingerprint}>
        <p>{entry.limit}</p>
        <div className="flex flex-wrap gap-x-3">{sources(entry)}</div>
      </div>)}
    {levels.groups.map(({ title, base, rows }) => {
      const deductible = benefit.key === "deductible";
      const area = benefit.key === "area";
      const distinct = new Set(rows.map(row => area ? row.text : row.amount));
      const compact = !deductible && rows.length > 4 && distinct.size <= 3;
      const lines = <ul className="divide-y divide-line">
        {rows.map(({ cert, amount, text, entry, region }) => (
          <li key={entry.fingerprint} data-certificate={cert} className="flex flex-wrap items-start gap-x-3">
            <details className="min-w-[min(100%,12rem)] flex-1">
              <summary className="min-h-11 cursor-pointer content-center py-1.5">
                <span className="inline-flex w-[calc(100%-1.35em)] flex-wrap items-baseline justify-between gap-x-1 align-middle tabular-nums">
                  <span className="text-xs font-medium text-ink-soft">{cert}</span>
                  {amount && <strong>{amount}</strong>}
                  {region && <span className="basis-full text-xs text-ink-soft">非急症 · {region}</span>}
                </span>
              </summary>
              <p className="pb-2 text-ink-soft">{text}</p>
            </details>
            <span className="flex flex-wrap items-start gap-x-3 text-xs">{sources(entry)}</span>
            {deductible && cert === AIA_DEDUCTIBLE_CONFLICT.cert && (
              <div className="mb-2 basis-full border-l-2 border-amber bg-amber-wash px-2 py-1.5 [&>[role=note]]:max-w-none [&_a]:whitespace-nowrap">
                <strong className="text-xs">{cert} · 官方資料有差異</strong>
                <CertificateSourceNote cert={cert} />
              </div>
            )}
          </li>
        ))}
      </ul>;
      return <div key={base + title} data-plan-certs={base}>
        <p className="flex flex-wrap justify-between gap-x-2 border-b border-line pb-1">
          <strong>{title} <span className="font-normal text-ink-soft">{base}</span></strong>
          <span className="text-ink-soft">已列 {rows.length} 級</span>
        </p>
        {deductible && <p className="py-1 text-xs text-ink-soft">每保單年度計，只適用於指定項目。撳編號睇條件。</p>}
        {compact ? <>
          <ul className="divide-y divide-line">
            {[...distinct].map(value => <li key={value} className="flex flex-wrap items-baseline justify-between gap-x-2 py-1.5">
              <span className="text-ink-soft">級別 {certificateRanges(rows.filter(row => (area ? row.text : row.amount) === value))}</span>
              {area ? <span>{value}</span> : <strong className="tabular-nums">{value}</strong>}
            </li>)}
          </ul>
          {!area && <p className="text-xs text-ink-soft">指定保障項目合計，另受分項及條款限制。</p>}
          <details>
            <summary className="min-h-11 cursor-pointer content-center font-semibold text-jade">逐級睇條件及原文</summary>
            {lines}
          </details>
        </> : lines}
      </div>;
    })}
  </div>;
}
