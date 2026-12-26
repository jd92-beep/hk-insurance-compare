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
  /** In unisex plans both government summary columns may show only non-smokers. */
  smoker_annual?: (number | null)[];
  /** Explicit when the plan schedule lists monthly payments only. */
  period?: "monthly";
  /** Optional newer plan-specific insurer schedule; the global summary date remains unchanged. */
  source_url?: string;
  effective_date?: string;
  /** In standard tables the arrays are always indexed by attained age, even when the printed age is one higher. */
  basis?: "attained" | "nearest_birthday" | "next_birthday";
  /** May differ from the age used to select a price in the tariff. */
  application_age_basis?: "attained";
  new_application_ages: [number, number] | null;
  renewal_only_ages: [number, number] | null;
  /** Reviewed unisex schedules with different rates for older applicants and existing policyholders. */
  entry_bands?: EntryBand[];
  form_bands?: FormBand[];
  male: AgeCell[];
  female: AgeCell[];
}

export interface FlexiPremiums {
  /** Only set when both the direction and the role of the two columns were checked. */
  smoking_columns?: boolean;
  /** Only the additional cover is available to a new applicant. */
  rider_only?: boolean;
  /** Attained-age rows, basic then rider. Pairs are unisex, groups of four M/F per policy form. */
  policy_rates?: FormRates[];
  /** Only supplied when the individual schedule and eligibility have been reviewed. */
  scope?: string;
  new_application_ages?: [number, number];
  min_entry_days?: number;
  /** Separate schedule for policies first issued in an older entry band. */
  later_entry?: { start: number; annual: (number | [number, number])[] };
  entry_bands?: EntryBand[];
  form_bands?: FormBand[];
  conflict?: { ages: number[]; source: string; pages: [number, number]; annual: [number, number] };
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
  period?: "monthly";
  disputedSex?: "male" | "female";
  smokingRates?: { nonSmoker: number; smoker: number | null };
  male: AgeCell;
  female: AgeCell;
  /** age is outside the provider's new-application range (renewal only) */
  renewalOnly: boolean;
  birthDateDependent: boolean;
  eligibilityUncertain: boolean;
  channelConflict?: boolean;
  entryPrices?: EntryPrice[];
  formPrices?: FormPrice[];
}

/** Male and female annual rates, optionally followed by a separate rider pair. */
type FormRates = [number, number] | [number, number, number, number];
type FormBand = { start: number; last_entry: number; rates: FormRates[]; renewal_only?: boolean };
export type FormPrice = { start: number; end: number; amounts: FormRates; renewal: boolean };
function formPricesAt(bands: FormBand[] | undefined, age: number): FormPrice[] | undefined {
  return bands?.flatMap(band => {
    const amounts = band.rates[age - band.start];
    if (!amounts || (amounts.length !== 2 && amounts.length !== 4) || !amounts.every(n => Number.isFinite(n) && n > 0)) return [];
    return [{ start: band.start, end: band.last_entry, amounts, renewal: !!band.renewal_only || age > band.last_entry }];
  });
}

type EntryBand = { start: number; last_entry: number; annual: number[] };
type EntryPrice = { start: number; end: number; amount: number; renewal: boolean };

function entryPricesAt(bands: EntryBand[] | undefined, age: number) {
  return bands?.flatMap(b => {
    const amount = b.annual[age - b.start];
    return amount != null && amount > 0
      ? [{ start: b.start, end: b.last_entry, amount, renewal: age > b.last_entry }] : [];
  });
}

// Government StandardPremium-c vs the two matching language versions on
// p.8 of the insurer's guide. These are discrepancies, not corrected quotes.
const bolttechDifferences: Readonly<Record<number, readonly ["male" | "female", "annual" | "monthly", number, number]>> = {
  6: ["female", "monthly", 138, 158],
  19: ["male", "annual", 1501, 1601],
  33: ["male", "annual", 2150, 2160],
  52: ["male", "annual", 4544, 4644],
  62: ["female", "annual", 7765, 7766],
  68: ["male", "annual", 10385, 10335],
  70: ["female", "annual", 10839, 10829],
  78: ["male", "annual", 14815, 14816],
};

export function standardDifference(cert: string, age: number) {
  const diff = cert === "S00012-01-000-03" ? bolttechDifferences[age] : undefined;
  if (!diff) return;
  const [sex, frequency, government, company] = diff;
  return { sex, frequency, government, company, source: "https://bolttechinsurance.hk/brochure/VHIS.pdf#page=8" };
}

/** Well Link's product page gives 18–60, while its brochure/platform gives
 * 15 days–80. The online applicant and insured person need not be the same. */
function channelConflict(cert: string, age: number): boolean {
  return (cert === "S00040" || cert.startsWith("F00042-")) && (age < 18 || (age > 60 && age <= 80));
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
  const difference = certBase === "S00012" ? standardDifference("S00012-01-000-03", age) : undefined;
  return {
    male,
    female,
    ...(p.smoker_annual && typeof male === "number" && male === female && {
      smokingRates: { nonSmoker: male, smoker: p.smoker_annual[age] ?? null },
    }),
    ...(p.period === "monthly" && { period: p.period }),
    ...(difference?.frequency === "annual" && { disputedSex: difference.sex }),
    renewalOnly: nr ? age > nr[1] : false,
    birthDateDependent: nearest,
    ...(channelConflict(certBase, age) && { channelConflict: true }),
    eligibilityUncertain: nearest && p.application_age_basis !== "attained" && nr != null && age === nr[1],
    ...(p.entry_bands && { entryPrices: entryPricesAt(p.entry_bands, age) }),
    ...(p.form_bands && { formPrices: formPricesAt(p.form_bands, age) }),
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
  laterEntryMinimum?: number;
  entryPrices?: EntryPrice[];
  formPrices?: FormPrice[];
  disputed?: boolean;
  channelConflict?: boolean;
  riderOnly?: boolean;
  /** Unlike a FormPrice with an issue-age band, a two-element row here means basic/rider. */
  policyRates?: FormRates;
  invalidForms?: boolean;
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
  const later = p.later_entry?.annual[age - p.later_entry.start];
  const entryPrices = entryPricesAt(p.entry_bands, age);
  const application = entryPrices?.find(b => !b.renewal);
  const formPrices = formPricesAt(p.form_bands, age);
  const applicable = formPrices?.find(b => !b.renewal);
  const forms = p.policy_rates?.[i];
  const splitVerified = forms && (forms.length === 2 || forms.length === 4) &&
    forms.every(v => Number.isFinite(v) && v > 0) && Math.min(...forms) === min && Math.max(...forms) === max;
  return {
    ...(channelConflict(certNo, age) && { channelConflict: true }),
    ...(p.rider_only && { riderOnly: true }),
    ...(p.policy_rates && (splitVerified ? { policyRates: forms } : { invalidForms: true })),
    min, max, currency: p.currency, ...(p.annual ? {} : { period: "monthly" as const }),
    ...(later != null ? { laterEntryMinimum: typeof later === "number" ? later : later[0] } : {}),
    ...(entryPrices?.length ? { entryPrices, ...(application ? { laterEntryMinimum: application.amount } : {}) } : {}),
    ...(formPrices?.length && { formPrices }),
    ...(applicable && { laterEntryMinimum: Math.min(...applicable.amounts) }),
    ...(p.conflict?.ages.includes(age) ? { disputed: true } : {}),
  };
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
