import type { Product } from "../types/insurance";
import { evidenceEntries, evidenceHref, sourceHref } from "./pdf-evidence.ts";
import { isReferenceOnlyProduct } from "./product-availability.ts";
import { premiumExamples, premiumSample, sampleAmount } from "./premium-sample.ts";
import { premiumSourceLinks } from "./premium-source-links.ts";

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
  if (result) return result;
  if (!names.length) return null;
  return {
    basis: "計劃級別",
    rows: names.map(name => ({ name })),
    note: tiers.some(t => /自選|附加|家庭計劃/.test(t)) ? "家庭組合及附加保障另計。" : undefined,
  };
}

/** Some products have a separate annual table or other pricing in the footer.
 * Suppress only exact repeats of the named sample displayed above. */
export function repeatsTravelSample(product: Product): boolean {
  if (travelPreview(product)?.method === "published-table") return true;
  if (!product.premium_range || !product.premium_range.startsWith("單次")) return false;
  const schedule = travelPlanRows(product);
  return !!schedule?.source && product.premium_range === schedule.basis + "參考保費：" +
    schedule.rows.map(row => row.name + " " + row.price).join("、") + "；" + schedule.note;
}

/** Product detail scopes out the tier prefix. Do not print a second copy
 * underneath a matching tariff or discard unrelated pricing conditions. */
