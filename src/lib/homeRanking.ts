import type { Product } from "../types/insurance";
import { HOME_EVIDENCE, HOME_REFERENCE_EVIDENCE } from "./homeRankingEvidence.ts";
import { eligibleForRanking } from "./product-availability.ts";
import { evidenceEntries, evidenceHref } from "./pdf-evidence.ts";
import anchors from "./generated/home-ranking-links.json" with { type: "json" };

type Criterion = {
  id: string;
  label: string;
  weight: number;
  benchmark: number;
  lowerIsBetter?: boolean;
};

const contents = { id: "contents", label: "家居財物總上限", weight: 40, benchmark: 3_000_000 };
const liability = { id: "liability", label: "一般第三者法律責任上限", weight: 30, benchmark: 20_000_000 };
const lodging = { id: "lodging", label: "臨時住宿每日上限", weight: 10, benchmark: 6_000 };

export const HOME_SCENARIOS = [
  {
    id: "tenant", label: "租客",
    description: "比較自己嘅家居財物、對第三者嘅法律責任、臨時住宿，同有冇寫明保障業主裝置或租客對業主嘅責任。",
    criteria: [contents, liability, lodging, { id: "tenant", label: "列明租客專屬保障", weight: 20, benchmark: 1 }],
  },
  {
    id: "owner", label: "自住業主",
    description: "比較自住家居財物、第三者法律責任同臨時住宿。樓宇結構唔等於家居財物；火險及額外加購唔計入呢個排名。",
    criteria: [{ ...contents, weight: 50 }, { ...liability, weight: 35 }, { ...lodging, weight: 15 }],
  },
  {
    id: "landlord", label: "出租業主",
    description: "將受保事故令單位唔住得、租客欠租、租客蓄意破壞分開。租客破壞只比較受保家居財物，唔合併樓宇附加保額或追租法律費。",
    criteria: [
      { id: "rent-loss", label: "受保財物事故租金損失上限", weight: 40, benchmark: 240_000 },
      { id: "default", label: "列明租客欠租保障", weight: 15, benchmark: 1 },
      { id: "damage", label: "租客蓄意破壞家居財物上限", weight: 30, benchmark: 500_000 },
      { ...liability, label: "出租業主第三者責任上限", weight: 15 },
    ],
  },
  {
    id: "pet", label: "養寵物",
    description: "分開比較寵物主人責任、臨時寄宿、意外身故／失竊、獸醫費同寵物整壞屋內物品。自選項目有標明；呢度比較家居保險，唔係獨立寵物保。",
    criteria: [
      { id: "pet-liability", label: "寵物主人第三者責任", weight: 35, benchmark: 1 },
      { id: "pet-boarding", label: "臨時寄宿／住宿", weight: 25, benchmark: 1 },
      { id: "pet-medical", label: "獸醫費", weight: 15, benchmark: 1 },
      { id: "pet-death-theft", label: "寵物意外身故或失竊", weight: 15, benchmark: 1 },
      { id: "pet-damage", label: "寵物直接損毀指定家居財物", weight: 10, benchmark: 1 },
    ],
  },
  {
    id: "helper", label: "聘請家傭",
    description: "家傭工傷嘅僱員補償、因病或受傷住院同家傭個人財物分開比較。家傭造成嘅第三者損害唔當僱員補償；自選項目有標明。",
    criteria: [
      { id: "helper-comp", label: "家傭僱員補償", weight: 65, benchmark: 1 },
      { id: "helper-property", label: "家傭個人財物上限", weight: 20, benchmark: 15_000 },
      { id: "helper-medical", label: "家傭住院醫療", weight: 15, benchmark: 1 },
    ],
  },
  {
    id: "leaks", label: "漏水／爆水管",
    description: "用自住嘅樓齡10年高樓單位做例子：一次突發水損造成普通家居財物（例如傢俬或電器）損失 HK$10,000。假設屬受保事故，只比自負額；唔包括慢性滲水、探測、修喉費或樓下索償。",
    criteria: [{ id: "excess", label: "例子家居財物自負額", weight: 100, benchmark: 10_000, lowerIsBetter: true }],
  },
] as const satisfies readonly { id: string; label: string; description: string; criteria: readonly Criterion[] }[];

export type HomeScenarioId = typeof HOME_SCENARIOS[number]["id"];

export function parseHomeScenario(value: string | null): HomeScenarioId | null {
  if (value === "pets-helpers") return "pet";
  return HOME_SCENARIOS.find(scenario => scenario.id === value)?.id ?? null;
}

export interface HomeEvidenceRow {
  id: string;
  evidenceHref?: string;
  /** Independent qualifying clauses needed in addition to a reviewed amount. */
  requires?: readonly string[];
  /** Numeric amounts are HKD; a 1 benchmark uses a verified yes (1) / no (0). */
  value?: number;
  text: string;
  source: string;
  page?: number;
  optional?: boolean;
}

export interface HomeEvidenceProfile {
  plan: string;
  rows: readonly HomeEvidenceRow[];
  /** Profile, edition, role or calculation remains unresolved: display, but don't score. */
  referenceOnly?: boolean;
}

export interface HomeRankedProduct {
  product: Product;
  plan?: string;
  referenceOnly: boolean;
  rank: number | null;
  badge: string | null;
  score: number | null;
  pendingPoints: number;
  tied: boolean;
  rows: Array<{ label: string; weight?: number; points: number | null; evidence?: HomeEvidenceRow; yesNo?: boolean }>;
}

