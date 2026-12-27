import { pdfDisplayFingerprint } from "./pdf-fingerprint.ts";
import { PDF_DOCUMENT_HASHES } from "./generated/pdf-manifest.ts";

const SCHEDULE = "/docs/brochures/topup-bupa-vtop-sob-2026.pdf";
const SCHEDULE_HASH = "fec56aec5fda85d653179ba5405020b63238e33c85c0e6223366f38abf6935cd";
const OFFER = "/docs/brochures/topup-bupa-vtop-terms-dec2026.pdf";
const OFFER_HASH = "1651264120b13cbc120507a7ea12728c16f171fee143f7dc2f1c6a9965f33559";

// The January 2026 PDF paints Chinese headings correctly, but exports parts
// of p.7 in a different font encoding. These ranges were read from the
// rendered page. Bind them to one file version, page and full quotation.
// They are display text only; the locator must keep the original text layer.
const ELIGIBILITY: Readonly<Record<string, readonly (readonly [number, number, string])[]>> = {
  "b414ae7463ec4a36": [
    [60, 68, "\n✔ 無須核保¹ "],
  ],
  "4aede4602f995e0b": [
    [116, 139, "\n✔ 可於年屆 81 歲前的任何時間投保，並須進行核保\n"],
  ],
  "2398ff97af60170f": [
    [39, 48, "\n非保柏團體醫保會員 "],
    [74, 98, "\n保單生效時年齡須為 15 日至 80 歲（包括首尾歲數）\n"],
  ],
  "ddf00e9ac91c26ce": [
    [57, 73, " 加入保柏團體醫保計劃的 60 天內；\n"],
    [113, 133, " 保柏團體醫保計劃的合約週年日後 60 天內；\n"],
    [197, 227, " 若離職或退休，可於其保柏團體醫保計劃終止之前或後 30 天內；或\n"],
    [333, 347, " 在結婚或子女出生後 30 天內。\n"],
  ],
  "f63e8efa473f3fc0": [
    [188, 235, "\n• 只適用於現有保柏團體醫保計劃下享有附加醫療保障之人士。有關其他資格條件，請參閱合約及申請表。\n"],
  ],
};

export function vtopDisplay(spaced: string, text: string, source: string | undefined,
  page: number | null | undefined, raw: string): string {
  if (!page || !text || !source) return spaced;
  if (source === OFFER || source === OFFER + "#page=1") {
    return page === 1 && PDF_DOCUMENT_HASHES[OFFER] === OFFER_HASH &&
      pdfDisplayFingerprint(OFFER, OFFER_HASH, page, raw) === "152a38088d84113" && raw.includes(text)
      ? spaced.replaceAll("\uf06c", "•") : spaced;
  }
  if ((source !== SCHEDULE && source !== SCHEDULE + "#page=" + page) ||
      PDF_DOCUMENT_HASHES[SCHEDULE] !== SCHEDULE_HASH || !raw.includes(text)) return spaced;
  const key = pdfDisplayFingerprint(SCHEDULE, SCHEDULE_HASH, page, raw);
  if (page === 7 && text === raw && ELIGIBILITY[key]) {
    let value = spaced;
    for (const [start, end, replacement] of ELIGIBILITY[key]) {
      const glyphs = raw.slice(start, end);
      if (!glyphs || !value.includes(glyphs) || value.indexOf(glyphs) !== value.lastIndexOf(glyphs)) return spaced;
      value = value.replace(glyphs, () => replacement);
    }
    return value;
  }
  // Superscripts on pp.28, 30 and 31 are numbered references, not letters.
  switch (key) {
    case "8dbc581ec1d71260":
    case "cc5b26cf0eba05ae": return spaced.replaceAll("\uf065", "③");
    case "c31e3b590f282350": return spaced.replace("Benefitr", "Benefit④").replaceAll("\uf077", "②");
    case "ca81fcc36820f2a0": return spaced.replaceAll("\uf06f", "⑨");
    case "c035e63404d52ed9": return spaced.replaceAll("\uf074", "⑤");
    case "424ec3434b1fee27": return spaced.replaceAll("\uf079", "⑥");
    default: return spaced;
  }
}
