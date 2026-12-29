import type { PremiumSample, Product } from "../types/insurance";
import { calendarDate, hongKongDate, pastOrToday } from "./calendar-date.ts";
import { hideUnavailablePremium, isReferenceOnlyProduct } from "./product-availability.ts";

const AGE_COLUMNS = ["age30", "age55", "age59", "age60"] as const;
export type SampleColumn = typeof AGE_COLUMNS[number] | "noAge";

function isSampleColumn(key: string): key is SampleColumn {
  return key === "noAge" || AGE_COLUMNS.some(age => key === age);
}

/** Keep the website and downloaded comparison on the actual observed ages. */
export function sampleColumns(sample: PremiumSample): SampleColumn[] {
  if (sample.rows[0]?.noAge !== undefined) return ["noAge"];
  return AGE_COLUMNS.filter(key => sample.rows.some(row => row[key] !== undefined));
}

function positiveMoney(n: unknown): n is number {
  return typeof n === "number" && n > 0 && Number.isSafeInteger(Math.round(n * 100)) && Math.round(n * 100) / 100 === n;
}

const nonempty = (s: unknown): s is string => typeof s === "string" && !!s.trim();

function officialSource(value: unknown, sources: string[]) {
  if (!nonempty(value) || !sources.includes(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch { return false; }
}

export function validPremiumSample(value: unknown, sources: string[]): value is PremiumSample {
  if (!value || typeof value !== "object") return false;
  const s = value as PremiumSample;
  if ((s.illustration !== undefined && (s.illustration !== true || s.method !== "published-table")) ||
    !calendarDate(s.checked) || !nonempty(s.scenario) || !nonempty(s.conditions) ||
    !["official-calculator", "published-table", "form-default", "official-display"].includes(s.method) ||
    !["HKD", "USD"].includes(s.currency) || !officialSource(s.source, sources) ||
    !Array.isArray(s.rows) || !s.rows.length) return false;
  if (s.observationOnly !== undefined &&
      (s.observationOnly !== true || !["official-calculator", "official-display"].includes(s.method) ||
       s.trialOffer !== undefined || s.groupOfferUntil !== undefined)) return false;
  if (s.trialOffer !== undefined &&
      (!s.trialOffer || s.method !== "official-calculator" || !calendarDate(s.trialOffer.validUntil) ||
       (s.trialOffer.deadlineType !== undefined && s.trialOffer.deadlineType !== "promotion") ||
       (s.trialOffer.evidence !== undefined && (typeof s.trialOffer.evidence !== "string" ||
         !/^[a-f0-9]{1,16}$/.test(s.trialOffer.evidence))) ||
       s.trialOffer.validUntil < s.checked || !officialSource(s.trialOffer.source, sources))) return false;
  if (s.groupOfferUntil !== undefined &&
      (s.method !== "official-display" || !calendarDate(s.groupOfferUntil) || s.groupOfferUntil < s.checked ||
       !s.rows.every(r => r && nonempty(r.tier)))) return false;
  return s.rows.every(r => r && nonempty(r.plan) && (r.tier === undefined || nonempty(r.tier)) &&
    (r.source === undefined || officialSource(r.source, sources)) &&
    (r.tableOffer === undefined || (s.method === "published-table" && !s.illustration && !r.tariffOnly &&
      !!r.tableOffer && !!r.evidence?.noAge && r.noAge !== undefined && nonempty(r.tier) &&
      !!calendarDate(r.tableOffer.validUntil) && r.tableOffer.validUntil >= s.checked &&
      officialSource(r.tableOffer.source, sources))) &&
    (r.tariffOnly === undefined || (r.tariffOnly === true && s.method === "published-table" && nonempty(r.tier) && r.noAge !== undefined && !!r.evidence?.noAge)) &&
    (r.evidence === undefined || (s.method === "published-table" && !!r.evidence &&
      typeof r.evidence === "object" && !Array.isArray(r.evidence) &&
      Object.entries(r.evidence).every(([key, ref]) =>
        isSampleColumn(key) &&
        r[key] !== undefined && typeof ref === "string" && /^[a-f0-9]{1,16}$/.test(ref)))) &&
    ((s.method !== "form-default" && s.method !== "official-display") || r.noAge !== undefined) &&
    Object.keys(r).every(key => !/^age\d+$/.test(key) || isSampleColumn(key)) &&
    (r.noAge !== undefined
      ? positiveMoney(r.noAge) && AGE_COLUMNS.every(key => r[key] === undefined)
      : AGE_COLUMNS.some(key => r[key] !== undefined) &&
        AGE_COLUMNS.every(key => r[key] === undefined || positiveMoney(r[key])))) &&
    new Set(s.rows.map(r => r.plan)).size === s.rows.length &&
    s.rows.every(r => (r.noAge === undefined) === (s.rows[0].noAge === undefined));
}

function selectSample(product: Product, sample: PremiumSample | undefined, tier?: string, now = new Date(), history = false): PremiumSample | null {
  if (!sample || !!sample.observationOnly !== history || product.record_status !== "active" || hideUnavailablePremium(product) || isReferenceOnlyProduct(product) || !pastOrToday(sample.checked, now) ||
    (sample.groupOfferUntil !== undefined && hongKongDate(now) > sample.groupOfferUntil) ||
    !validPremiumSample(sample, product.source_urls) ||
    (sample.trialOffer && hongKongDate(now) > sample.trialOffer.validUntil)) return null;
  const day = hongKongDate(now);
  const rows = sample.rows.filter(r => (!tier || (r.tier ?? r.plan) === tier) &&
    (!r.tableOffer || day <= r.tableOffer.validUntil));
  if (!rows.length) return null;
  const source = rows.every(r => r.source === rows[0].source) ? rows[0].source ?? sample.source : sample.source;
  return { ...sample, source, rows };
}

export function premiumSample(product: Product, tier?: string, now?: Date): PremiumSample | null {
  return selectSample(product, product.premium_sample, tier, now);
}

// Never fold quotes from another channel into the base tariff or its sorting keys.
export function premiumExamples(product: Product, tier?: string, now?: Date): PremiumSample[] {
  const trials = Array.isArray(product.premium_trials) ? product.premium_trials : [];
  return [premiumSample(product, tier, now), ...trials.map(t =>
    t?.method === "official-calculator" ? selectSample(product, t, tier, now) : null
  )].filter((s): s is PremiumSample => s !== null);
}

/** Only the product page may show these observations. The sole price on a
 * landing page can itself be an offer with no independently dated tariff. */
export function historicalTrials(product: Product, tier?: string, now?: Date): PremiumSample[] {
  const trials = Array.isArray(product.premium_trials) ? product.premium_trials : [];
  return [product.premium_sample, ...trials].map(t => selectSample(product, t, tier, now, true))
    .filter((s): s is PremiumSample => s !== null);
}

export function sampleTitle(s: PremiumSample) {
  if (s.observationOnly && s.method === "official-display") return "歷史網頁標價（優惠期限未確認）";
  if (s.observationOnly) return "歷史試算（優惠期限未確認）";
  if (s.groupOfferUntil) return "官網多人優惠例子（全單總額）";
  if (s.illustration) return "官方小冊子保費個案";
  if (s.method === "official-display") return "官網標示保費";
  if (s.method === "form-default") return "官網預設保費";
  return s.method === "official-calculator" ? "官網試算例子" : "公開保費表例子";
}

/** Presentation only: the observation date is not a coverage or tariff date. */
export function sampleTimeContext(s: PremiumSample) {
  if (s.observationOnly && s.method === "official-display") return "只反映查核日官網列出嘅金額，唔係個人報價，亦唔計入比較或排序。";
  if (s.observationOnly) return "只反映香港時間查核日嘅實測結果，唔係現行報價，亦唔計入比較或排序。";
  if (s.trialOffer?.deadlineType === "promotion") {
    return `香港時間查核日試算快照，已計當時適用嘅優惠。官網列出優惠期至 ${s.trialOffer.validUntil}；適用資格、投保及生效要求以優惠條款為準。如行程或生效日期已過，請重新試算。`;
  }
  if (s.trialOffer) return `香港時間查核日試算快照，已計首年優惠。須於 ${s.trialOffer.validUntil} 或之前成功投保及生效，並符合優惠條件。`;
  if (s.groupOfferUntil) return `優惠至 ${s.groupOfferUntil}（香港時間）。金額按所列組合計，並非每人保費或即時報價。`;
  if (s.illustration) return "香港時間查核日唔等於個案投保日期；請核對小冊子個案條件。";
  if (s.method === "published-table") return "香港時間查核日唔等於費表生效日期；請核對適用版本。";
  if (s.method === "official-display") return "金額為香港時間查核日官網顯示例子，現時金額及條件可能不同。";
  if (s.method === "form-default") return "金額為香港時間查核日的官網預設值，並非個人報價。";
  return "金額為香港時間查核日試算快照；如列出的行程或生效日期已過，請按目前日期重新核對。";
}
export function sampleAmount(s: PremiumSample, amount?: number) {
  if (amount === undefined) return "未取得";
  return (s.currency === "HKD" ? "HK$" : "US$") + amount.toLocaleString("en-US", {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2, maximumFractionDigits: 2,
  });
}
