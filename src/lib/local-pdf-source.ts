import { sourceHref, sourceTarget } from "./pdf-evidence.ts";

/** Never append a page fragment to a source page or an unconfirmed PDF URL. */
export function officialPdfHref(url: string | undefined, page: number, sourcePageOnly = false): string | null {
  const target = sourceTarget(url);
  if (!target || target.local || !url) return null;
  const parsed = new URL(url);
  if (sourcePageOnly || !/\.pdf$/i.test(parsed.pathname) || !Number.isSafeInteger(page) || page <= 0) {
    parsed.hash = "";
    return parsed.href;
  }
  return sourceHref(url, page);
}
