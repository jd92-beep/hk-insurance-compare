import { officialPdfSource } from "./pdf-sources.ts";
import matches from "./generated/issuer-page-matches.json" with { type: "json" };

type Edition = {
  issuerPage: string;
  issuerPdf: string;
  unavailableCopy: string;
  localSha256: string;
  checked: string;
  pages: Record<number, string[]>;
};

const editions: Record<string, Edition> = matches;

// A reviewed physical-page match is not an assertion that the files are
// identical. Keep this distinct from both a mirrored PDF and a distributor link.
function registered(path: string): Edition | undefined {
  if (!Object.hasOwn(editions, path)) return;
  const record = editions[path];
  const official = officialPdfSource(path);
  if (!official?.sourcePageOnly || official.url !== record.issuerPage) return;
  const pdf = new URL(record.issuerPdf);
  if (pdf.origin !== new URL(official.url).origin || pdf.username || pdf.password ||
      pdf.hash || pdf.search || !pdf.pathname.toLowerCase().endsWith(".pdf")) return;
  return record;
}

/** Keep unavailable copies in the audit log, not as public download actions. */
export function archiveLandingPage(url: string) {
  const match = Object.keys(editions).find(path => editions[path].unavailableCopy === url);
  return match ? registered(match)?.issuerPage : undefined;
}

export function issuerPageMatch(path: string, page: number, digest?: string, fingerprint?: string) {
  const edition = registered(path);
  if (!edition || !fingerprint || digest !== edition.localSha256 ||
      !Number.isSafeInteger(page) || page < 1 || !edition.pages[page]?.includes(fingerprint)) return null;
  return { url: edition.issuerPdf + "#page=" + page, checked: edition.checked };
}
