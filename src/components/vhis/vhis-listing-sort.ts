import type { AgeCell, FlexiAt, StandardAt } from "../../lib/vhis-premium.ts";

export type SortKey = "cert" | "insurer" | "premium";
export type VhisSort = { key: SortKey; direction: "ascending" | "descending" } | null;
export type PremiumRank = { currency: "HKD" | "USD"; value: number };

export function nextSort(current: VhisSort, key: SortKey): VhisSort {
  if (current?.key !== key) return { key, direction: "ascending" };
  return current.direction === "ascending" ? { key, direction: "descending" } : null;
}

const certificateOrder = new Intl.Collator("en", { numeric: true });
const englishOrder = new Intl.Collator("en", { sensitivity: "base" });

export function compareCertificates(left: string, right: string) {
  return certificateOrder.compare(left, right);
}

/** An exact full certificate link identifies one level, not the whole plan. */
export function filterExactCertificate<T extends { cert_no: string }>(levels: T[], query: string): T[] {
  const value = query.trim().toUpperCase();
  return /^F\d{5}-\d{2}-\d{3}-\d{2}$/.test(value)
    ? levels.filter(level => level.cert_no.toUpperCase() === value)
    : levels;
}

export function lowerStandardPremium(premium: StandardAt | null, sex: "male" | "female"): PremiumRank | null {
  if (premium?.renewalOnly || premium?.eligibilityUncertain || premium?.channelConflict || premium?.disputedSex === sex || premium?.period === "monthly") return null;
  const cell: AgeCell = premium?.[sex] ?? null;
  if (cell == null) return null;
  return { currency: "HKD", value: typeof cell === "number" ? cell : cell[0] };
}

export function lowerFlexiPremium(premium: FlexiAt | null): PremiumRank | null {
  if (!premium || premium.period === "monthly" || premium.disputed || premium.channelConflict ||
      premium.riderOnly || premium.invalidForms) return null;
  // Rank new business on the price of a basic policy, not the additional
  // amount for a rider or the price for someone who enrolled younger.
  const cohort = premium.formPrices?.find(row => !row.renewal);
  if (premium.formPrices?.length && !cohort) return null;
  const values = premium.policyRates;
  const basic = values ? values.slice(0, values.length / 2) : cohort?.amounts.slice(0, 2);
  const value = basic?.length ? Math.min(...basic) : premium.laterEntryMinimum ?? premium.min;
  return { currency: premium.currency, value };
}

function comparePremiums(left: PremiumRank | null, right: PremiumRank | null, direction: number) {
  if (!left || !right) return Number(!left) - Number(!right);
  if (left.currency !== right.currency) return left.currency === "HKD" ? -1 : 1;
  return direction * (left.value - right.value);
}

export function lowestFlexiPremium(rates: (PremiumRank | null)[]): PremiumRank | null {
  return rates.reduce<PremiumRank | null>((lowest, rate) => comparePremiums(rate, lowest, 1) < 0 ? rate : lowest, null);
}

export function sortVhisRows<T extends { cert: string; company: string; premium: PremiumRank | null }>(
  rows: T[],
  sort: VhisSort,
): T[] {
  if (!sort) return rows;
  const direction = sort.direction === "ascending" ? 1 : -1;
  return [...rows].sort((left, right) => {
    if (sort.key === "cert") return direction * compareCertificates(left.cert, right.cert);
    if (sort.key === "insurer") return direction * englishOrder.compare(left.company, right.company);
    return comparePremiums(left.premium, right.premium, direction);
  });
}
