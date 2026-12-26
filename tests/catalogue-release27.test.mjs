import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { buildPackets } from "../scripts/catalogue_packets.ts";
import { parseInsuranceData } from "../src/lib/data-integrity.ts";
import { idsForRoute, FEATURED_TRAVEL_IDS } from "../src/lib/catalogue-release.ts";
import { catalogueLoader, readPinnedJson, unpackProducts } from "../src/lib/catalogue-loader.ts";
import { evidenceEntries, registerProductPacket } from "../src/lib/pdf-evidence.ts";
import { comparableTiers } from "../src/lib/plan-scope.ts";

const { release, assets } = buildPackets(process.cwd());
const { directory, packs } = release;
const source = parseInsuranceData(JSON.parse(readFileSync("public/data/insurance-data.json")));
const ids = products => products.map(p => p.id);
const scope = (path, requested = null) => idsForRoute(directory, path, requested);
const packOf = id => packs.find(p => p.ids.includes(id));
const json = (data, status = 200) => new Response(data, { status, headers: { "content-type": "application/json; charset=UTF-8" } });

test("the complete public directory cannot be mistaken for zero-benefit products", () => {
  assert.deepEqual(ids(directory.products), ids(source.products));
  assert.deepEqual(directory.categories, source.categories);
  assert.equal(directory.generated_at, source.generated_at);
  assert.ok(source.products.length > 100);
  for (const [i, row] of directory.products.entries()) {
    for (const field of ["coverage", "premium_range", "citations", "key_terms", "premium_notes", "exclusions"]) {
      assert.ok(!Object.hasOwn(row, field), field);
    }
    if (row.category === "medical") {
      const links = p => comparableTiers(p).map(({code,id}) => [code, id]);
      assert.deepEqual(links(row), links(source.products[i]), row.id);
    }
  }
});

test("a cold route asks for the right policies, not partial look-alikes or a different company", () => {
  assert.deepEqual(scope("/").sort(), [...FEATURED_TRAVEL_IDS].sort());
  assert.equal(new Set(scope("/").map(id => packOf(id).path)).size, 1);
  assert.ok(packOf("travel-blue-cross").bytes < 1000000);
  for (const folder of ["/about", "/insurers/", "/categories", "/guides", "/travel/start", "/not-a-page", "/%ff", "/favorites", "/compare", "/data-quality"]) assert.deepEqual(scope(folder), []);
  assert.deepEqual(scope("/vhis"), ["medical-chubb-life"]);
  assert.deepEqual(scope("/documents"), [source.products[0].id]);
  assert.deepEqual(scope("/documents", "nonexistent-product"), []);
  assert.deepEqual(scope("/product/nonexistent-product"), []);
  for (const row of source.products) {
    const peers = ids(source.products.filter(p => p.category === row.category));
    assert.deepEqual(scope("/category/" + row.category), peers);
    for (const url of ["/products/" + row.id, "/product/" + row.id + "/"]) {
      assert.deepEqual(scope(url), [row.id]);
    }
    assert.deepEqual(scope("/documents", row.id), [row.id]);
    const owned = ids(source.products.filter(p => p.insurer === row.insurer));
    for (const name of [row.insurer, row.insurer.toLowerCase(), encodeURIComponent(row.insurer)]) {
      assert.deepEqual(scope("/insurers/" + name), owned);
    }
  }
});

