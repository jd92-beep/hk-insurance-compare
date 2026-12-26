import type { CoverageItem, Product } from "../types/insurance.ts";
import { evidenceEntries, evidenceHref } from "./pdf-evidence.ts";

/** Keep the level, currency and certificate revision together. A product-level
 * base alone cannot identify a price/coverage pair. */
function policyCert(claim: CoverageItem) {
  return claim.source_url?.match(/^\/docs\/brochures\/vhis-([sf]\d{5}-\d{2}-\d{3}-\d{2})-zh\.pdf#page=\d+$/i)?.[1].toUpperCase();
}

export function levelOf(claim: CoverageItem) {
  const cert = policyCert(claim);
  if (!cert) return undefined;
  const [name] = claim.limit.split("：");
  return name.endsWith(" " + cert.slice(0, 6)) && claim.limit.startsWith(name + "：" + cert + "，") ? cert : undefined;
}

/** Use a compact schedule only if the catalogue has a unique, reviewed pair
 * for every level. Otherwise keep the full general-purpose comparison. */
export function vhisLevelRows(product: Product) {
  if ((product.category !== "medical" && !product.plan_official_urls) || !product.coverage.length) return [];
  const levels = new Set(product.coverage.map(levelOf).filter((v): v is string => Boolean(v)));
  if (levels.size < 2) return [];
  // Common benefits may be quoted from one policy for all deductible choices.
  // Keep them in the full benefits list, never use them as a level's cap.
  const common = product.coverage.filter(c => !levelOf(c));
  if (common.length) {
    const names = new Set(product.coverage.filter(levelOf).map(c => c.limit.split("：")[0]));
    if (names.size !== 1 || common.some(c => {
      const source = policyCert(c);
      return !source || !levels.has(source) ||
        !c.limit.startsWith([...names][0] + "：各自付費選項，");
    })) return [];
  }
  const entries = evidenceEntries(product);
  type Price = { premium: string; priceHref: string };
  const prices = new Map<string, Price>();
  const smokingPrices = new Map<string, Price>();
  for (const entry of entries) {
    if (entry.kind !== "citation" || !entry.review ||
        product.citations?.[entry.index]?.claim_field !== "premium_range") continue;
    const cert = entry.url.match(/^\/docs\/brochures\/vhis-([sf]\d{5}-\d{2}-\d{3}-\d{2})-standard-premium\.pdf#page=\d+$/i)?.[1].toUpperCase();
    if (!cert || !levels.has(cert)) return [];
    // Some renewal tables print the two smoking classes on different pages.
    // Neither price is a substitute for the other, and each needs its own link.
    const split = /^F0005[56]-/.test(cert);
    const smoker = split && entry.item.includes("30歲吸煙人士，年繳");
    const column = smoker ? smokingPrices : prices;
    const valid = split
      ? entry.item.includes("：" + cert + "，") && /只供續保，實際年齡30歲非?吸煙人士，年繳HK\$/.test(entry.item) && entry.page === (smoker ? 2 : 1)
      : /30歲(?:（已屆年齡）)?(?:年繳|月繳)/.test(entry.item);
    if (common.length && !entry.item.includes("：" + cert + "，")) return [];
    if (!valid || column.has(cert)) return [];
    column.set(cert, { premium: entry.item, priceHref: evidenceHref(product.id, entry) });
  }
  const used = new Map<string, { name: string; additionalLimits: { limit: string; href: string }[] }>();
  const rows = [];
  for (const entry of entries) {
    if (entry.kind !== "coverage" || !entry.review) continue;
    const supplemental = entry.item.startsWith("附加額外：每年保障限額");
    if (!supplemental && !entry.item.startsWith("每年保障限額")) continue;
    const cert = levelOf(product.coverage[entry.index]);
    if (!cert) return [];
    const price = prices.get(cert);
    const name = entry.limit.split("：")[0];
    const smoking = smokingPrices.get(cert);
    if (!price || !price.premium.startsWith(name + "：") ||
        (/^F0005[56]-/.test(cert) && !smoking?.premium.startsWith(name + "："))) return [];
    const limit = entry.limit.slice(name.length + cert.length + 2);
    const existing = used.get(cert);
    if (supplemental) {
      if (!existing || existing.name !== name || !/^F00027-0[1-8]-001-03$/.test(cert) || existing.additionalLimits.length) return [];
      existing.additionalLimits.push({ limit: "附加額外：" + limit, href: evidenceHref(product.id, entry) });
      continue;
    }
    if (existing) {
      if (existing.name !== name || !/每年保障限額（\d+歲/.test(entry.item)) return [];
      existing.additionalLimits.push({ limit, href: evidenceHref(product.id, entry) });
      continue;
    }
    const group = { name, additionalLimits: [] as { limit: string; href: string }[] };
    used.set(cert, group);
    rows.push({
      cert, ...group, limit,
      benefitHref: evidenceHref(product.id, entry),
      premium: price.premium.slice(name.length + 1), priceHref: price.priceHref,
      smoking: smoking && { premium: smoking.premium.slice(name.length + 1), priceHref: smoking.priceHref },
    });
  }
  return used.size === levels.size && rows.every(r =>
    !/^F00027-0[1-8]-001-03$/.test(r.cert) || r.additionalLimits.length === 1) ? rows : [];
}
