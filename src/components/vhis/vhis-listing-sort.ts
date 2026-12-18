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

export function lowerStandardPremium(premium: StandardAt | null, sex: "male" | "female"): PremiumRank | null {
  const cell: AgeCell = premium?.[sex] ?? null;
  if (cell == null) return null;
  return { currency: "HKD", value: typeof cell === "number" ? cell : cell[0] };
}

export function lowerFlexiPremium(premium: FlexiAt | null): PremiumRank | null {
  return !premium || premium.period === "monthly" ? null : { currency: premium.currency, value: premium.min };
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
