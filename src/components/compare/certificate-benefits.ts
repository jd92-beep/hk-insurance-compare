import type { Product } from "../../types/insurance";
import type { EvidenceEntry } from "../../lib/pdf-evidence.ts";
import type { Benefit } from "./benefit-sources.ts";

type LevelRow = { entry: EvidenceEntry; cert: string; amount?: string; region?: string; text: string };
type LevelGroup = { title: string; base: string; rows: LevelRow[] };

// Only abbreviate the second segment within a single reviewed series
// and edition. Do not turn gaps into a range.
export function certificateRanges(rows: LevelRow[]) {
  const ranges: { first: string; last: string }[] = [];
  for (const { cert } of rows) {
    const id = cert.split("-")[1];
    const previous = ranges.at(-1);
    if (previous && Number(id) === Number(previous.last) + 1) previous.last = id;
    else ranges.push({ first: id, last: id });
  }
  return ranges.map(r => r.first === r.last ? r.first : r.first + "–" + r.last).join("、");
}

// A compact amount needs one exact, typed currency/amount pair in both
// the summary and its reviewed table row. Never infer zero or pick a maximum.
function amountFromSource(entry: EvidenceEntry, key: string) {
  if (key === "area") return;
  const amounts = [...entry.limit.matchAll(/\b(HK|US)\$([\d,]+(?:\.\d+)?)(?![\d,.])/g)];
  if (amounts.length !== 1) return;
  const [amount, currency, value] = amounts[0];
  const source = entry.quote.normalize("NFKC").replace(/\s+/g, "");
  const label = key === "deductible" ? "自付費" : key === "annual-limit" ? "每年保障限額" : "終身保障限額";
  const period = key === "lifetime-limit" ? "以個人計" : "以每保單年度計";
  if (source.endsWith(label + (currency === "US" ? "美元" : "港元") + value + "(" + period + ")")) return amount;
}

// Only replace a long joined cell if every item and every link can be
// accounted for. Mixed versions, unreviewed amounts and other formats retain
// the ordinary full summary and source presentation.
export function certificateBenefits(product: Product, benefit: Benefit, index: number) {
  const entries = benefit.entries[index], items = benefit.items[index], text = benefit.limits[index];
  if (product.category !== "medical" || !text || benefit.tiers[index] || benefit.related ||
      !["deductible", "area", "annual-limit", "lifetime-limit"].includes(benefit.key) ||
      !items || items.length < 2 || entries.length !== items.length || text.includes("來源待核")) return;
  if (entries.map(e => e.item + "：" + e.limit).join("；") !== text) return;
  const groups = new Map<string, LevelGroup>();
  const individual: EvidenceEntry[] = [];
  const seen = new Set<string>();
  for (const entry of entries) {
    if (!entry.review || !entry.page || !items.includes(entry.item) || seen.has(entry.item) ||
        !entry.limit.trim() || !text.includes(entry.limit.trim())) return;
    seen.add(entry.item);
    const match = /^(.*?)（(([FS]\d{5})-\d{2}-\d{3}-\d{2})）$/u.exec(entry.item);
    if (!match) { individual.push(entry); continue; }
    const [, title, cert, base] = match;
    if (!title || entry.url !== "/docs/brochures/vhis-" + cert.toLowerCase() + "-zh.pdf#page=" + entry.page ||
        entry.review.source !== "https://www.vhis.gov.hk/doc/certifiedplan/" +
          (base[0] === "F" ? "fp" : "sp") + "/" + base + "/" + cert + "-PlanDoc-c.pdf") return;
    const id = base + ":" + title;
    const group = groups.get(id) ?? { title, base, rows: [] as LevelRow[] };
    if (group.rows.length && group.rows[0].cert.slice(10) !== cert.slice(10)) return;
    const amount = amountFromSource(entry, benefit.key);
    if (!amount && benefit.key !== "area") return;
    // Only trim the exact repeated plan+certificate prefix. Keep all limits,
    // exclusions and conditions attached to their own document, not the next.
    const prefix = entry.limit.match(/^(.+?計劃) ([FS]\d{5})：([FS]\d{5}-\d{2}-\d{3}-\d{2})，/u);
    if (!prefix || !title.startsWith(prefix[1]) || prefix[2] !== base || prefix[3] !== cert) return;
    // AIA names two different regions for the same deductible. Use only
    // the official scope on the reviewed certificate, not the price or order.
    const area = base === "F00074" && benefit.key === "deductible" && entry.review.scope.includes(cert)
      ? entry.review.scope.match(/自付費 \((亞洲|全球\(美國除外\))\)，/)?.[1] : undefined;
    const region = area?.replace("(美國除外)", "（美國除外）");
    group.rows.push({ entry, cert, amount, region, text: entry.limit.slice(prefix[0].length) });
    groups.set(id, group);
  }
  if (![...groups.values()].some(g => g.rows.length > 1)) return;
  for (const { rows } of groups.values()) rows.sort((a,b) => a.cert.localeCompare(b.cert, "en"));
  return { individual, groups: [...groups.values()].sort((a,b) => a.base.localeCompare(b.base, "en")) };
}
export type CertificateBenefits = NonNullable<ReturnType<typeof certificateBenefits>>;
