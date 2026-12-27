import { FileText } from "lucide-react";
import { Link } from "react-router";
import { certificateOf, type ClauseSource } from "./clause-source";

export default function ClauseSourceLink({ source, claim }: { source: ClauseSource; claim: string }) {
  const label = source.exact ? "核對本項原文" : "查找來源（待核實）";

  return (
    <div className="flex flex-wrap items-center gap-x-2 text-small text-jade">
      <Link
        to={source.href}
        aria-label={source.mainCertificate ? `${label}（${source.mainCertificate}）：${claim}` : `${label}：${claim}`}
        className="inline-flex min-h-11 min-w-0 max-w-full flex-wrap items-center gap-1.5 rounded-lg px-2 font-medium hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jade"
      >
        <FileText size={15} aria-hidden="true" className="shrink-0" />
        {label}{source.mainCertificate && <span className="break-all text-xs tabular-nums"> · {source.mainCertificate}</span>}
      </Link>
      {source.related?.length ? (
        <details className="min-w-0 max-w-full rounded-md open:basis-full">
          <summary className="min-h-11 w-fit cursor-pointer px-2 py-3 font-medium hover:underline">
            補充原文（{source.related.length}）
          </summary>
          {source.mainCertificate ? <PlanPassages refs={source.related} /> : (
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
          )}
        </details>
      ) : null}
    </div>
  );
}

function PlanPassages({ refs }: { refs: NonNullable<ClauseSource["related"]> }) {
  // All passages quote the same claim. Keep every original link in the
  // disclosure instead of repeating the whole claim once per PDF page.
  const byDocument = new Map<string, typeof refs>();
  for (const ref of refs) {
    const group = byDocument.get(ref.document) ?? [];
    group.push(ref);
    byDocument.set(ref.document, group);
  }
  return (
    <ul className="max-h-72 list-none divide-y divide-line overflow-y-auto border-l-2 border-line pl-3"
      aria-label="按完整認可編號核對補充原文">
      {Array.from(byDocument, ([doc, passages]) => (
        <li key={doc} className="flex flex-wrap items-center gap-x-2 py-1">
          <span title={doc} className="break-all text-xs font-semibold tabular-nums text-ink-soft">{certificateOf(doc)}</span>
          <span className="flex flex-wrap items-center gap-x-1">
            {passages.map((passage, i) => (
              <Link key={passage.href} to={passage.href}
                aria-label={`${doc}，第${passage.page}頁，補充原文 ${i + 1}`}
                className="inline-flex min-h-11 items-center rounded px-2 font-medium hover:underline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-jade">
                p.{passage.page}{passages.length > 1 && ` · ${i + 1}`}
              </Link>
            ))}
          </span>
        </li>
      ))}
    </ul>
  );
}
