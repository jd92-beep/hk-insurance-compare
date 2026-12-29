export interface CoverageItem {
  item: string;
  limit: string;
  source_url?: string;
  document_name?: string;
  page?: number | null;
  quote?: string;
  /** Item-level review only; not certification of the whole policy. */
  reviewed_at?: string;
  review_scope?: string;
}

/** 單條資料引文：claim 嚟自邊份官方文件、邊頁、邊句原文 */
export interface Citation {
  /** 對應產品欄位：premium_range | premium_notes | coverage | key_terms | exclusions | ... */
  claim_field: string;
  /** 本站展示嘅資料摘要（用嚟對應頁面 section） */
  claim_summary: string;
  /** 官方文件名稱 */
  document: string;
  /** 文件頁碼；null = 嚟自官方網頁（無頁碼） */
  page: number | null;
  /** 官方文件原文句子 */
  quote: string;
  /** 官方文件／網頁 URL */
  url: string;
}

/** A dated, reproducible observation, not a tariff for price sorting. No personal data. */
export interface PremiumSample {
  /** Inclusive HK end date for a displayed group offer. Not a per-person price. */
  groupOfferUntil?: string;
  /** The observed calculator result includes a dated offer. Never carry it into a later quote. */
  trialOffer?: {
    validUntil: string;
    source: string;
    deadlineType?: "promotion";
    /** One specific offer in a PDF that may contain several different periods. */
    evidence?: string;
  };
  /** Discounted calculator result or listed price without a confirmed offer window. Product page history only. */
  observationOnly?: true;
  /** A worked example in a brochure, not a general premium schedule. */
  illustration?: true;
  method: "official-calculator" | "published-table" | "form-default" | "official-display";
  checked: string;
  source: string;
  scenario: string;
  conditions: string;
  currency: "HKD" | "USD";
  rows: Array<{
    plan: string;
    /** Exact selector name when the plan label also describes an option. */
    tier?: string;
    /** A verified extra duration/household in the rate grid, not a headline comparison price. */
    tariffOnly?: true;
    /** Discounted cell next to an undiscounted price in the same printed table. */
    tableOffer?: { validUntil: string; source: string };
    /** When a variant uses its own official quotation page. */
    source?: string;
    /** Reviewed PDF rows, keyed by the evidence version rather than a mutable array index. */
    evidence?: Partial<Record<"age30" | "age55" | "age59" | "age60" | "noAge", string>>;
    age30?: number;
    /** Used for the last new-business age where a 60-year-old cannot apply. */
    age55?: number;
    age59?: number;
    age60?: number;
    /** Form did not ask age. Never duplicate this into the age columns. */
    noAge?: number;
  }>;
}

export interface Product {
  id: string;
  category: string;
  insurer: string;
  insurer_zh: string;
  product_name: string;
  product_name_zh: string;
  plan_tiers: string[];
  coverage: CoverageItem[];
  premium_range: string;
  premium_available: boolean;
  /** One explicitly scoped illustration; not a starting price or a personal quote. */
  premium_example_basis?: string;
  premium_sample?: PremiumSample;
  /** Additional official quotes with their own channel, assumptions and date. */
  premium_trials?: PremiumSample[];
  /** Product/adviser contact page, not an instant online quotation engine. */
  quote_method?: "adviser";
  premium_notes: string;
  key_terms: string[];
  exclusions: string[];
  source_urls: string[];
  documents_found: string[];
  /** 逐條資料出處引文（頁尾「資料出處」section） */
  citations?: Citation[];
  /** 旅遊保險：旅程類型（單次 / 全年多次 / 兩者皆有） */
  trip_type?: "single" | "annual" | "both";
  /** 旅遊保險：覆蓋範圍（亞洲短途 / 全球通用 / 大灣區） */
  destination_scope?: ("asia" | "worldwide" | "gba")[];
  /** 產品推廣折扣優惠與優惠碼 */
  promo?: ProductPromo;
  /** Legacy snapshot amount; not a verified quote and must not drive display/ranking. */
  original_price?: number;
  /** Legacy snapshot amount; no verified quote basis. */
  discounted_price?: number;
  /** Candidate official destination; not proof of current availability. */
  official_buy_url?: string;
  /** Explicit product destinations by certificate root or exact non-VHIS tier name. */
  plan_official_urls?: Record<string, string>;
  /**
   * Optional site-record lifecycle. Absent = unknown — not proof the product
   * is currently on sale or that any document was re-verified.
   */
  /** Explicit partial-review limitations; never a blanket freshness badge. */
  review_notes?: string[];
  /** No identified Hong Kong policy. Not evidence of either sale or withdrawal. */
  identity_unconfirmed?: boolean;
  /** Only servicing/claims procedures verified; not new-business terms or a quote. */
  service_only?: boolean;
  /** Editorial scope note. Not a policy quotation or a sale confirmation. */
  note?: string;
  show_scope_note?: boolean;
  /** Old, incorrectly classified record; never another policy or quote. */
  canonical_product_id?: string;
  record_status?: "active" | "unverified" | "discontinued" | "archived";
  last_verified_at?: string | null;
  source_document_version?: string | null;
}

export interface ProductPromo {
  tag: string;
  /** Campaign evidence is separate from policy/benefit verification. Dates use HK calendar days. */
  valid_from?: string;
  valid_until?: string;
  reviewed_at?: string;
  source_url?: string;
  conditions?: string;
  code?: string | null;
  discount?: string;
  note?: string;
  original_price?: number;
  discounted_price?: number;
  buy_url?: string;
}

export interface Category {
  id: string;
  name_zh: string;
  count: number;
  insurers_with_premium: number;
}

/** 由產品資料衍生嘅保險公司條目 */
export interface Insurer {
  /** 拉丁名（用作錨點 id，例如 "AXA"） */
  name: string;
  name_zh: string;
  productCount: number;
  /** 有公開保費嘅產品數 */
  premiumCount: number;
  categories: string[];
}

export interface InsuranceData {
  generated_at: string;
  categories: Category[];
  products: Product[];
}
