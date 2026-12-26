import type { EvidenceEntry } from "./pdf-evidence";
import cues from "./generated/external-page-cues.json" with { type: "json" };

// A phrase checked against the official page's indexed text is a way to
// find the paragraph, not proof of a rendered or highlighted PDF.
type Cue = { asOf: string; phrase: string; heading?: string; treatmentTable?: boolean; occurrence?: number };
const verified: Readonly<Record<string, Cue>> = cues;
export function externalPageCue(entry?: EvidenceEntry) {
  if (!entry?.page || entry.review || !entry.url.startsWith("https://")) return;
  const cue = verified[entry.fingerprint];
  if (!cue || cue.phrase.length < 8 || !entry.quote.includes(cue.phrase)) return;
  if (cue.heading && !cue.phrase.includes(cue.heading)) return;
  return cue;
}
