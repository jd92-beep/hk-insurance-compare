import { officialOnly } from "./pdf-delivery.ts";
import { officialPdfSource } from "./pdf-sources.ts";
import { sourceHref, sourceTarget } from "./pdf-evidence.ts";

/** Convert only reviewed local PDF keys in public mode; never invent an official URL. */
export function publicSourceLink(url: string | undefined, page?: number | null, publicMode = officialOnly): { url: string; sourcePageOnly: boolean } | null {
  const target = sourceTarget(url, page);
  if (!target || !url) return null;
  if (publicMode && target.local) {
    return officialPdfSource(page ? `${target.url}#page=${page}` : url);
  }
  const href = sourceHref(url, page);
  return href ? { url: href, sourcePageOnly: false } : null;
}
