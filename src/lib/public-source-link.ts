import { archiveLandingPage } from "./issuer-page.ts";
import { officialOnly } from "./pdf-delivery.ts";
import { isHistoricalOriginal, officialPdfSource, type OfficialPdfSource } from "./pdf-sources.ts";
import { sourceHref, sourceTarget } from "./pdf-evidence.ts";

/** Convert only reviewed local PDF keys in public mode; never invent an official URL. */
export function publicSourceLink(url: string | undefined, page?: number | null, publicMode = officialOnly): OfficialPdfSource | null {
  const target = sourceTarget(url, page);
  if (!target || !url) return null;
  if (publicMode && target.local) {
    return officialPdfSource(page ? `${target.url}#page=${page}` : url);
  }
  const landing = publicMode && archiveLandingPage(url);
  if (landing) return { url: landing, sourcePageOnly: true };
  const href = sourceHref(url, page);
  if (!href) return null;
  return !target.local && isHistoricalOriginal(href)
    ? { url: href, sourcePageOnly: false, historical: true }
    : { url: href, sourcePageOnly: false };
}
