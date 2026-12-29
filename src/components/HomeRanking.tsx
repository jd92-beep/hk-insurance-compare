import { ExternalLink } from "lucide-react";
import { HOME_SCENARIOS, homeRankReason, type HomeRankedProduct, type HomeScenarioId } from "@/lib/homeRanking";

function money(value: number) {
  return `HK$${new Intl.NumberFormat("zh-HK").format(value)}`;
}

export function HomeRankingSummary({ scenario, results }: {
  scenario: HomeScenarioId;
  results: readonly HomeRankedProduct[];
}) {
  const { description, criteria } = HOME_SCENARIOS.find(option => option.id === scenario)!;
  const reason = homeRankReason(results);
  const comparable = results.filter(row => row.score !== null).length;
  const leaders = results.filter(row => row.rank === 1);
  const unscored = results.filter(row => row.score === null);
  const partial = results.filter(row => row.score !== null && row.pendingPoints > 0).length;
  return (
    <section aria-label="家居情境排行方法" className="rounded-xl border border-line bg-paper px-4 py-3 text-sm text-ink-soft sm:px-5">
      <p className="font-bold text-ink" role="status">
        {`${comparable} 款有可計分資料${partial ? `（${partial} 款部分待核）` : ""} · ${results.length - comparable} 款未計分`}
      </p>
      <p className="mt-1 leading-relaxed">{description}</p>
      {partial > 0 && <p className="mt-1 leading-relaxed">
        暫按已核實項目排位。待核唔代表不保，資料較少嘅計劃可能排後；補齊後名次可以改變。
      </p>}
      {reason && <p className="mt-1 font-semibold leading-relaxed text-jade">{reason}</p>}
      {leaders.length > 1 && <p className="mt-1 font-semibold leading-relaxed text-jade">
        {leaders.map(row => row.product.insurer_zh).join("、")}同得 {leaders[0].score} 分，{partial ? "暫時並列首位" : "並列首位"}。
      </p>}
      {unscored.length > 0 && <details className="mt-1">
        <summary className="min-h-11 cursor-pointer py-2.5 font-bold text-ink">點解有 {unscored.length} 款未計分？</summary>
        <ul className="space-y-1 pl-5 [list-style-type:disc]">
          {unscored.map(({ product, referenceOnly, rows }) => <li key={product.id}>
            <strong>{product.insurer_zh}：</strong>
            {rows.find(row => row.evidence)?.evidence?.text ?? (referenceOnly
              ? "只供參考，未核到適用版本。" : "未核到呢個情景所需嘅可比條款，唔代表不保。")}
          </li>)}
        </ul>
      </details>}
      <details className="mt-1">
        <summary className="min-h-11 cursor-pointer py-2.5 font-bold text-jade">睇評分準則及限制</summary>
        <ul className="space-y-1 pl-5 [list-style-type:disc]">
          {criteria.map(criterion => (
            <li key={criterion.id}>
              <strong className="text-ink">{criterion.label} · {criterion.weight} 分：</strong>
              {criterion.benchmark === 1 ? "只計有冇列明呢項保障，唔代表各款保障範圍或金額相同。" :
                "lowerIsBetter" in criterion ? `以 ${money(criterion.benchmark)} 損失減自負額，按餘額比例計分。` :
                `比較公布上限，按金額佔 ${money(criterion.benchmark)} 嘅比例計分，達到或高於基準都係滿分。`}
            </li>
          ))}
        </ul>
        <p className="mt-2 leading-relaxed">
          按已核實分數由高至低排，同分並列。待核項目暫不計分，唔等於不保或零分；補齊資料可能改變次序。無可計分資料同只供參考嘅記錄仍會顯示，但唔會排名。
        </p>
        <p className="mt-2 leading-relaxed">
          分數用固定基準，篩選唔會改個別分數。每款只用卡上列明嘅級別及加購，唔跨級別取最高值。要分開核對每年總額、每日／每件限額、條件同自負額。唔計保費或優惠，亦唔代表實際賠款或現售狀態。
        </p>
      </details>
    </section>
  );
}

