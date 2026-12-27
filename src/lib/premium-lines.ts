import type { Product } from "../types/insurance.ts";
import { evidenceEntries, evidenceHref } from "./pdf-evidence.ts";
import { comparableTiers } from "./plan-scope.ts";

/** No redistribution or normalization of amounts: a line must start with an
 * explicit plan name. Keep the separator so the exact input is recoverable. */
export function premiumLines(product: Product, text: string): string[] {
  const clauses = text.split(/(?<=；)/u);
  if (clauses.length > 1) {
    const names = comparableTiers(product).map(tier => tier.fullName.split(/[（(]/u, 1)[0].trim());
    const labels = clauses.map(line => line.trimStart().split("：", 1)[0]);
    if (new Set(labels).size === clauses.length &&
        labels.every((name, i) => name && names.includes(name) && clauses[i].includes("："))) return clauses;
  }
  // Also keep the original separate, fully labelled VHIS examples.
  return text.split(/(?<=。)(?=[^。：]{1,90} [SF]\d{5}：)|(?<=；)(?=[^；]{0,120}30歲年繳標準保費)/u);
}

// Only bind explicit captions of this illustration, never an amount found
// elsewhere on the same page. A review key includes the PDF hash, source
// location, quotation, summary, tier list, version and claim field.
const illustration = [
  ["Bob", "已繳定期保費", "a458fafc6ac72212"],
  ["Bob", "已繳一次性額外保費", "30fafcc37d04d53d"],
  ["Bob", "另列年繳保費", "86a256d2cf4ff31d"],
  ["Bob", "試算節省", "a4ad90fc818649b"],
  ["May", "示例年繳", "be1c9dae32e16716"],
] as const;

type PremiumPart = { text: string; href?: string; title?: string };
export function illustrationParts(product: Product, line: string): PremiumPart[] {
  const plain = [{ text: line }];
  if (product.id !== "critical-illness-aia") return plain;
  const entries = evidenceEntries(product);
  const links: PremiumPart[] = [];
  let pos = 0;
  for (const match of line.matchAll(/US\$(\d{1,3}(?:,\d{3})+)(?!\d|[.,]\d)/gu)) {
    const before = line.slice(0, match.index);
    const binding = illustration.find(([name, caption]) =>
      (before.startsWith(name + " ") || before.includes("：" + name + " ")) && before.endsWith(caption));
    if (!binding) continue;
    const entry = entries.find(e => e.review && e.reviewKey === binding[2]);
    if (!entry || !entry.quote.includes(match[1] + "美元") || !entry.item.includes(match[0])) continue;
    links.push({ text: line.slice(pos, match.index) }, {
      text: match[0], href: evidenceHref(product.id, entry), title: entry.item + "（原文 p." + entry.page + "，新分頁）",
    });
    pos = match.index + match[0].length;
  }
  if (!links.length) return plain;
  links.push({ text: line.slice(pos) });
  return links;
}
