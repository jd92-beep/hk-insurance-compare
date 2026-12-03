import { evidenceEntries, evidenceHref, pendingEvidenceHref } from "../../../lib/pdf-evidence.ts";
import type { Product } from "../../../types/insurance.ts";

type ClauseTopic = "key_terms" | "exclusions";

export interface ClauseSource {
  href: string;
  exact: boolean;
}

const normalizeSummary = (text: string) => text.normalize("NFKC").trim();

export function clauseSourceLinks(product: Product): Record<ClauseTopic, ClauseSource[]> {
  const sources = evidenceEntries(product).filter((entry) => entry.kind === "citation");

  const linksFor = (topic: ClauseTopic) => product[topic].map((claim, rowIndex) => {
    const summary = normalizeSummary(claim);
    const matches = sources.filter((source) => {
      const field = product.citations?.[source.index]?.claim_field;
      return summary && normalizeSummary(source.item) === summary &&
        (field === topic || field === `${topic}[${rowIndex}]`);
    });
    if (matches.length === 1) {
      return { href: evidenceHref(product.id, matches[0]), exact: true };
    }

    return { href: pendingEvidenceHref(product.id, topic, claim), exact: false };
  });

  return { key_terms: linksFor("key_terms"), exclusions: linksFor("exclusions") };
}
