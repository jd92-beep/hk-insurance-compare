import test from "node:test";
import assert from "node:assert/strict";
import registry from "../public/data/vhis-plans.json" with { type: "json" };
import premiumData from "../public/data/vhis-premiums.json" with { type: "json" };
import { createServer } from "vite";
import { lowerFlexiPremium, lowerStandardPremium, nextSort, sortVhisRows } from "../src/components/vhis/vhis-listing-sort.ts";

// Exercise the actual bundled entry points. Native Node's JSON import
// attributes are not understood by the deployed Pages Functions compiler.
const vite = await createServer({
  configFile: false, publicDir: false, appType: "custom", logLevel: "error",
  // These are SSR-only imports. A client scan here would invalidate the
  // React app's different dependency cache while other tests are using it.
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, ws: false },
});
const [{ privatePreview }, { onRequest }] = await Promise.all([
  vite.ssrLoadModule("/scripts/vhis_private_preview.ts"),
  vite.ssrLoadModule("/functions/api/vhis-premium/[cert].ts"),
]).finally(() => vite.close());

const request = (cert, init) =>
  new Request(`https://insurance.example/api/vhis-premium/${cert}`, init);

test("sort controls cycle ascending, descending, then original order", () => {
  const rows = [
    { cert: "F00019-01-012-01", company: "Zurich", premium: null },
    { cert: "F00019-01-002-01", company: "AXA", premium: { currency: "HKD", value: 1200 } },
    { cert: "F00019-01-009-01", company: "Cigna", premium: { currency: "HKD", value: 4300 } },
    { cert: "F00071-01-000-01", company: "aia", premium: { currency: "USD", value: 1000 } },
  ];
  const indexes = sort => sortVhisRows(rows, sort).map(row => rows.indexOf(row));
  const ascending = nextSort(null, "cert");
  const descending = nextSort(ascending, "cert");
  assert.deepEqual(indexes(ascending), [1, 2, 0, 3]);
  assert.deepEqual(indexes(descending), [3, 0, 2, 1]);
  assert.deepEqual(indexes(nextSort(descending, "cert")), [0, 1, 2, 3]);
  assert.deepEqual(indexes(nextSort(descending, "insurer")), [3, 1, 2, 0]);
  assert.deepEqual(indexes({ key: "premium", direction: "ascending" }), [1, 2, 3, 0]);
  assert.deepEqual(indexes({ key: "premium", direction: "descending" }), [2, 1, 3, 0]);
  assert.deepEqual(lowerStandardPremium({ male: [1000, 1200], female: 1300 }, "male"), { currency: "HKD", value: 1000 });
  assert.deepEqual(lowerStandardPremium({ male: [1000, 1200], female: 1300 }, "female"), { currency: "HKD", value: 1300 });
  assert.equal(lowerFlexiPremium({ min: 350, max: 410, currency: "HKD", period: "monthly" }), null);
});

test("public certificate endpoint returns only the exact official link, never a proxy", async context => {
  const fetchOfficial = context.mock.method(globalThis, "fetch", () => assert.fail("no server-side request"));
  for (const row of [...registry.standard_plans, ...registry.flexi_products.flatMap(p => p.levels)]) {
    const response = await onRequest({ request: request(row.cert_no) });
    assert.equal(response.status, 410);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(await response.json(), { officialUrl: row.premium_doc_url });
  }
  assert.equal(fetchOfficial.mock.callCount(), 0);
});

test("private review proxy maps every current certificate to its exact public source", async context => {
  const sourceRows = [...registry.standard_plans, ...registry.flexi_products.flatMap(plan => plan.levels)];
  let lastSource;
  const fetchOfficial = context.mock.method(globalThis, "fetch", async (source, init) => {
    assert.equal(init.redirect, "error");
    assert.deepEqual(init.headers, { Accept: "application/pdf" });
    lastSource = String(source);
    return new Response("%PDF-preview", { headers: { "Content-Type": "application/pdf" } });
  });
  for (const row of sourceRows) {
    const response = await privatePreview({ request: request(row.cert_no) });
    assert.equal(response.status, 200, row.cert_no);
    assert.equal(lastSource, row.premium_doc_url);
    assert.equal(await response.text(), "%PDF-preview");
    const ratedSource = row.cert_no.startsWith("S")
      ? premiumData.standard[row.cert_base]?.source_url
      : premiumData.flexi[row.cert_no]?.source;
    if (ratedSource) assert.equal(ratedSource, row.premium_doc_url);
  }
  assert.equal(fetchOfficial.mock.callCount(), sourceRows.length);
  assert.equal((await onRequest({ request: request("F99999-01-000-01") })).status, 404);
  assert.equal((await onRequest({ request: request("S00013-01-000-02?url=https://example.com") })).status, 404);
  assert.equal((await onRequest({ request: request("S00013-01-000-02", { method: "POST" }) })).status, 405);
  assert.equal(fetchOfficial.mock.callCount(), sourceRows.length);
});

test("private review proxy refuses HTML, false PDF headers and oversized responses", async context => {
  const fetchOfficial = context.mock.method(globalThis, "fetch");
  const read = () => privatePreview({ request: request("S00013-01-000-02") });
  for (const [body, headers] of [
    ["<html>", { "Content-Type": "text/html" }],
    ["<html>", { "Content-Type": "application/pdf" }],
    ["%PDF-", { "Content-Type": "application/pdf", "Content-Length": String(17 * 1024 * 1024) }],
  ]) {
    fetchOfficial.mock.mockImplementation(async () => new Response(body, { headers }));
    assert.equal((await read()).status, 502);
  }
});
