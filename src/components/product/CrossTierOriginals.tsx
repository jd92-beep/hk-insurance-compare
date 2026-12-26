import { Link } from "react-router";

export interface CrossTierOriginal {
  label: string;
  text: string;
  sources: { href: string; label: string }[];
}

/** Kept outside the scoped values: these are series summaries, not selected-tier benefits or prices. */
export default function CrossTierOriginals({ rows, section }: { rows: CrossTierOriginal[]; section: string }) {
  if (!rows.length) return null;
  return (
    <details className="mt-5 min-w-0 rounded-xl border border-line bg-paper-2 p-4" data-testid={`cross-tier-${section}`}>
      <summary className="min-h-11 cursor-pointer font-semibold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jade">
        查看未切分嘅跨級資料（{rows.length} 項）
      </summary>
      <p className="mt-2 text-sm leading-relaxed text-ink-soft">
        以下係本站保留嘅完整系列摘要，可能包括其他計劃、金額及條件，唔代表全部適用於所選計劃，亦唔係個人報價。請按各項來源核對保單及適用級別。
      </p>
      <ul className="mt-4 space-y-5">
        {rows.map((row, index) => <li key={`${index}-${row.label}`} className="min-w-0 border-t border-line pt-3">
          <p className="font-semibold text-ink">{row.label}</p>
          <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink-soft">{row.text}</p>
          <div className="mt-2 flex flex-wrap gap-x-4">
            {row.sources.map((source, i) => <Link key={`${source.href}-${i}`} to={source.href}
              className="inline-flex min-h-11 items-center text-sm font-semibold text-jade underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jade">
              {source.label}
            </Link>)}
          </div>
        </li>)}
      </ul>
    </details>
  );
}
