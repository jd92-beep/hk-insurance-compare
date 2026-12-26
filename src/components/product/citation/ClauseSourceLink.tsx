import { FileText } from "lucide-react";
import { Link } from "react-router";
import type { ClauseSource } from "./clause-source";

export default function ClauseSourceLink({ source, claim }: { source: ClauseSource; claim: string }) {
  const label = source.exact ? "核對本項原文" : "查找來源（待核實）";

  return (
    <div className="flex flex-wrap items-center gap-x-2 text-small text-jade">
      <Link
        to={source.href}
        aria-label={`${label}：${claim}`}
        className="inline-flex min-h-11 w-fit items-center gap-1.5 rounded-lg px-2 font-medium hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jade"
      >
        <FileText size={15} aria-hidden="true" className="shrink-0" />
        {label}
      </Link>
      {source.related?.length ? (
        <details className="min-w-0 max-w-full rounded-md open:basis-full">
          <summary className="min-h-11 w-fit cursor-pointer px-2 py-3 font-medium hover:underline">
            補充原文（{source.related.length}）
          </summary>
          <ul className="list-none divide-y divide-line border-l-2 border-line pl-3">
            {source.related.map((ref, i) => (
              <li key={ref.href}>
                <Link to={ref.href} className="block min-h-11 break-words py-2 hover:underline focus-visible:outline-2 focus-visible:outline-jade">
                  <span className="block text-xs font-medium text-ink-soft">
                    {i + 1} · {ref.external ? "外部來源" : "保單文件"} · {ref.document}{ref.page ? ` · p.${ref.page}` : ""}
                  </span>
                  {ref.summary}
                </Link>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