export function repeatsTravelTariff(product: Product, tier?: string): boolean {
  if (product.category !== "travel") return false;
  if (!tier) return travelPreview(product)?.method === "published-table";
  const sample = premiumSample(product, tier);
  if (sample?.method !== "published-table") return false;
  const source = premiumSourceLinks(product, sample);
  const rows = [];
  for (const row of sample.rows) {
    const [name, period, extra] = row.plan.split(" · ");
    if (name !== tier.split(/[（(]/)[0].trim() || !period || extra !== undefined || !source(row, "noAge")) return false;
    if (!row.tariffOnly) rows.push(period + " " + sampleAmount(sample, row.noAge));
  }
  return rows.join("；") === product.premium_range;
}

/** Keep a printed band intact; never interpolate from an extension rate. */
export function travelTariffPeriod(plan: string) {
  return plan.split(" · ")[1]?.match(/^(單次\d+(?:–\d+)?日|額外每(?:日|5日|週)|全年)/)?.[1];
}

/** Basic rates may be daily while optional benefits use five-day bands.
 * Include those costs alongside the corresponding day, not as extra trips. */
export function matchesTravelPeriod(plan: string, selection: string) {
  if (!selection) return true;
  const period = travelTariffPeriod(plan);
  if (period === selection) return true;
  const days = selection.match(/^單次(\d+)日$/);
  const band = period?.match(/^單次(\d+)–(\d+)日$/);
  return !!days && !!band && +band[1] <= +days[1] && +days[1] <= +band[2];
}

export function travelTariffPeriods(plans: string[]) {
  const all = new Set(plans.map(travelTariffPeriod).filter((s): s is string => !!s));
  const order = (s: string) => Number(s.match(/^單次(\d+)/)?.[1]) || (s === "全年" ? 999 : 998);
  return [...all].filter(s => {
    const band = s.match(/^單次(\d+)–(\d+)日$/);
    if (!band) return true;
    for (let day = +band[1]; day <= +band[2]; day++) {
      if (!all.has("單次" + day + "日")) return true;
    }
    return false;
  }).sort((a, b) => order(a) - order(b));
}

/** Bank schedules name the trip type in the tier (HSBC) or the region in
 * the row (Hang Seng). Use only printed, unrebated individual cells. Keep
 * the same duration across each schedule rather than picking the lowest
 * of a mix of discounts, regions, quotes and durations. */
export function bankTravelRates(product: Product, now?: Date) {
  const hsbc = product.id === "travel-hsbc";
  if (!hsbc && product.id !== "travel-hang-seng") return null;
  const sample = premiumSample(product, undefined, now);
  if (!product.premium_available || !product.premium_range || sample?.method !== "published-table" ||
      sample.illustration || sample.currency !== "HKD") return null;
  const source = premiumSourceLinks(product, sample);
  const rates = new Map<string, { annual: boolean; amount: number; basis: string; display: string }>();
  const levels = product.plan_tiers ?? [];
  const schedule: string[] = [];
  for (const row of sample.rows) {
    const [name, period, kind, extra] = row.plan.split(" · ");
    const price = sampleAmount(sample, row.noAge);
    if (!row.noAge || name !== row.tier || !levels.includes(name) || row.tariffOnly ||
        !source(row, "noAge")?.summary.startsWith(row.plan + "：" + price + "，")) return null;
    if (!period || extra !== undefined) return null;
    if (row.tableOffer) {
      if (hsbc || kind !== "75折表列" || !sample.rows.some(base =>
        base.plan === name + " · " + period + " · 原價" && !base.tableOffer)) return null;
      continue;
    }
    const annual = hsbc && name.endsWith("多程") && period === "全年";
    if (hsbc) {
      if (kind !== undefined || !(annual || (name.endsWith("單次") && period === "7日"))) return null;
      schedule.push(name + "：" + period + price);
    } else {
      // Three days is the common duration: the basic tier stops at five.
      if (kind !== "原價") return null;
      if (period === "亞洲7日") {
        if (!schedule.length) return null;
        schedule[schedule.length - 1] += "，日本7日" + price;
        continue;
      }
      if (/^全球（(?:不含|含)美加）7日$/.test(period)) continue;
      const destination = period === "內地及澳門3日" ? "澳門" : period === "亞洲3日" ? "日本" : null;
      if (!destination) return null;
      schedule.push(name + "：" + destination + "3日個人表列原價" + price);
    }
    if (rates.has(name)) return null;
    rates.set(name, { annual, amount: row.noAge,
      basis: annual ? "全年" : hsbc ? "7 日旅程" : "3 日旅程",
      display: period + " · 每人原價 " + price + (hsbc ? "（另計徵費）" : "（已含徵費）") });
  }
  schedule.push(hsbc ? "適用條件：每人表列未折扣保費，另計徵費。" : "適用條件：含徵費，折扣另計。");
  return rates.size && rates.size === levels.length && schedule.join("；") === product.premium_range ? rates : null;
}

/** Use a priced tier grid only when every tier, channel and amount agrees.
 * A tariff may contain both single and annual rows. Require the complete
 * range and a current, checked PDF citation for each of those prices. */
export function travelPreview(product: Product, now?: Date) {
  if (product.category !== "travel") return null;
  const s = premiumSample(product, undefined, now);
  // Keep multiple live scenarios as separate tables with their own age,
  // trip, levy and discount basis. Never infer a tier from a price or order.
  if (s?.method === "official-calculator" && product.premium_trials?.length && !product.premium_available) {
    const samples = premiumExamples(product, undefined, now);
    const tiers = product.plan_tiers ?? [];
    const rows = samples.flatMap(sample => sample.rows);
    const current = product.premium_trials.filter(trial => !trial.observationOnly);
    if (samples.length === current.length + 1 && tiers.length &&
        rows.every(row => row.tier && tiers.includes(row.tier)) &&
        tiers.every(tier => rows.some(row => row.tier === tier))) return s;
    return null;
  }
  if (!s || s.rows.some(r => r.noAge === undefined || (s.method !== "published-table" && r.source))) return null;
  if (s.method === "published-table" && product.premium_available) {
    if (product.id === "travel-hsbc" || product.id === "travel-hang-seng") {
      return bankTravelRates(product, now) ? s : null;
    }
    const source = premiumSourceLinks(product, s);
    const levels = product.plan_tiers ?? [];
    if (!levels.length || levels.some(tier => !s.rows.some(row => row.tier === tier && !row.tariffOnly))) return null;
    const clauses = [];
    for (const row of s.rows) {
      const [name, period, extra] = row.plan.split(" · ");
      if (!row.tier || !levels.includes(row.tier) || name !== row.tier.split(/[（(]/)[0].trim() ||
        extra !== undefined || !(row.tariffOnly ? travelTariffPeriod(row.plan) : /^(?:單次\d+日|全年)/.test(period)) ||
        !source(row, "noAge")) return null;
      if (!row.tariffOnly) clauses.push(name + "：" + period + " " + sampleAmount(s, row.noAge));
    }
    return clauses.join("；") === product.premium_range ? s : null;
  }
  if (s.method !== "official-calculator") return null;
  const schedule = travelPlanRows(product);
  if (!schedule || schedule.local || (schedule.source && schedule.source !== s.source) ||
    schedule.rows.length !== s.rows.length || !schedule.rows.every(({ name, price }, i) =>
      name === s.rows[i].plan && (!price || price === sampleAmount(s, s.rows[i].noAge)))) return null;
  return s;
}

/** A second sales channel is not another level of the direct calculator.
 * Offer its own quote page only while the corresponding contract is present.
 * Do not send a visitor to the direct calculator for these two plans. */
export function additionalTravelQuote(product: Product) {
  if (product.id !== "travel-axa" || product.category !== "travel" || product.record_status !== "active") return null;
  const url = "https://www.hkbn.net/personal/travelinsurance/tc";
  if (!product.source_urls?.includes(url)) return null;
  const linked = evidenceEntries(product).some(entry =>
    entry.kind === "coverage" && entry.item === "香港寬頻渠道｜醫療及相關費用" &&
    entry.url.split("#")[0] === "/docs/brochures/axa-hkbn-smarttraveller-plus-w-h936-stv1124-v1.pdf" && entry.review);
  return linked ? { url, channel: "香港寬頻", plans: ["計劃1", "計劃2"] } : null;
}
