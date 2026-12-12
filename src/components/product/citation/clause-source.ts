import { evidenceEntries, evidenceHref, pendingEvidenceHref, sourceTarget, type EvidenceEntry } from "../../../lib/pdf-evidence.ts";
import type { Product } from "../../../types/insurance.ts";

type ClauseTopic = "key_terms" | "exclusions";

export interface ClauseSource {
  href: string;
  exact: boolean;
}

const normalizeSummary = (text: string) => text.normalize("NFKC").trim();

function hasExactLocation(entry: EvidenceEntry): boolean {
  const target = sourceTarget(entry.url, entry.page);
  if (!target || !entry.quote.trim()) return false;
  if (target.local) return target.page === entry.page;
  const url = new URL(entry.url);
  const pdf = /(?:\.|%2e)pdf$/i.test(url.pathname) || new URLSearchParams(url.hash.slice(1)).has("page");
  return !pdf || target.page === entry.page;
}

export function clauseSourceLinks(product: Product): Record<ClauseTopic, ClauseSource[]> {
  const citations = (product.citations ?? []).map((citation, index) => ({
    index, field: citation.claim_field, summary: normalizeSummary(citation.claim_summary),
  }));
  const sources = new Map(evidenceEntries(product).filter(entry => entry.kind === "citation").map(entry => [entry.index, entry]));

  const linksFor = (topic: ClauseTopic) => {
    const summaries = product[topic].map(normalizeSummary);
    const occurrences = new Map<string, number>();
    for (const summary of summaries) occurrences.set(summary, (occurrences.get(summary) ?? 0) + 1);

    return product[topic].map((claim, rowIndex) => {
      const summary = summaries[rowIndex];
      const matches = citations.filter(citation => summary && citation.summary === summary);
      const indexed = matches.filter(citation => citation.field === `${topic}[${rowIndex}]`);
      const candidates = indexed.length || occurrences.get(summary) !== 1
        ? indexed
        : matches.filter(citation => citation.field === topic);
      const entry = candidates.length === 1 ? sources.get(candidates[0].index) : undefined;
      if (entry && hasExactLocation(entry)) {
        return { href: evidenceHref(product.id, entry), exact: true };
      }
      return { href: pendingEvidenceHref(product.id, topic, claim), exact: false };
    });
  };

  return { key_terms: linksFor("key_terms"), exclusions: linksFor("exclusions") };
}
