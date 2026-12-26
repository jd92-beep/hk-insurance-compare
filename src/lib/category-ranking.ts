import type { Product } from "../types/insurance";
import { checkProductMatch, getCategoryFeatureTags, type FeatureMatchResult } from "./feature-filters.ts";
import { eligibleForRanking } from "./product-availability.ts";
import { HOME_REFERENCE_EVIDENCE } from "./homeRankingEvidence.ts";

export interface CategoryRank {
  product: Product;
  position: number | null;
  referenceOnly: boolean;
  tied: boolean;
  match: FeatureMatchResult;
}

/** An explicit search-match ranking, not a ranking of claims or insurer quality.
 * Every result uses the same topic list. Group equal counts; no alphabetical winner. */
export function rankCategoryMatches(products: Product[], category: string, selected: string[]): CategoryRank[] {
  const topics = getCategoryFeatureTags(category).filter(t => !selected.length || selected.includes(t.id)).map(t => t.id);
  const counts = new Map<number, number>();
  const scores = products.map(product => {
    const match = checkProductMatch(product, topics, category);
    const reference = !topics.length || !eligibleForRanking(product) ||
      Boolean(HOME_REFERENCE_EVIDENCE[product.id]?.referenceOnly);
    // A zero-hit fallback is not first place: keep it visible without rank.
    const count = reference || match.matchedCount === 0 ? -1 : match.matchedCount;
    counts.set(count, (counts.get(count) ?? 0) + 1);
    return { product, match, count, referenceOnly: reference };
  }).sort((a, b) => b.count - a.count);
  let first = 0;
  return scores.map(({ product, match, count, referenceOnly }, index) => {
    if (count !== scores[first].count) first = index;
    return { product, match, referenceOnly, position: count < 0 ? null : first + 1, tied: count >= 0 && counts.get(count)! > 1 };
  });
}
