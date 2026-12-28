import type { Product } from "../types/insurance.ts";
import { explicitBenefitTiers } from "./explicit-benefit-tiers.ts";

/** Only transpose aligned, explicitly named tiers. Leave unfamiliar formats intact. */
export function featuredLines(value: string): string[] {
  // Newer schedules may list both age bands under each named plan instead
  // of grouping plans under each age band. Transpose only complete, identical
  // two-band records; keep all subsequent conditions verbatim.
  const parts = value.split("；");
  const records = parts.map(part => part.match(/^(經濟|特選|頭等|尊尚|智選|郵輪|標準|基本)計劃：\s*(\d+(?:日|歲)?至\d+歲)\s*(HK\$[\d,]+)，\s*(\d+(?:日|歲)?至\d+歲)\s*(HK\$[\d,]+)$/));
  const count = records.findIndex(record => !record);
  const end = count < 0 ? records.length : count;
  const named = records.slice(0, end);
  if (named.length >= 2 && !parts.slice(end).some(part => /^(?:經濟|特選|頭等|尊尚|智選|郵輪|標準|基本)計劃：/.test(part)) &&
      named.every(record => record && record[2] === named[0]![2] && record[4] === named[0]![4]) &&
      new Set(named.map(record => record![1])).size === named.length) {
    return [named[0]![2], ...named.map(record => `${record![1]} ${record![3]}`),
      named[0]![4], ...named.map(record => `${record![1]} ${record![5]}`), ...parts.slice(end)];
  }
  const matrix = value.match(/^([^：；]+／[^：；]+)：([^；]+)；([^；]+)；(.+)$/);
  if (matrix) {
    const tiers = matrix[1].split("／");
    const bands = matrix.slice(2, 4).map(line => line.match(/^(\d+(?:日)?至\d+歲) HK\$([\d,／]+)$/));
    if (bands.every(b => b && b[2].split("／").length === tiers.length)) {
      return [
        ...bands.flatMap(b => [
          b![1],
          ...b![2].split("／").map((amount, i) => tiers[i] + " HK$" + amount),
        ]),
        matrix[4],
      ];
    }
  }
  // Hang Seng's single-trip schedule distinguishes its base and standard plans.
  // Retain the conditions verbatim below the two amounts.
  const single = value.match(/^單次旅程：(.*?)(標準計劃 HK\$[\d,]+)；(基本計劃 HK\$[\d,]+)。(.*)$/);
  if (single) return [single[1] ? "單次旅程：" + single[1] : "單次旅程", single[2], single[3], single[4]].filter(Boolean);
  return value.split(/；|[／、](?=(?:尊尚|智選|郵輪)\s*HK\$)|：(?=尊尚\s*HK\$)/)
    .map(s => s.replace(/^(經濟|特選|頭等)(?=HK\$|不適用)/, "$1 "));
}

export type FeaturedCell = { label: string; value: string } | { note: string; heading?: boolean };

/** A physical table row for each tier: wrapping in one column moves the entire next row.
 * A second age band stays with its own plan, not alongside another insurer's first band. */
export function featuredMatrix(values: string[], products: readonly Product[] = []): FeaturedCell[][][] {
  const columns = values.map((value, index) => {
    // For simple schedules keep the same tier order as the medical rows.
    // Require the parser's labels and amounts to reconstruct the whole prefix:
    // never drop age bands, timing restrictions or a shared cap to fit a row.
    const product = products[index];
    const boundary = value.indexOf("；適用條件：");
    if (product && boundary > 0) {
      const tiers = explicitBenefitTiers(product, value)?.rows;
      if (tiers && tiers.length > 1 && tiers.every(t => !t.detail && /^(?:不適用|(?:最高)?HK\$[\d,]+)$/.test(t.value)) &&
          tiers.map(t => t.label + "：" + t.value).join("；") === value.slice(0, boundary)) {
        const ordered = tiers.length === 2 && tiers[0].label === "基本計劃" && tiers[1].label === "標準計劃"
          ? [tiers[1], tiers[0]] : tiers;
        return { heading: null, tiers: ordered, tail: [{ note: value.slice(boundary + 1) }] };
      }
    }
    const lines = featuredLines(value);
    const tiers: FeaturedCell[] = [];
    const tail: FeaturedCell[] = [];
    let heading: FeaturedCell | null = null;
    for (const line of lines) {
      const pair = line.match(/^(經濟|特選|頭等|尊尚|智選|郵輪|標準計劃|基本計劃) (.+)$/);
      if (pair) {
        (tail.length ? tail : tiers).push({ label: pair[1], value: pair[2] });
      } else if (!tiers.length && !heading && (/至\d+歲$/.test(line) || line.startsWith("單次旅程"))) {
        heading = { note: line, heading: true };
      } else {
        tail.push({ note: line, heading: /至\d+歲$/.test(line) });
      }
    }
    return { heading, tiers, tail };
  });
  const rows: FeaturedCell[][][] = [];
  if (columns.some(c => c.heading)) rows.push(columns.map(c => c.heading ? [c.heading] : []));
  const depth = Math.max(0, ...columns.map(c => c.tiers.length));
  for (let i = 0; i < depth; i++) rows.push(columns.map(c => c.tiers.slice(i, i + 1)));
  if (columns.some(c => c.tail.length)) rows.push(columns.map(c => c.tail));
  return rows;
}
