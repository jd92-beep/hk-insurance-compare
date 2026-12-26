import { snapshotDate } from "./calendar-date.ts";
import { validPremiumSample } from "./premium-sample.ts";
import type { InsuranceData, Product, CoverageItem, Citation } from "../types/insurance";
const record=(v: unknown): v is Record<string,unknown> => !!v && typeof v === "object" && !Array.isArray(v);
/** Missing evidence stays missing; present malformed evidence is an input error. */
function evidenceText(value: unknown, path: string): string | undefined {
  if (value === null || value === undefined) return undefined;
  if (typeof value !== "string") throw Error(`來源欄位 ${path} 必須是文字。`);
  return value;
}
function evidencePage(value: unknown, path: string): number | null {
  if (value === null || value === undefined) return null;
  const page = typeof value === "string" && /^[1-9]\d*$/.test(value) ? Number(value) : value;
  if (typeof page !== "number" || !Number.isSafeInteger(page) || page < 1 || page > 100000) {
    throw Error(`來源欄位 ${path} 必須是正整數頁碼，未提供時請用 null。`);
  }
  return page;
}
function optionalLifecycle(value: unknown, path: string): string | undefined {
  if (value === null || value === undefined) return undefined;
  if (typeof value !== "string") throw Error(`生命週期欄位 ${path} 必須是文字。`);
  return value;
}
/** Validate the public snapshot before any component consumes it; never invent coverage. */
export function parseInsuranceData(value: unknown, directory?: ReadonlyArray<Pick<Product,
  "id" | "insurer" | "canonical_product_id" | "record_status">>): InsuranceData {
  if(!record(value)||!Array.isArray(value.products)||!Array.isArray(value.categories))throw Error("資料格式不正確，未能顯示保險產品。");
  const ids=new Set<string>(), categories=new Set<string>();
  for(const c of value.categories){
    if(!record(c)||typeof c.id!=="string"||typeof c.name_zh!=="string"||!c.id||categories.has(c.id))throw Error("類別資料缺失或重複。");
    categories.add(c.id);
  }
  const products: Product[]=value.products.map((p: unknown)=>{
    if(!record(p))throw Error("產品資料格式不正確。");
    for(const key of ["id","category","insurer","insurer_zh","product_name","product_name_zh","premium_range","premium_notes"])
      if(typeof p[key]!=="string")throw Error(`產品欄位 ${key} 格式不正確。`);
    if(!p.id||ids.has(p.id as string))throw Error("產品 ID 缺失或重複。");ids.add(p.id as string);
    if(!categories.has(p.category as string))throw Error("產品指向不存在的類別。");
    for(const key of ["plan_tiers","key_terms","exclusions","source_urls","documents_found"])
      if(!Array.isArray(p[key])||!(p[key] as unknown[]).every(v=>typeof v==="string"))throw Error(`產品欄位 ${key} 格式不正確。`);
    if(!Array.isArray(p.coverage)||!p.coverage.every(c=>record(c)&&typeof c.item==="string"&&typeof c.limit==="string"))throw Error("保障項目格式不正確。");
    if(p.citations!==undefined&&(!Array.isArray(p.citations)||!p.citations.every(record)))throw Error("引用資料格式不正確。");
    const coverage: CoverageItem[] = (p.coverage as Record<string, unknown>[]).map((c, index) => {
      const path = `${p.id}.coverage[${index}]`;
      return {
        ...c, item: c.item as string, limit: c.limit as string,
        source_url: evidenceText(c.source_url, `${path}.source_url`),
        document_name: evidenceText(c.document_name, `${path}.document_name`),
        quote: evidenceText(c.quote, `${path}.quote`),
        page: evidencePage(c.page, `${path}.page`),
      };
    });
    const citations: Citation[] | undefined = (p.citations as Record<string,unknown>[] | undefined)?.map((c, index) => {
      const path = `${p.id}.citations[${index}]`;
      return {
        ...c,
        claim_field: evidenceText(c.claim_field, `${path}.claim_field`) ?? "",
        claim_summary: evidenceText(c.claim_summary, `${path}.claim_summary`) ?? "",
        document: evidenceText(c.document, `${path}.document`) ?? "",
        quote: evidenceText(c.quote, `${path}.quote`) ?? "",
        url: evidenceText(c.url, `${path}.url`) ?? "",
        page: evidencePage(c.page, `${path}.page`),
      };
    });
    if (p.premium_sample !== undefined && !validPremiumSample(p.premium_sample, p.source_urls as string[])) {
      throw Error("保費例子嘅條件、來源或金額格式不正確。");
    }
    if (p.premium_trials !== undefined && (!p.premium_sample || !Array.isArray(p.premium_trials) ||
      !p.premium_trials.every(t => t?.method === "official-calculator" && validPremiumSample(t, p.source_urls as string[])))) {
      throw Error("其他渠道試算須有獨立日期、來源、條件同保費。");
    }
    if (p.review_notes !== undefined && (!Array.isArray(p.review_notes) || !p.review_notes.every(n => typeof n === "string"))) throw Error("覆核說明格式不正確。");
    if (p.premium_example_basis !== undefined && (typeof p.premium_example_basis !== "string" || !p.premium_example_basis.trim())) throw Error("保費例子的適用條件格式不正確。");
    if (p.promo !== undefined && p.promo !== null) {
      if (!record(p.promo)) throw Error("優惠 promo 格式不正確。");
      for (const key of ["tag", "code", "discount", "note", "buy_url", "valid_from", "valid_until", "reviewed_at", "source_url", "conditions"]) {
        if (p.promo[key] !== undefined && p.promo[key] !== null && typeof p.promo[key] !== "string") throw Error(`優惠 promo.${key} 必須是文字。`);
      }
      for (const key of ["original_price", "discounted_price"]) {
        if (p.promo[key] !== undefined && (typeof p.promo[key] !== "number" || !Number.isFinite(p.promo[key]) || p.promo[key] < 0)) throw Error(`優惠 promo.${key} 格式不正確。`);
      }
    }
    for (const field of ["service_only", "identity_unconfirmed"] as const) {
      if (p[field] !== undefined && typeof p[field] !== "boolean") throw Error(`${p.id}.${field} 必須為布林值。`);
    }
    const record_status = optionalLifecycle(p.record_status, `${p.id}.record_status`);
    const last_verified_at = optionalLifecycle(p.last_verified_at, `${p.id}.last_verified_at`);
    const source_document_version = optionalLifecycle(p.source_document_version, `${p.id}.source_document_version`);
    return {
      ...p, coverage, citations,
      premium_available:p.premium_available===true,
      record_status,
      last_verified_at: last_verified_at ?? null,
      source_document_version: source_document_version ?? null,
    } as unknown as Product;
  });
  for (const p of products) {
    if (p.canonical_product_id === undefined) continue;
    // A corrected duplicate may link across categories (and therefore packs).
    const dest = (directory ?? products).find(x => x.id === p.canonical_product_id);
    if (p.record_status !== "archived" || p.premium_available || !dest ||
        dest.insurer !== p.insurer || dest.canonical_product_id || dest.record_status === "archived") {
      throw Error("舊分類必須連至同一保險公司的正確產品。");
    }
  }
  return {
    generated_at: snapshotDate(value.generated_at) ?? "未提供",
    products,
    categories: value.categories.map(c=>({id:c.id,name_zh:c.name_zh,count:products.filter(p=>p.category===c.id).length,
      insurers_with_premium:new Set(products.filter(p=>p.category===c.id&&p.premium_available).map(p=>p.insurer)).size})),
  };
}
export function safeFragment(hash: string): string { try{return decodeURIComponent(hash.replace(/^#/,""));}catch{return "";} }
