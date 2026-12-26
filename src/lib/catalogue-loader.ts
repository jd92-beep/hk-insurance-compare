import type { InsuranceData, Product } from "../types/insurance";
import { parseInsuranceData } from "./data-integrity.ts";
import { registerProductPacket, type ProductReviews } from "./pdf-evidence.ts";
import { summarise, type AssetPin, type CatalogueRelease, type ProductPack } from "./catalogue-release.ts";

const RELOAD = "資料版本唔一致或檔案不完整，請重新整理網頁。";
const RETRY = "未能連接資料來源，請檢查網絡後再試。";
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

// The running JS bundle pins decoded file bytes, not a second, mutable
// network manifest. A stale CDN response or an SPA fallback is not data.
export async function readPinnedJson<T>(pin: AssetPin, signal?: AbortSignal): Promise<T> {
  if (!globalThis.crypto?.subtle) throw new Error("未能核對資料版本，請用支援 HTTPS 嘅瀏覽器開啟本站。");
  const response = await fetch(pin.path, {
    signal, mode: "same-origin", redirect: "error", credentials: "same-origin",
    // Immutable packet paths change with their content. Always revalidate
    // the legacy names used by the registry, premium table and audit trail.
    cache: pin.path.startsWith("/data/catalogue/") ? "default" : "no-cache",
  }).catch((error: unknown) => { signal?.throwIfAborted(); throw new Error(RETRY, { cause: error }); });
  if (response.status !== 200 || !/^application\/json(?:\s*;|$)/i.test(response.headers.get("content-type") ?? "")) {
    await response.body?.cancel();
    throw new Error(response.status >= 500 ? RETRY : RELOAD);
  }
  const data = await response.arrayBuffer();
  signal?.throwIfAborted();
  if (data.byteLength !== pin.bytes) throw new Error(RELOAD);
  const hash = await crypto.subtle.digest("SHA-256", data);
  if (Array.from(new Uint8Array(hash), x => x.toString(16).padStart(2, "0")).join("") !== pin.sha256) {
    throw new Error(RELOAD);
  }
  signal?.throwIfAborted();
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(data)) as T;
}

export function unpackProducts(release: CatalogueRelease, pin: ProductPack, payload: unknown): Product[] {
  if (!record(payload) || !record(payload.reviews)) throw new Error(RELOAD);
  const { reviews } = payload;
  const { categories, generated_at, products: index } = release.directory;
  const { products } = parseInsuranceData({ categories, generated_at, products: payload.products }, index);
  if (products.length !== pin.ids.length || Object.keys(reviews).some(id => !pin.ids.includes(id))) throw new Error(RELOAD);
  for (const [i, product] of products.entries()) {
    const row = index.find(p => p.id === product.id);
    if (pin.ids[i] !== product.id || !row ||
        JSON.stringify(summarise(product)) !== JSON.stringify(row)) throw new Error(RELOAD);
    const review = Object.hasOwn(reviews, product.id) ? reviews[product.id] : {};
    if (!record(review)) throw new Error(RELOAD);
    registerProductPacket(product, review as ProductReviews);
  }
  return products;
}

export function catalogueLoader(release: CatalogueRelease) {
  // In-flight requests survive page changes, but belong to this release only.
  // Cache complete packets, never negative results or an incomplete scope.
  const pending = new Map<string, Promise<Product[]>>();
  const complete = new Map<string, Product>();
  function load(pin: ProductPack) {
    const cached = pending.get(pin.path);
    if (cached) return cached;
    const task = readPinnedJson(pin).then(data => {
      const products = unpackProducts(release, pin, data);
      for (const p of products) complete.set(p.id, p);
      return products;
    }).catch((error: unknown) => { pending.delete(pin.path); throw error; });
    pending.set(pin.path, task);
    return task;
  }
  const read = async (ids: string[], signal?: AbortSignal): Promise<InsuranceData> => {
    const wanted = new Set(ids);
    const { products: index, ...common } = release.directory;
    const packs = release.packs.filter(pack => pack.ids.some(id => wanted.has(id)));
    const records = new Map<string, Product>();
    let next = 0;
    async function worker() {
      while (next < packs.length) {
        signal?.throwIfAborted();
        for (const p of await load(packs[next++])) {
          if (records.has(p.id)) throw new Error(RELOAD);
          records.set(p.id, p);
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(4, packs.length) }, worker));
    signal?.throwIfAborted();
    const products = index.filter(row => wanted.has(row.id)).map(row => {
      const product = records.get(row.id);
      if (!product) throw new Error(RELOAD);
      return product;
    });
    if (products.length !== ids.length) throw new Error(RELOAD);
    return { ...common, products };
  };
  // An already verified selection stays synchronous (e.g. removing an item
  // should not unmount the remaining columns, keyboard focus or sort state).
  return Object.assign(read, {
    cached(ids: string[]): InsuranceData | undefined {
      if (!ids.every(id => complete.has(id)) || new Set(ids).size !== ids.length) return;
      const { products, ...common } = release.directory;
      const wanted = new Set(ids);
      return { ...common, products: products.filter(p => wanted.has(p.id)).map(p => complete.get(p.id)!) };
    },
  });
}
