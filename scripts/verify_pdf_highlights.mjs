// Run with node --experimental-strip-types scripts/verify_pdf_highlights.mjs
// Check PDF.js text extraction independently of the PyMuPDF catalogue ledger.
// This validates anchors, not the insurance interpretation of the quotation.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { evidenceEntries, findQuoteHighlights, isScanRegion } from "../src/lib/pdf-evidence.ts";
import { findCoverageHeading } from "../src/lib/pdf-coverage-heading.ts";

const root = new URL("../public/", import.meta.url);
const assets = folder => fileURLToPath(new URL("pdfjs/" + folder + "/", root));
const { products } = JSON.parse(readFileSync(new URL("data/insurance-data.json", root), "utf8"));
const entries = products.flatMap(p => evidenceEntries(p).filter(e => e.review).map(e => ({ ...e, id: p.id })));
const files = Map.groupBy(entries, e => e.url.split("#")[0]);
let text = 0;
let scans = 0;
let coverageHeadings = 0;
let reviewedHeadings = 0;
let baggageVerified = false;
for (const [path, references] of files) {
  assert.ok(path.startsWith("/docs/"));
  const task = getDocument({
    data: new Uint8Array(readFileSync(new URL(path.slice(1), root))),
    cMapUrl: assets("cmaps"), cMapPacked: true, standardFontDataUrl: assets("standard_fonts"),
    wasmUrl: assets("wasm"), verbosity: 0,
  });
  try {
    const pdf = await task.promise;
    for (const [number, pageRefs] of Map.groupBy(references, e => e.page)) {
      const page = await pdf.getPage(number);
      const content = await page.getTextContent();
      const { items } = content;
      const viewport = page.getViewport({ scale: 1 });
      const runs = items.filter(item => typeof item.str === "string").map(item => item.str);
      for (const entry of pageRefs) {
        const { highlight_segments: segments, scan_regions: regions, coverage_heading: reviewedText } = entry.review;
        // Amounts can recur elsewhere on the page. Locate the entire unique clause first.
        const match = findQuoteHighlights(runs, entry.quote, segments);
        const label = entry.id + " " + entry.kind + "[" + entry.index + "] page " + number;
        if (regions?.length && ["no-text", "not-found"].includes(match.status)) {
          assert.ok(regions.every(isScanRegion), label);
          assert.equal(reviewedText, undefined, label + " uses a scan region, not a text heading");
          scans++;
        } else {
          assert.equal(match.status, "matched", label);
          assert.equal(match.spans.length, segments?.length ?? 1, label);
          text++;
          if (reviewedText !== undefined) {
            assert.equal(entry.kind, "coverage", label);
            assert.ok(typeof reviewedText === "string" && reviewedText.trim(), label + " has an empty heading");
          }
          if (entry.kind === "coverage" && (reviewedText || !segments?.length)) {
            const heading = findCoverageHeading(content, viewport, match.spans[0], { label: entry.item, reviewedText });
            if (reviewedText) {
              assert.ok(heading, label + " reviewed heading must match exactly one visual cell");
              reviewedHeadings++;
            }
            if (heading) coverageHeadings++;
            if (entry.id === "travel-blue-cross" && entry.fingerprint === "7afe119038eb0bd5") {
              assert.equal(number, 8, label);
              assert.equal(heading?.map(({ start, end }) => runs[start.run].slice(start.offset, end.offset)).join(" "), "10. 行李保障");
              assert.equal(entry.quote, "賠償在旅程中 (i) 受保人一般會穿戴或攜帶及屬於");
              const positioned = items.filter(item => typeof item.str === "string");
              const headingItem = positioned[heading[0].start.run];
              const quoteItem = positioned[match.spans[0].start.run];
              const [left] = viewport.convertToViewportPoint(...headingItem.transform.slice(4));
              const [right] = viewport.convertToViewportPoint(...quoteItem.transform.slice(4));
              assert.ok(left < viewport.width * 0.15 && right > viewport.width * 0.5, label);
              baggageVerified = true;
            }
          }
        }
      }
      page.cleanup();
    }
  } finally {
    await task.destroy();
  }
}
assert.ok(baggageVerified, "Blue Cross baggage deep link regression");
console.log({ products: new Set(entries.map(e => e.id)).size, files: files.size, total: entries.length, text, scans,
  coverageHeadings, reviewedHeadings });