export function HomeRankingCard({ result, showBadge = false }: { result?: HomeRankedProduct; showBadge?: boolean }) {
  if (!result) return null;
  const highlights = result.rows
    .filter(row => row.points !== null && (!row.yesNo || row.evidence?.value === 1))
    .sort((a, b) => (b.points ?? 0) - (a.points ?? 0))
    .slice(0, 2);
  return (
    <div className={`rounded-xl border border-line bg-paper-2 px-3 pt-2.5 text-sm${result.plan ? "" : " pb-2.5"}`} data-prevent-card-click>
      <p className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
        <strong className="text-ink">
          {showBadge && result.badge && `${result.badge} · `}
          {result.referenceOnly ? "只供參考" : result.score === null ? "未計分" :
            result.rank === null ? "未有對照" : `第 ${result.rank} 位${result.tied ? "（並列）" : ""}`}
        </strong>
        {result.score !== null && (
          <span className="font-semibold tabular-nums text-jade">
            {result.pendingPoints ? `${result.score} 分已核實 · ${result.pendingPoints} 分待核` : `${result.score} / 100 分`}
          </span>
        )}
      </p>
      {result.score !== null && result.pendingPoints > 0 && <p className="mt-1 text-xs leading-relaxed text-ink-soft">
        按現有證據得 {result.score} 分；待核項目若全取滿分，最多 {Math.min(100, Math.round((result.score + result.pendingPoints) * 10) / 10)} 分。
      </p>}
      <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">{result.plan || "未核到可用作此情境比較嘅條款；唔代表不保。"}</p>
      {highlights.length > 0 && (
        <ul aria-label="評分要點" className="mt-2 space-y-0.5 text-xs leading-relaxed text-ink-soft">
          {highlights.map(({ label, evidence, yesNo }) => (
            <li key={label}>
              {label}{!yesNo && evidence?.value !== undefined && `：${money(evidence.value)}`}
              {evidence?.optional && "（須加購）"}
            </li>
          ))}
        </ul>
      )}
      {result.plan && (
        <details>
          <summary className="min-h-11 cursor-pointer py-2.5 text-sm font-bold text-jade">睇條款、分數同來源</summary>
          <dl className="space-y-2 border-t border-line pb-3 pt-2">
            {result.rows.map(({ label, points, weight, evidence }) => (
              <div key={label}>
                <dt className="flex flex-wrap items-baseline justify-between gap-x-1.5 font-semibold text-ink">
                  {label}
                  {!result.referenceOnly && weight !== undefined && (
                    <span className="font-normal tabular-nums text-ink-soft">
                      {points === null ? `${weight} 分待核` : `${points}/${weight} 分`}
                    </span>
                  )}
                </dt>
                <dd className="leading-relaxed text-ink-soft [overflow-wrap:anywhere]">
                  {evidence?.optional && <strong className="mr-1 text-ink">須加購</strong>}
                  {evidence?.text || (result.referenceOnly ? "無現行可比資料。" : "未核到可比條款，唔代表不保。")}
                  {evidence && (
                    <a className="inline-flex min-h-8 items-center gap-1 font-bold text-jade underline underline-offset-2"
                      href={evidence.evidenceHref ?? publicSourceLink(evidence.source, evidence.page)?.url ?? `/documents?product=${encodeURIComponent(result.product.id)}`}
                      target={evidence.evidenceHref ? undefined : "_blank"} rel="noopener noreferrer">
                      {evidence.page ? `條款紀錄第 ${evidence.page} 頁` : "來源紀錄"}
                      {!evidence.evidenceHref && <ExternalLink size={12} aria-hidden="true" />}
                    </a>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </details>
      )}
    </div>
  );
}
import { publicSourceLink } from "@/lib/public-source-link";
