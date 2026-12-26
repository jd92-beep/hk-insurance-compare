import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import type { Plugin } from "vite";
import { parseInsuranceData } from "../src/lib/data-integrity.ts";
import { directoryFor, FEATURED_TRAVEL_IDS, type CatalogueRelease, type ProductPack } from "../src/lib/catalogue-release.ts";
import { BUILD_NUMBER } from "../src/lib/version.ts";
import type { InsuranceData, Product } from "../src/types/insurance";

const folder = "data/catalogue";
const digest = (data: Buffer) => createHash("sha256").update(data).digest("hex");
const sizeTarget = 1_500_000;
const moduleName = "virtual:catalogue-release";
const resolvedId = "\0" + moduleName;
const inputs = ["insurance-data", "pdf-reviewed-excerpts", "vhis-plans", "vhis-premiums", "evidence-audit"];

// Build the directory and its immutable detail packets from exactly the same
// catalogue as the audits. No insurer-specific hand-maintained data or tier
// renumbering. Each packet contains the matching reviewed excerpts, not PDFs.
export function buildPackets(root: string) {
  const read = (name: string) => readFileSync(resolve(root, "public/data", name + ".json"));
  const raw = read("insurance-data");
  const source: InsuranceData = JSON.parse(raw.toString("utf8"));
  const directory = directoryFor(parseInsuranceData(source));
  const reviews: Record<string, unknown> = JSON.parse(read("pdf-reviewed-excerpts").toString("utf8"));
  const knownIds = new Set(source.products.map(p => p.id));
  for (const id of Object.keys(reviews)) assert(knownIds.has(id), "Orphan review set: " + id);
  const assets = new Map<string, Buffer>();
  const sourceSha256 = digest(raw);
  const file = (key: string) => {
    const data = read(key);
    if (key === "evidence-audit") {
      assert.equal(JSON.parse(data.toString("utf8")).source_dataset_sha256, sourceSha256,
        "Evidence audit and catalogue versions differ");
    }
    return { path: "/data/" + key + ".json", bytes: data.length, sha256: digest(data) };
  };
  const packs: ProductPack[] = [];
  const groups = new Map<string, Product[]>();
  for (const row of source.products) {
    const group = FEATURED_TRAVEL_IDS.some(id => id === row.id) ? "featured" : row.category;
    const products = groups.get(group) ?? [];
    products.push(row);
    groups.set(group, products);
  }

  function emit(products: Product[]) {
    if (!products.length) return;
    const ids = products.map(p => p.id);
    const index = Object.fromEntries(ids.filter(id => Object.hasOwn(reviews, id)).map(id => [id, reviews[id]]));
    const payload = { products, reviews: index };
    const data = Buffer.from(JSON.stringify(payload));
    assert.deepEqual(JSON.parse(data.toString("utf8")), payload, "Catalogue serialization is not lossless");
    assert(data.length < 8 * 1024 * 1024, "Split oversized product: " + ids.join(","));
    const sha256 = digest(data);
    const path = "/" + folder + "/" + sha256 + ".json";
    assert(!assets.has(path));
    assets.set(path, data);
    packs.push({ ids, path, bytes: data.length, sha256 });
  }
  for (const group of groups.values()) {
    let rows: Product[] = [], bytes = 0;
    for (const p of group) {
      const size = Buffer.byteLength(JSON.stringify([p, reviews[p.id]]));
      if (bytes + size > sizeTarget) { emit(rows); rows = []; bytes = 0; }
      rows.push(p);
      bytes += size;
    }
    emit(rows);
  }
  assert.deepEqual(packs.flatMap(pack => pack.ids).sort(), [...knownIds].sort());
  const release: CatalogueRelease = {
    directory, packs, sourceSha256,
    files: { "vhis-plans": file("vhis-plans"), "vhis-premiums": file("vhis-premiums"), "evidence-audit": file("evidence-audit") },
  };
  return { release, assets };
}

export function cataloguePlugin(): Plugin {
  let root = process.cwd();
  let snapshot: ReturnType<typeof buildPackets> | undefined;
  const current = () => snapshot ??= buildPackets(root);
  return {
    name: "pinned-catalogue",
    configResolved(config) { root = config.root; },
    resolveId(id) { return id === moduleName ? resolvedId : null; },
    load(id, options) {
      if (id !== resolvedId) return;
      // The app is client rendered. Offline SSR component tests do not mount
      // the provider and keep using Node's complete review index.
      if (options?.ssr) return "export default null;";
      for (const key of inputs) this.addWatchFile(resolve(root, "public/data", key + ".json"));
      return "export default " + JSON.stringify(current().release) + ";";
    },
    configureServer(server) {
      // Only serve known, current, content-addressed packets. No fs passthrough.
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split("?")[0];
        if (!path?.startsWith("/" + folder + "/")) return next();
        const data = current().assets.get(path);
        if (!data) { res.statusCode = 404; res.end(); return; }
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.setHeader("Cache-Control", "no-cache");
        res.end(data);
      });
    },
    handleHotUpdate(ctx) {
      if (!inputs.some(name => ctx.file === resolve(root, "public/data", name + ".json"))) return;
      snapshot = undefined;
      const mod = ctx.server.moduleGraph.getModuleById(resolvedId);
      if (mod) ctx.server.moduleGraph.invalidateModule(mod);
      ctx.server.ws.send({ type: "full-reload" });
      return [];
    },
    generateBundle() {
      const marker = { build: BUILD_NUMBER, catalogue: current().release.sourceSha256 };
      this.emitFile({ type: "asset", fileName: "release.json", source: JSON.stringify(marker) + "\n" });
      for (const [path, source] of current().assets) {
        this.emitFile({ type: "asset", fileName: path.slice(1), source });
      }
    },
  };
}

export function checkPublishedPackets(root: string) {
  const { release, assets } = buildPackets(root);
  const dist = resolve(root, "dist");
  assert.deepEqual(JSON.parse(readFileSync(resolve(dist, "release.json"), "utf8")),
    { build: BUILD_NUMBER, catalogue: release.sourceSha256 });
  const paths = readdirSync(resolve(dist, folder)).map(name => "/" + folder + "/" + name);
  assert.deepEqual(paths.sort(), [...assets.keys()].sort(), "Missing or stale release packets");
  for (const pin of [...release.packs, ...Object.values(release.files)]) {
    const bytes = readFileSync(resolve(dist, pin.path.slice(1)));
    assert.equal(bytes.length, pin.bytes, pin.path);
    assert.equal(digest(bytes), pin.sha256, pin.path);
  }
  const entry = readFileSync(resolve(dist, "index.html"), "utf8").match(/<script[^>]+type="module"[^>]+src="\/(assets\/index-[\w-]+\.js)"/)?.[1];
  assert(entry, "Missing shell entry");
  const js = readFileSync(resolve(dist, entry));
  assert(js.includes(release.sourceSha256), "Entry does not pin this catalogue");
  assert(js.length < 1_500_000, "Do not bundle the full review registry or catalogue in the shell");
  console.log("Pinned release:", assets.size, "packets for", release.directory.products.length, "products; entry", js.length, "bytes");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  checkPublishedPackets(process.cwd());
}