test("all policy fields, document order, fingerprints and reviewed excerpts round-trip together", () => {
  const entries = new Map();
  const reviews = JSON.parse(readFileSync("public/data/pdf-reviewed-excerpts.json"));
  let reviewed = 0;
  for (const pin of packs) {
    const bytes = assets.get(pin.path);
    assert.equal(pin.sha256, createHash("sha256").update(bytes).digest("hex"));
    assert.equal(pin.bytes, bytes.length);
    assert.ok(pin.bytes < 8 * 1024 * 1024);
    assert.equal(pin.path, "/data/catalogue/" + pin.sha256 + ".json");
    const packet = JSON.parse(bytes);
    for (const p of unpackProducts(release, pin, packet)) {
      assert(!entries.has(p.id));
      assert.deepEqual(packet.reviews[p.id], reviews[p.id]);
      entries.set(p.id, p);
    }
  }
  assert.equal(entries.size, source.products.length);
  for (const original of source.products) {
    const published = entries.get(original.id);
    assert.deepEqual(published, original, original.id);
    const actual = evidenceEntries(published);
    assert.deepEqual(actual, evidenceEntries(original), original.id);
    reviewed += actual.filter(e => e.review).length;
    assert.ok(Object.isFrozen(published));
  }
  assert.equal(reviewed, Object.values(reviews).reduce((n, index) => n + Object.keys(index).length, 0));
  assert.ok(reviewed > 36000);
});

test("reject mismatched packets; no ambient review may repair a missing review or mutate a registered product", () => {
  const pin = packOf("travel-blue-cross");
  const payload = JSON.parse(assets.get(pin.path));
  const noReviews = unpackProducts(release, pin, {...payload, reviews: {}});
  for (const product of noReviews) {
    assert.ok(evidenceEntries(product).every(e => !e.review));
    assert.throws(() => registerProductPacket(product, {}), /已註冊/);
  }
  for (const data of [
    {...payload, reviews: {"other-company": {}}},
    {...payload, products: payload.products.slice(1)},
    {...payload, products: [...payload.products].reverse()},
    {...payload, products: payload.products.map(p => ({...p, insurer: "wrong company"}))},
    {...payload, reviews: {[pin.ids[0]]: 123}},
  ]) assert.throws(() => unpackProducts(release, pin, data));
});

test("pin verification rejects stale fees, wrong material, wrong MIME, SPA fallbacks and truncated packets", async t => {
  const pin = release.files["vhis-plans"];
  const data = readFileSync("public" + pin.path);
  const other = Buffer.from(data);
  other[other.indexOf(0x22) + 1] ^= 1;
  assert.doesNotThrow(() => JSON.parse(other));
  const replies = [json(data), json(other), json(data.subarray(1)), new Response(data), json(null, 404), json(null, 503)];
  t.mock.method(globalThis, "fetch", async (path, options) => {
    assert.equal(path, pin.path);
    assert.equal(options.mode, "same-origin");
    assert.equal(options.redirect, "error");
    assert.equal(options.cache, "no-cache");
    return replies.shift();
  });
  assert.deepEqual(await readPinnedJson(pin), JSON.parse(data));
  for (let i = 0; i < 4; i++) await assert.rejects(readPinnedJson(pin), /版本唔一致/);
  await assert.rejects(readPinnedJson(pin), /連接/);
});

test("single-flight, retry, abort and original order for mixed selections", async t => {
  const hits = new Map();
  const load = catalogueLoader(release);
  const one = "travel-blue-cross", two = "home-axa";
  const first = packOf(one).path;
  t.mock.method(globalThis, "fetch", async path => {
    hits.set(path, 1 + (hits.get(path) || 0));
    return json(path === first && hits.get(path) === 1 ? "{}" : assets.get(path));
  });
  await assert.rejects(load([one, two]), /版本/);
  await Promise.all([load([one]), load([two, one]), load([two])]);
  assert.deepEqual(ids(load.cached([one]).products), [one]);
  assert.equal(load.cached(["unknown"]), undefined);
  assert.equal(hits.get(first), 2);
  assert.equal(hits.get(packOf(two).path), 1);
  assert.deepEqual(ids((await load([two, one])).products), ids(source.products.filter(p => [one,two].includes(p.id))));
  await assert.rejects(load(["missing-product"]), /版本/);
  await assert.rejects(load([one, one]), /版本/);
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(load([one], controller.signal), { name: "AbortError" });
});
