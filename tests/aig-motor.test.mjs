import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { evidenceEntries } from "../src/lib/pdf-evidence.ts";
import { premiumExamples } from "../src/lib/premium-sample.ts";
import { coverageSupplementLinks } from "../src/components/product/citation/clause-source.ts";

const product = JSON.parse(readFileSync("public/data/insurance-data.json")).products.find(p => p.id === "motor-aig");
const entries = evidenceEntries(product).filter(e => e.kind !== "source");
const citations = key => product.citations.filter(c => c.claim_field === key);

test("AIG Auto Select: preserve aggregates, third-party property excess and actual endorsement locations", () => {
  const supplements = coverageSupplementLinks(product, entries);
  assert.equal(supplements.size, product.coverage.length);
  for (const [i, coverage] of product.coverage.entries()) {
    const field = "coverage[" + i + "]";
    const cites = citations(field);
    const links = supplements.get(i);
    assert.equal(links.length, cites.length, field);
    for (const entry of entries.filter(e => e.kind === "citation" && product.citations[e.index].claim_field === field)) {
      assert.ok(entry.review && links.some(link => link.href.includes("ref=" + entry.fingerprint)), entry.item);
    }
    if (i < 2) {
      assert.match(coverage.limit, /每一事件.*開支.*合計/);
      assert.ok(cites.some(c => c.page === 2 && /indemn|LIMITS OF LIABILITY/.test(c.quote)));
      assert.ok(cites.some(c => c.page === 1 && /series of events/.test(c.quote)));
    }
  }
  assert.match(product.coverage[1].limit, /2,000,000.*墊底費.*記名司機/);
  assert.match(product.coverage[2].limit, /較低者.*議定維修費20%/);
  assert.match(product.coverage[8].limit, /15%.*50,000.*較低者.*少於/);
  assert.match(product.coverage[9].limit, /EB005.*20%.*24小時.*7日/);
  assert.ok(product.key_terms.some(t => /50%或60%.*20%或30%/.test(t)));
});

test("AIG Auto Select: cancellation amounts and optional accident upgrade are not motor quotes", () => {
  assert.equal(premiumExamples(product).length, 0);
  assert.match(product.premium_range, /個別報價.*30歲或60歲/);
  assert.doesNotMatch(product.premium_range + product.premium_notes, /255/);
  assert.ok(product.key_terms.some(t => /255.*並非車保基本保費.*不能視作 EB007/.test(t)));
  const n = product.key_terms.findIndex(t => /生效前至少 HK\$300.*發單後至少 HK\$500.*不能自行相加/.test(t));
  const fees = citations("key_terms[" + n + "]");
  assert.ok(fees.some(c => c.url.endsWith("/car-insurance-quote") && c.quote.includes("300")));
  assert.ok(fees.some(c => c.url.endsWith("/auto") && c.quote.includes("500")));
  assert.ok(fees.some(c => c.page === 5 && c.url.includes("motor-policy-202511.pdf")));
  assert.ok(product.exclusions.some(t => /第22條.*恐怖行為/.test(t)));
});
