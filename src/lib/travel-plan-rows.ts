import type { Product } from "../types/insurance";
import { evidenceEntries, evidenceHref, sourceHref } from "./pdf-evidence.ts";
import { isReferenceOnlyProduct } from "./product-availability.ts";

export type PlanPrice = { name: string; price?: string };
export type TravelPlanRows = {
  basis: string;
  rows: PlanPrice[];
  note?: string;
  source?: string;
  local?: boolean;
};

/** Only read a complete, explicitly named sample from a single cited schedule.
 * Never distribute one "from" price, a family premium, or another channel's fee. */
export function travelPlanRows(product: Product): TravelPlanRows | null {
  if (product.category !== "travel" || isReferenceOnlyProduct(product)) return null;
  const entries = evidenceEntries(product);
  let result: (TravelPlanRows & { localPage?: string }) | undefined;
  if (product.premium_available) {
    for (const entry of entries) {
      if (entry.kind !== "citation" || product.citations?.[entry.index].claim_field !== "premium_range" ||
        !entry.quote || (entry.url.startsWith("/") && !entry.review)) continue;
      const sample = entry.item.match(/^(單次\d+日[^：；]+參考保費)：([^；]+)；(.+)$/);
      if (!sample) continue;
      const rows: PlanPrice[] = [];
      const amounts = new Set(entry.quote.replaceAll(",", "").match(/\d+(?:\.\d+)?/g)?.map(Number));
      for (const segment of sample[2].split("、")) {
        const pair = segment.match(/^([^：；]+?) (HK\$([0-9,]+)(?: 起)?)$/);
        if (!pair || !amounts.has(Number(pair[3].replaceAll(",", "")))) {
          rows.length = 0;
          break;
        }
        rows.push({ name: pair[1], price: pair[2] });
      }
      if (!rows.length) continue;
      // Some schedules put the regions in separate price columns (e.g. Prudential).
      // Combine only same-page rows from the identical schedule, period and basis.
      if (result) {
        if (result.basis === sample[1].replace("參考保費", "") && result.note === sample[3]
            && result.local && entry.review && result.localPage === entry.url) {
          result.rows.push(...rows);
        }
        continue;
      }
      result = {
        localPage: entry.review ? entry.url : undefined,
        basis: sample[1].replace("參考保費", ""), rows, note: sample[3],
        local: !!entry.review,
        source: entry.review ? evidenceHref(product.id, entry) : sourceHref(entry.url, entry.page) ?? undefined,
      };
    }
  }

  // Trip types, channels, family enrolment and add-ons are not core levels.
  const tiers = product.plan_tiers ?? [];
  const names = tiers.flatMap(tier => {
    if (/^(單次旅程|直銷)：/.test(tier)) return tier.split("：")[1].split("／");
    if (/^(?:香港寬頻渠道：|全年旅程：|自選|郵輪附加|單次.*[/／].*全年|家庭計劃)/.test(tier)) return [];
    return [tier.split(/[（(]/)[0].trim()];
  }).filter(Boolean);
  if (result) {
    if (product.id === "travel-zurich") {
      for (const name of names.filter(n => !n.startsWith("簡易"))) result.rows.push({ name: name.split(" ")[0] });
    }
    return result;
  }
  if (!names.length) return null;
  return {
    basis: product.id === "travel-chubb" ? "單次旅程級別" : "計劃級別",
    rows: names.map(name => ({ name })),
    note: tiers.some(t => /自選|附加|家庭計劃/.test(t)) ? "家庭組合及附加保障另計。" : undefined,
  };
}

/** Some products have a separate annual table or other pricing in the footer.
 * Suppress only exact repeats of the named sample displayed above. */
export function repeatsTravelSample(product: Product): boolean {
  if (!product.premium_range || !product.premium_range.startsWith("單次")) return false;
  const schedule = travelPlanRows(product);
  return !!schedule?.source && product.premium_range === schedule.basis + "參考保費：" +
    schedule.rows.map(row => row.name + " " + row.price).join("、") + "；" + schedule.note;
}
