// node --experimental-strip-types scripts/verify_vhis_highlights.mjs [S00030 F00033 ...]
// Test the same rendered text and reviewed fragments as the drawer, not just the page count.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { findQuoteHighlights } from "../src/lib/pdf-evidence.ts";
import { visiblePdfText } from "../src/lib/pdf-visible-text.ts";
import { entryGroups, premiumAnchor } from "../src/lib/vhis-premium-anchors.ts";
import { wordingAnchor, wordingClauses, wordingSupplements } from "../src/lib/vhis-wording.ts";

const json = file => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
const assets = name => fileURLToPath(new URL("../public/pdfjs/" + name + "/", import.meta.url));
const { standard_plans, flexi_products } = json("../public/data/vhis-plans.json");
const certs = new Map([...standard_plans, ...flexi_products.flatMap(p => p.levels)].map(row => [row.cert_no, row]));
const selected = new Set(process.argv.slice(2));
const include = cert => !selected.size || selected.has(cert.split("-")[0]);
const files = new Map();
function add(key, marker) {
  assert.ok(marker, "Stale proof or certificate mismatch: " + key);
  const list = files.get(marker.localUrl) ?? [];
  list.push({ key, marker });
  files.set(marker.localUrl, list);
}

let policies = 0, ages = 0;
for (const [cert, entry] of Object.entries(json("../src/lib/generated/vhis-wording.json"))) {
  if (!include(cert)) continue;
  const row = certs.get(cert);
  assert.ok(row, cert);
  add(cert, wordingAnchor(cert, row.plan_doc_url));
  const clauses = wordingClauses(cert, row.plan_doc_url);
  assert.equal(clauses.length, entry.clauses?.length ?? 0, cert + " invalid policy clause");
  assert.equal(new Set(clauses.map(clause => clause.label)).size, clauses.length, cert + " duplicate clause label");
  for (const clause of clauses) add(cert + " " + clause.label, clause);
  let lastAge = 0;
  for (const band of entry.ageBands ?? []) {
    assert.ok(Number.isInteger(band.fromAge) && band.fromAge > lastAge && band.fromAge <= 99, cert);
    const selected = wordingAnchor(cert, row.plan_doc_url, undefined, band.fromAge);
    assert.equal(selected?.page, band.page);
    assert.equal(selected?.quote, band.quote);
    add(cert + " from age " + band.fromAge, selected);
    lastAge = band.fromAge;
  }
  policies++;
}
for (const [cert, refs] of Object.entries(json("../src/lib/generated/vhis-supplements.json"))) {
  if (!include(cert)) continue;
  const row = certs.get(cert);
  assert.ok(row, cert);
  const notes = wordingSupplements(cert, row.plan_doc_url);
  assert.deepEqual(notes, refs, cert + " stale supplemental document");
  for (const note of notes) add(cert + " " + note.label, note);
}
const folder = "../src/lib/generated/vhis-anchors/";
for (const filename of readdirSync(new URL(folder, import.meta.url))) {
  if (!filename.endsWith(".json") || !include(filename.slice(0, -5))) continue;
  const proofs = json(folder + filename);
  for (const [cert, entry] of Object.entries(proofs)) {
    const row = certs.get(cert);
    assert.ok(row && cert.startsWith(filename.slice(0, -5) + "-"), cert);
    if (entry.format === "entry-pairs-age-last") {
      for (const [group, band] of [entry, ...entryGroups(entry)].entries()) {
        for (const [offset, tuple] of band.rows.entries()) {
          if (!tuple) continue;
          const age = offset + band.start;
          const marker = premiumAnchor(proofs, cert, row.premium_doc_url, age, undefined, group, true);
          assert.equal(marker?.period, "monthly");
          add(cert + " monthly group " + band.start + " age " + age, marker);
          ages++;
        }
      }
    }
    for (const [offset, tuple] of entry.rows.entries()) {
      if (!tuple) continue;
      const age = offset + entry.start;
      const marker = premiumAnchor(proofs, cert, row.premium_doc_url, age);
      add(cert + " age " + age, marker);
      if (entry.smoker && age >= entry.smoker.start) {
        assert.equal(marker.smokerAnchor?.smokingClass, "smoker");
        add(cert + " smoker age " + age, marker.smokerAnchor);
        ages++;
      }
      if (entry.rider) {
        assert.equal(marker.riderAnchor?.policyForm, "rider");
        add(cert + " rider age " + age, marker.riderAnchor);
        ages++;
      }
      ages++;
    }
    if (entry.monthly) {
      for (const [offset, tuple] of entry.monthly.rows.entries()) {
        if (!tuple) continue;
        const age = offset + entry.monthly.start;
        const marker = premiumAnchor(proofs, cert, row.premium_doc_url, age, undefined, false, true);
        assert.equal(marker?.period, "monthly");
        add(cert + " monthly age " + age, marker);
        ages++;
      }
    }
    for (const [i, band] of entryGroups(entry).entries()) {
      for (const [offset, tuple] of band.rows.entries()) {
        if (!tuple) continue;
        const age = offset + band.start;
        add(cert + " entry group " + band.start + " age " + age, premiumAnchor(proofs, cert, row.premium_doc_url, age, undefined, i + 1));
        ages++;
      }
    }
  }
}
assert.ok(files.size, "No matching certificate bindings");
const errors = [];
for (const [path, records] of files) {
  assert.match(path, /^\/docs\/brochures\/[A-Za-z0-9_.-]+\.pdf$/);
  const bytes = readFileSync(new URL("../public" + path, import.meta.url));
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const task = getDocument({
    data: new Uint8Array(bytes), cMapUrl: assets("cmaps"), cMapPacked: true,
    standardFontDataUrl: assets("standard_fonts"), wasmUrl: assets("wasm"), verbosity: 0,
  });
  try {
    const pdf = await task.promise;
    for (const [number, refs] of Map.groupBy(records, r => r.marker.page)) {
      const text = await visiblePdfText(pdf, await pdf.getPage(number), sha256);
      const layout = text.items.filter(t => "str" in t);
      const runs = layout.map(t => t.str);
      for (const { key, marker } of refs) {
        assert.equal(marker.sha256, sha256, key);
        const match = findQuoteHighlights(runs, marker.quote, marker.selection, layout);
        if (match.status !== "matched") errors.push([key, number, match.status]);
      }
    }
  } finally {
    await task.destroy();
  }
}
console.log({ files: files.size, policies, ages, errors: errors.length });
assert.equal(errors.length, 0, JSON.stringify(errors.slice(0, 12)));
