import type { Product, PremiumSample } from "../types/insurance.ts";
import type { SampleColumn } from "./premium-sample.ts";
import { evidenceEntries, evidenceHref, reviewedFragments } from "./pdf-evidence.ts";

/** The same PDF can cover one-year, two-year and flash promotions. Don't
 * substitute another extract merely because its document URL matches. */
export function trialOfferReferences(product: Product, sample: PremiumSample) {
  const offer = sample.trialOffer;
  if (!offer) return [];
  return evidenceEntries(product).filter(entry => {
    if (entry.kind !== "citation" || !entry.page || entry.review?.source !== offer.source) return false;
    const field = product.citations?.[entry.index]?.claim_field;
    return offer.evidence
      ? entry.reviewKey === offer.evidence && (field === "promo" || field === "premium_notes")
      : field === "promo";
  });
}

/** Only a version-bound tariff row can be an internal source. Calculator
 * observations stay on the calculator route, even when the prices agree. */
export function premiumSourceLinks(product: Product, sample: PremiumSample) {
  type Row = PremiumSample["rows"][number];
  const hasExtendedTariff = sample.rows.some(row => row.tariffOnly);
  const indexed = sample.method === "published-table" && sample.rows.some(row => row.evidence)
    ? evidenceEntries(product).filter(entry => entry.kind === "citation" && entry.review &&
      /^premium_(range|notes)$/.test(product.citations?.[entry.index]?.claim_field ?? ""))
    : [];
  return (row: Row, column: SampleColumn) => {
    const ref = row.evidence?.[column];
    if (!ref || row[column] == null) return;
    const entry = indexed.find(e => e.reviewKey === ref && e.review?.source === (row.source ?? sample.source));
    if (!entry?.page || !entry.review) return;
    // The first number is the trip duration, not an age. The two adult
    // Asia columns precede the worldwide and child columns in this edition.
    if (product.id === "travel-asia-insurance") {
      const parts = entry.quote.trim().split(/\s+/u);
      const tier = ["計劃A", "計劃B"].indexOf(row.plan);
      const cell = entry.review.premium_cells;
      if ((column !== "age30" && column !== "age60") || sample.currency !== "HKD" ||
          sample.scenario !== "一名香港居民由香港出發，單次日本旅遊 7 日（亞洲區域）。" ||
          entry.page !== 8 || tier < 0 || parts[0] !== "7" || parts.length !== 7 ||
          cell?.cellCount !== 1 || cell.firstCell !== tier + 1 ||
          !entry.item.startsWith(row.plan + "：亞洲單次7日（18至75歲成人）") ||
          Number(parts[cell.firstCell]) !== row[column]) return;
    }
    // Citi prints Worldwide first, then Worldwide ex-US. The catalogue
    // starts with ex-US; never use its row order to infer a price column.
    if (product.id === "high-end-aia-ceo") {
      const cell = entry.review.premium_cells;
      const age = entry.review.premium_age;
      const area = row.tier === "至尊醫療計劃5" ? "全球不含美國"
        : row.tier === "至尊醫療計劃（環球）5" ? "環球" : undefined;
      const deductible = cell && ["0", "16,000", "25,000", "50,000"][cell.firstCell];
      if (!area || !deductible || cell?.cellCount !== 1 || !age || column !== "age" + age ||
          sample.currency !== "HKD" || row.plan !== area + " · 墊底費 HK$" + deductible ||
          !entry.item.startsWith(row.plan + "：實歲" + age + "歲，")) return;
    }
    // A daily or household amount is not interchangeable with a neighbouring
    // day or another column, even when the amount itself is identical.
    if (hasExtendedTariff &&
        (column !== "noAge" || !entry.item.startsWith(row.plan + "：") ||
          !entry.review.premium_cells || entry.review.premium_cells.cellCount !== 1)) return;
    // The excerpt may be bilingual or split over PDF spans. A changed
    // amount must never take the reader to a row for an old amount.
    if (entry.review?.scan_rate_cell !== undefined) {
      // In image-only rows anchor the age and the selected price, not a neighbour
      // with the same birthday or a value that merely occurs elsewhere in the row.
      const [age, ...prices] = entry.quote.trim().split(/\s+/);
      const cell = entry.review.scan_rate_cell;
      if (entry.review.scan_regions?.length !== 2 || !Number.isInteger(cell) || cell < 0 ||
          !/^\d{1,3}$/.test(age) || column !== "age" + (Number(age) - 1) ||
          !entry.item.includes("下次生日" + age + "歲") || Number(prices[cell]) !== row[column]) return;
    }
    if (entry.review?.premium_age_basis !== undefined) {
      if (entry.review.premium_age_basis !== "next-birthday") return;
      // Keep the printed tariff age as the highlight; the sample is actual age.
      if (!entry.review.premium_age || column !== "age" + (Number(entry.review.premium_age) - 1)) return;
    } else if (entry.review?.premium_age && column !== "age" + entry.review.premium_age) return;
    // A row can contain several plans and both annual and monthly amounts.
    // A neighbour's value is not evidence for the selected cell.
    const selected = entry.review?.premium_cells
      ? reviewedFragments(entry.quote, entry.review).join(" ")
      : entry.quote;
    // Plan 1 lists two independent billing options, not two ages.
    if (product.id === "accident-aia" || entry.review.premium_cells?.billingPair) {
      const mode = entry.review.premium_cells;
      const [period, amount] = reviewedFragments(entry.quote, entry.review);
      if (product.id !== "accident-aia" || !mode?.billingPair || sample.currency !== "HKD" ||
          column !== "noAge" || period !== ["年繳", "月繳"][mode.firstCell] || !amount ||
          row.tier !== "計劃1（只可以基本計劃投保）" || row.plan !== "計劃1 · " + period ||
          !entry.item.startsWith(row.plan + "：HK$" + amount + "，") ||
          Number(amount.replaceAll(",", "")) !== row.noAge) return;
      return { href: evidenceHref(product.id, entry), page: entry.page, summary: entry.item };
    }
    // EasyGuard prints annual rates per $1,000, not the full annual
    // premium. Check the exact profile and insured amount before converting.
    if (product.id === "life-aia") {
      const age = entry.review.premium_age;
      const cell = entry.review.premium_cells;
      const profile = ["男 · 非吸煙", "男 · 吸煙", "女 · 非吸煙", "女 · 吸煙"].indexOf(row.plan);
      if (sample.currency !== "HKD" || sample.scenario !== "守康易基本計劃 · 保額 HK$1,000,000，標準風險，首年年繳。" ||
          !age || !["30", "60"].includes(age) || column !== "age" + age || entry.review.premium_age_basis ||
          profile < 0 || cell?.cellCount !== 1 || cell.firstCell !== profile + 1 ||
          !/^\d+\.\d{2}$/.test(selected) || entry.quote.split(/\s+/)[0] !== age ||
          !entry.item.startsWith(row.plan + "：實歲" + age + "歲，每千元年費率 " + selected + " × 1,000 ＝ HK$")) return;
      // The table gives hundredths; using integer units avoids float drift.
      if (Number(selected.replace(".", "")) * 10 !== row[column]) return;
      return { href: evidenceHref(product.id, entry), page: entry.page, summary: entry.item };
    }
    if (entry.review?.premium_cells?.rateColumn !== undefined) {
      const [label, rate] = reviewedFragments(entry.quote, entry.review);
      const band = entry.review.premium_cells.rateColumn;
      if (column !== (band === 1 ? "age30" : band === 2 ? "age60" : undefined)
          || row.plan !== "名義額 HK$" + label || !entry.item.startsWith(row.plan + "：")
          || Number(rate?.replaceAll(",", "")) !== row[column]) return;
    }
    const amounts = (selected.replace(/,(?=\d{3})/g, "").match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
    if ((hasExtendedTariff && amounts.length !== 1) || !amounts.includes(row[column])) return;
    return { href: evidenceHref(product.id, entry), page: entry.page, summary: entry.item };
  };
}
