/**
 * VHIS premiums by age, from public/data/vhis-premiums.json:
 *  - standard: government "Standard Plan Premium Summary" (male / female, attained age 0–99)
 *    built by scripts/build_vhis_premiums.py;
 *  - flexi: annual premiums extracted from each certified level's official premium schedule PDF
 *    by scripts/build_vhis_flexi_premiums.py (levels that could not be read reliably are absent).
 */

/** A range can reflect entry age or an insurer's nearest-birthday age basis. */
export type AgeCell = number | [number, number] | null;

export interface StandardPremiums {
  provider: string;
  /** Optional newer plan-specific insurer schedule; the global summary date remains unchanged. */
  source_url?: string;
  effective_date?: string;
  basis?: "attained" | "nearest_birthday";
  new_application_ages: [number, number] | null;
  renewal_only_ages: [number, number] | null;
  male: AgeCell[];
  female: AgeCell[];
}

export interface FlexiPremiums {
  basis: "attained" | "next_birthday" | "nearest_birthday";
  currency: "HKD" | "USD";
  source: string;
  effective_date?: string;
  /** schedule age of annual[0] */
  start: number;
  /** One payment basis per schedule; do not turn monthly premiums into annual-payment quotes. */
  annual?: (number | [number, number])[];
  monthly?: (number | [number, number])[];
}

export interface VhisPremiumData {
  source: { document: string; as_of: string | null; fetched_at: string; note: string; flexi_note?: string };
  standard: Record<string, StandardPremiums>;
  flexi: Record<string, FlexiPremiums>;
}

export const MIN_AGE = 0;
export const MAX_AGE = 99;
export const DEFAULT_AGE = 30;

export function clampAge(n: number): number {
  if (!Number.isFinite(n)) return DEFAULT_AGE;
  return Math.min(MAX_AGE, Math.max(MIN_AGE, Math.round(n)));
}

export interface StandardAt {
  male: AgeCell;
  female: AgeCell;
  /** age is outside the provider's new-application range (renewal only) */
  renewalOnly: boolean;
  birthDateDependent: boolean;
  eligibilityUncertain: boolean;
}

/** Both possible nearest-birthday rows are needed when only attained age is known. */
function unionCells(first: AgeCell | undefined, second: AgeCell | undefined): AgeCell {
  if (first == null || second == null) return null;
  const a = typeof first === "number" ? [first, first] : first;
  const b = typeof second === "number" ? [second, second] : second;
  const low = Math.min(a[0], b[0]);
  const high = Math.max(a[1], b[1]);
  return low === high ? low : [low, high];
}

export function standardAt(data: VhisPremiumData | null, certBase: string, age: number): StandardAt | null {
  const p = data?.standard[certBase];
  if (!p) return null;
  const nearest = p.basis === "nearest_birthday";
  const male = nearest ? unionCells(p.male[age], p.male[age + 1]) : p.male[age] ?? null;
  const female = nearest ? unionCells(p.female[age], p.female[age + 1]) : p.female[age] ?? null;
  if (male == null && female == null) return null;
  const nr = p.new_application_ages;
  return {
    male,
    female,
    renewalOnly: nr ? age > nr[1] : false,
    birthDateDependent: nearest,
    eligibilityUncertain: nearest && nr != null && age === nr[1],
  };
}

/** Nearest-birthday schedules also need the following row; flexiAt handles both. */
export function scheduleAge(basis: FlexiPremiums["basis"], age: number): number {
  return basis === "next_birthday" ? age + 1 : age;
}

export interface FlexiAt {
  min: number;
  max: number;
  currency: "HKD" | "USD";
  period?: "monthly";
}

export function flexiAt(data: VhisPremiumData | null, certNo: string, age: number): FlexiAt | null {
  const p = data?.flexi[certNo];
  if (!p) return null;
  const i = scheduleAge(p.basis, age) - p.start;
  const values = p.annual ?? p.monthly;
  if (!values) return null;
  const row = p.basis === "nearest_birthday" ? unionCells(values[i], values[i + 1]) : values[i];
  if (row == null) return null;
  const [min, max] = typeof row === "number" ? [row, row] : row;
  return { min, max, currency: p.currency, ...(p.annual ? {} : { period: "monthly" as const }) };
}

/** Never combine monthly and annual premiums in the same product range. */
export function flexiProductAt(data: VhisPremiumData | null, certNos: string[], age: number): FlexiAt[] {
  const by: Record<string, FlexiAt> = {};
  for (const c of certNos) {
    const r = flexiAt(data, c, age);
    if (!r) continue;
    const key = `${r.currency}:${r.period ?? "annual"}`;
    const cur = by[key];
    by[key] = cur ? { ...cur, min: Math.min(cur.min, r.min), max: Math.max(cur.max, r.max) } : r;
  }
  return Object.values(by).sort((a, b) => (a.currency === b.currency ? 0 : a.currency === "HKD" ? -1 : 1));
}

export function money(n: number, currency: "HKD" | "USD" = "HKD"): string {
  const s = n.toLocaleString("en-US", n % 1 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 0 });
  return `${currency === "USD" ? "US$" : "HK$"}${s}`;
}

export function cellText(cell: AgeCell): string | null {
  if (cell == null) return null;
  if (typeof cell === "number") return money(cell);
  return cell[0] === cell[1] ? money(cell[0]) : `${money(cell[0])}–${money(cell[1]).replace("HK$", "")}`;
}