export function rankHomeProducts(products: readonly Product[], scenario: HomeScenarioId): HomeRankedProduct[] {
  const criteria: readonly Criterion[] = HOME_SCENARIOS.find(option => option.id === scenario)!.criteria;
  const scored = products.map((product): HomeRankedProduct => {
    const profile = HOME_EVIDENCE[product.id]?.[scenario] ?? HOME_REFERENCE_EVIDENCE[product.id];
    const keys = (anchors as Record<string, Record<string, Record<string, string>>>)[product.id]?.[scenario];
    const entries = keys ? evidenceEntries(product) : [];
    const sources = profile?.rows.map(row => {
      const key = keys?.[row.id];
      // A missing mapping can still explain a condition, but never supply points.
      if (!key) return row.value === undefined ? row : { ...row, value: undefined };
      // Web facts are bound to a specific catalogue entry and its complete quote.
      // Unlike reviewed PDFs this fingerprint does not monitor the live website.
      const entry = key.startsWith("web:")
        ? entries.find(e => e.fingerprint === key.slice(4) && e.kind === "coverage" &&
            e.quote.trim() && e.page === null && e.url.split("#")[0] === row.source)
        : entries.find(e => e.reviewKey === key && e.review && e.page === row.page &&
            e.url.split("#")[0] === row.source);
      // A changed PDF or claim invalidates both the highlighted link and its points.
      return entry ? { ...row, evidenceHref: evidenceHref(product.id, entry) } : undefined;
    }).filter((r): r is HomeEvidenceRow => !!r);
    const referenceOnly = !eligibleForRanking(product) || Boolean(profile?.referenceOnly);
    const rows: HomeRankedProduct["rows"] = criteria.map(criterion => {
      const candidate = sources?.find(row => row.id === criterion.id);
      const supported = candidate?.requires?.every(id => sources?.some(row =>
        row.id === id && row.id !== criterion.id && row.evidenceHref));
      const evidence = supported === false && candidate ? { ...candidate, value: undefined } : candidate;
      const value = evidence?.value;
      const fraction = value === undefined ? null : Math.min(value / criterion.benchmark, 1);
      const points = referenceOnly || fraction === null ? null :
        Math.round(criterion.weight * (criterion.lowerIsBetter ? 1 - fraction : fraction) * 10) / 10;
      return { label: criterion.label, weight: criterion.weight, points, evidence, yesNo: criterion.benchmark === 1 };
    });
    for (const evidence of sources ?? []) {
      if (!criteria.some(criterion => criterion.id === evidence.id)) {
        rows.push({ label: evidence.id, points: null, evidence });
      }
    }
    const score = rows.some(row => row.points !== null)
      ? Math.round(rows.reduce((sum, row) => sum + (row.points ?? 0), 0) * 10) / 10
      : null;
    const pendingPoints = rows.reduce((sum, row) => sum + (row.points === null ? row.weight ?? 0 : 0), 0);
    return { product, plan: profile?.plan, referenceOnly, rank: null, badge: null, score, pendingPoints, tied: false, rows };
  });

  // Only confirmed points determine position; never divide by only the known weights.
  scored.sort((a, b) => (b.score ?? -1) - (a.score ?? -1) ||
    Number(a.referenceOnly) - Number(b.referenceOnly) ||
    Number(Boolean(b.plan)) - Number(Boolean(a.plan)) ||
    a.pendingPoints - b.pendingPoints ||
    a.product.insurer.localeCompare(b.product.insurer, "en-HK") ||
    a.product.id.localeCompare(b.product.id));
  const comparable = scored.filter(row => row.score !== null);
  if (comparable.length < 2) return scored;
  const partial = comparable.some(row => row.pendingPoints > 0);
  let firstWithScore = 0;
  comparable.forEach((row, index) => {
    if (row.score !== comparable[firstWithScore].score) firstWithScore = index;
    row.rank = firstWithScore + 1;
    row.tied = firstWithScore < index || comparable[index + 1]?.score === row.score;
    if (!row.tied) {
      if (row.rank === 1) row.badge = partial ? "已核項目暫列首位" : "已核實項目首位";
      if (row.rank === 2 && comparable[0].badge) row.badge = partial ? "已核項目暫列次位" : "已核實項目次位";
    }
  });
  return scored;
}

/** Explain the net difference separately from the largest single contributing item. */
export function homeRankReason(results: readonly HomeRankedProduct[]): string | null {
  const [best, next] = results;
  if (!best?.badge || best.score === null || next?.score == null) return null;
  const margin = Math.round((best.score - next.score) * 10) / 10;
  if (best.pendingPoints || next.pendingPoints) {
    return `按已核實項目，${best.product.insurer_zh}領先 ${margin} 分；待核項目有機會改變次序。`;
  }
  const advantage = best.rows.flatMap((row, i) => {
    const other = next.rows[i];
    if (row.weight === undefined || row.points == null || other?.points == null) return [];
    return [{ label: row.label, delta: Math.round((row.points - other.points) * 10) / 10 }];
  }).sort((a, b) => b.delta - a.delta)[0];
  if (!advantage || advantage.delta <= 0) return null;
  const rival = next.tied ? "並列第二位" : next.product.insurer_zh;
  return `${best.product.insurer_zh}比${rival}高 ${margin} 分，最大分差來自「${advantage.label}」（多 ${advantage.delta} 分）。`;
}
