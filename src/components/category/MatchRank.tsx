import type { CategoryRank } from "@/lib/category-ranking";

export default function MatchRank({ result }: { result: CategoryRank }) {
  const { position, tied, match } = result;
  if (position === null) return <p className="text-sm text-ink-soft">
    {result.referenceOnly ? "參考記錄，不參與排名" : "未有符合所選項目的可核對摘要，不參與排名"}
  </p>;
  return <details className="rounded-lg bg-jade-wash px-3 text-sm text-ink" data-prevent-card-click=""
    onClick={event => event.stopPropagation()}>
    <summary className="cursor-pointer py-2 font-semibold">
      {tied && "並列"}第 {position} 位 · 摘要符合 {match.matchedCount}/{match.totalSelected} 項
    </summary>
    <div className="space-y-2 pb-3 leading-relaxed">
      {!!match.matchedTags.length && <p><b>符合：</b>{match.matchedTags.map(t => t.label).join("、")}</p>}
      {!!match.missingTags.length && <p className="text-ink-soft"><b>未確認或有限制：</b>{match.missingTags.map(t => t.label).join("、")}</p>}
    </div>
  </details>;
}
