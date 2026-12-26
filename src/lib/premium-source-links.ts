import type { Product, PremiumSample } from "../types/insurance.ts";
import type { SampleColumn } from "./premium-sample.ts";
import { evidenceEntries, evidenceHref, reviewedFragments } from "./pdf-evidence.ts";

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
