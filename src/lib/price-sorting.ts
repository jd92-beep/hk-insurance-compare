import type { Product } from "../types/insurance";
import type { PlanTierItem } from "../components/product/plan-parser.ts";
import { deriveKeyFacts, extractCertEntries, standardPremiumBasis } from "../components/product/vhis-utils.ts";
import { comparableTiers, scopePlanText } from "./plan-scope.ts";
import { isReferenceOnlyProduct, pendingIdentity, pendingPremium } from "./product-availability.ts";
import { premiumExamples } from "./premium-sample.ts";
import { hongKongDate } from "./calendar-date.ts";
import { bankTravelRates } from "./travel-plan-rows.ts";
import reviewedVhisExamples from "./generated/vhis-price-examples.json" with { type: "json" };

export interface FlatProductItem {
  key: string;
  product: Product;
  tier?: PlanTierItem;
  title: string;
  insurer: string;
  insurerZh: string;
  numericPrice: number | null; // null = unknown / quote only
  priceDisplay: string;
  isQuoteOnly: boolean;
  priceBasis?: string;
  priceSource?: string;
  priceCertificate?: string;
  pricePlanSource?: string;
  priceObservation?: { checked: string; scenario: string; conditions: string };
  priceSortNote?: string;
}

/** Parse only explicit period-labelled HKD examples. Ambiguous terms stay unranked. */
function parseAmountFromText(text: string): { amount: number; basis: string; note: string } | null {
  if (!text || /(?:只供|只限|僅供).{0,10}續保|續保專用|不接受新(?:單|投保)|優惠後|折扣後|推廣價|首年優惠|(?:優惠|推廣).{0,8}首年/.test(text)) return null;
  const money = String.raw`((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)(?![\d.萬億]|,\d{3})`;
  type Hit = { amount: number; index: number; age?: number; renewal: boolean; firstYear: boolean };
  const collect = (patterns: RegExp[]): Hit[] => {
    const hits: Hit[] = [];
    for (const pattern of patterns) for (const m of text.matchAll(pattern)) {
      const offset = m[0].search(/HK\$|HKD/i);
      const index = m.index! + offset;
      if (offset < 0 || hits.some(hit => hit.index === index)) continue;
      const prefix = text.slice(Math.max(0, m.index! - 25), m.index!);
      // Never rank an amount explicitly labelled as an optional rider or sum insured.
      if (/(?:附加契約|附約|另加|保障額|保額|自付費|墊底費)[^；;。\d]{0,12}$/.test(prefix)) continue;
      const age = prefix.match(/(?:^|[^\d])(\d{1,3})\s*歲\s*$/)?.[1];
      const amount = Number(m[1].replaceAll(",", ""));
      if (Number.isFinite(amount) && amount > 0) hits.push({ amount, index, age: age ? Number(age) : undefined, renewal: /續保\s*$/.test(prefix), firstYear: /首年\s*$/.test(prefix) });
    }
    return hits.sort((a,b) => a.index - b.index);
  };
  const annual = collect([
    new RegExp(String.raw`(?:年繳|年費|每年)(?:保費)?(?:最低至|低至|約|為)?\s*(?:HK\$|HKD)\s*${money}`, "gi"),
    new RegExp(String.raw`(?:HK\$|HKD)\s*${money}(?:\s*[-至–—]\s*(?:(?:HK\$|HKD)\s*)?[\d,.]+)?\s*[／/]\s*年`, "gi"),
    new RegExp(String.raw`(?:基本)?1年(?:期)?\s*(?:HK\$|HKD)\s*${money}`, "gi"),
  ]);
  let selected = annual.length === 1 ? annual[0] : undefined;
  // The site's explicit age-30 / age-60 snapshots are comparable only on the
  // named age-30 value. Never take an unlabelled second amount as that age.
  if (annual.length > 1 && annual.every(hit => hit.age !== undefined) &&
      annual.filter(hit => hit.age === 30).length === 1) selected = annual.find(hit => hit.age === 30);
  if (selected) {
    const term = selected.renewal ? "續保年繳" : selected.firstYear ? "首年年繳" : "年繳";
    return { amount: selected.amount, basis: `${term}例子`, note: `排序依據：${selected.age ? selected.age + "歲" : ""}${term} HK$${selected.amount.toLocaleString("en-HK", { maximumFractionDigits: 2 })}` };
  }
  if (annual.length) return null;
  const monthly = collect([
    new RegExp(String.raw`(?:月繳|每月)(?:保費)?(?:最低至|低至|約|為)?\s*(?:HK\$|HKD)\s*${money}`, "gi"),
    new RegExp(String.raw`(?:HK\$|HKD)\s*${money}\s*[／/]\s*月(?!繳)`, "gi"),
  ]);
  if (monthly.length !== 1) return null;
  return { amount: monthly[0].amount, basis: "月繳例子（不作年繳換算）", note: `排序依據：月繳 HK$${monthly[0].amount.toLocaleString("en-HK", { maximumFractionDigits: 2 })}` };
}

// The tier parser may separate a final, explicitly common qualification from
// the selected amount. Keep it visible alongside a sortable snapshot.
function withCommonPremiumConditions(scoped: string, range: string): string {
  const common = range.split(/[；;]/).map(part => part.trim())
    .filter(part => /^(?:適用條件|(?:所有|全部)計劃均適用)[：:]/.test(part));
  return [scoped, ...common.filter(part => !scoped.includes(part))].join("；");
}

/**
 * 萃取單一產品或其子計劃的基準年費。
 */
export function extractItemPrice(product: Product, tier?: PlanTierItem): {
  numericPrice: number | null;
  priceDisplay: string;
  isQuoteOnly: boolean;
  priceBasis?: string;
  priceSource?: string;
  priceCertificate?: string;
  pricePlanSource?: string;
  priceObservation?: { checked: string; scenario: string; conditions: string };
  priceSortNote?: string;
} {
  if (pendingIdentity(product)) return unconfirmed;
  if (isReferenceOnlyProduct(product)) return historical;
  if (pendingPremium(product)) return { ...unconfirmed, priceDisplay: "保費待核" };
  if (product.record_status !== "active") return {
    numericPrice: null, isQuoteOnly: true,
    priceDisplay: product.premium_range?.trim() || "未提供參考保費",
    priceBasis: "產品內容未核實，不作保費排序",
  };
  if (product.premium_available !== true) return product.quote_method === "adviser"
    ? { ...quoteOnly, priceDisplay: "需個別報價" } : quoteOnly;
  const range = product.premium_range ?? "";
  // This catalogue entry states a single shared scenario followed by two
  // named plan amounts. Require the complete reviewed structure: if it
  // changes, fail closed rather than assigning a rate to the wrong plan.
  if (product.id === "accident-fwd" && tier) {
    const match = range.normalize("NFKC").match(/^香港居民、職業類別1、原有保額HK\$500,000參考年費:標準計劃HK\$(\d+)、更心安計劃HK\$(\d+),非個人報價,另計徵費。$/);
    const index = tier.name === "標準計劃" ? 1 : tier.name === "更心安計劃" ? 2 : 0;
    if (match && index) return { numericPrice: Number(match[index]), priceDisplay: range, isQuoteOnly: false,
      priceBasis: "香港居民、職業類別1、原有保額HK$500,000參考年費" };
  }
  // Whole-contract two-year premium is not a one-year rate. Preserve both
  // the exact term and levy qualification on the corresponding plan cards.
  if (product.id === "domestic-helper-fwd" && tier) {
    const match = range.normalize("NFKC").match(/^一年保單:HK\$(\d+);兩年保單:兩年合共HK\$((?:\d{1,3}(?:,\d{3})+|\d+));適用條件:以上為未計徵費的基本保費。$/);
    if (match && tier.name === "一年保單") return {
      numericPrice: Number(match[1]), priceDisplay: `一年保單：HK$${match[1]}；未計徵費的基本保費。`,
      isQuoteOnly: false, priceBasis: "一年保單基本保費，未計徵費" };
    if (match && tier.name === "兩年保單") return {
      numericPrice: null, priceDisplay: `兩年保單：兩年合共HK$${match[2]}；未計徵費的基本保費，不作一年保費排序。`,
      isQuoteOnly: false };
  }
  // A reviewed example is bound to a specific active government certificate and
  // its verified PDF; never infer a basic rate from a rider or a range minimum.
  const reviewed = reviewedVhisExamples as Record<string, { cert: string; level: string; amount: number; sex: string; nonSmoker: boolean; effectiveDate: string | null; officialUrl: string; planDocUrl: string; period?: string; nearestBirthday?: boolean }>;
  const certs = extractCertEntries(product).filter(c => !c.renewalOnly);
  const cert = tier?.isVhis ? tier.code : !tier ? certs.find(c => c.kind === "standard" && reviewed[c.code])?.code ?? certs.find(c => reviewed[c.code])?.code : undefined;
  if (tier?.isVhis && tier.renewalOnly) return {
    numericPrice: null, priceDisplay: "只供現有保單續保；不作新單保費比較", isQuoteOnly: false };
  const example = cert ? reviewed[cert] : undefined;
  if (example) {
    const who = example.sex === "male" ? "男" : "不分性別";
    const ageBasis = example.nearestBirthday ? "最接近生日年齡" : "";
    const smoker = example.nonSmoker ? "・非吸煙者" : "";
    if (example.period === "monthly") return {
      numericPrice: null, isQuoteOnly: false, priceCertificate: example.cert, pricePlanSource: example.planDocUrl, priceSource: example.officialUrl,
      priceDisplay: `HK$${example.amount.toLocaleString("en-HK", { maximumFractionDigits: 2 })} /月（30歲${who}${smoker}；${example.level}；${example.cert}；未計徵費）`,
    };
    return { numericPrice: example.amount,
      priceDisplay: `HK$${example.amount.toLocaleString("en-HK", { maximumFractionDigits: 2 })} /年（${ageBasis}30歲${who}${smoker}・基本計劃；${example.level}；${example.cert}；${example.effectiveDate ? example.effectiveDate + "起" : "保費表未列生效日"}）`,
      isQuoteOnly: false, priceBasis: `自願醫保 ${ageBasis}30 歲港元年繳基本計劃例子`, priceCertificate: example.cert, pricePlanSource: example.planDocUrl, priceSource: example.officialUrl };
  }
  // When a reviewed series has no comparable rate for one tier, do not turn
  // another policy form's published premium into an immediate-quote claim.
  if ((tier?.isVhis && certs.some(c => reviewed[c.code])) ||
      (product.category === "medical" && !!product.plan_official_urls && (tier?.isVhis || !tier))) return {
    numericPrice: null, priceDisplay: "已公開保費；未有可比較基本計劃例子", isQuoteOnly: true };
  if (product.premium_example_basis) {
    // Never assign a series-wide illustration to another tier or turn its face
    // value into a price. Only the explicitly annual HKD premium is sortable.
    let display = range;
    if (tier && product.plan_tiers.length > 1) {
      const scoped = scopePlanText(range, tier, comparableTiers(product), "premium");
      if (!scoped || scoped.kind !== "tier") return quoteOnly;
      display = withCommonPremiumConditions(scoped.text, range);
      // For example an optional rider has a published tariff but does not
      // include the required underlying policy. Show it without ranking it.
      if (!product.premium_example_basis.includes(tier.name) || /附加契約|另付主約/.test(tier.name + display))
        return { numericPrice: null, priceDisplay: display, isQuoteOnly: false };
    }
    // VTop's quote page and brochure carry different editions. The new
    // edition date is a review boundary, not a proven customer rate switch.
    if (product.id === "topup-bupa-carepro" && product.premium_example_basis.includes("2026年1月版") &&
        hongKongDate() >= "2027-01-01") {
      return {
        numericPrice: null, isQuoteOnly: false,
        priceDisplay: display + "。兩版費表嘅適用日期未確定，暫不作價格排序。請向保柏確認。",
      };
    }
    // A one-year and two-year tariff names the whole term, not a
    // recurring instalment. Sort by the first term, never by the sum.
    const example = display.match(/年繳\s*HK\$((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)(?![\d.萬億]|,\d{3})/)
      ?? display.match(/(?:^|[：:])1年\s*HK\$([\d,]+(?:\.\d+)?)\s*[／/]2年\s*HK\$[\d,]+/);
    const amount = Number(example?.[1].replace(/,/g, ""));
    // These two range summaries identify the exact dated 30-year-old male,
    // non-smoker annual ZA trial; never attach another sample by amount alone.
    const zaTerm = (product.id === "life-za-insure" || product.id === "critical-illness-za-insure") && tier &&
      /^(?:1|5|10)年期$/.test(tier.name) &&
      /^年繳 HK\$[\d,]+\(30歲非吸煙男性,保額 HK\$1,000,000,直銷試算\)$/.test(display.normalize("NFKC"));
    const observations = zaTerm ? premiumExamples(product, tier.name).filter(sample =>
      sample.method === "official-calculator" && sample.currency === "HKD" &&
      sample.scenario.includes("年繳") && sample.scenario.includes("HK$1,000,000") &&
      sample.rows.some(row => row.tier === tier.name && row.plan === `${tier.name} · 男 · 非吸煙 · 年繳` && row.age30 === amount)) : [];
    const observation = observations.length === 1 ? observations[0] : undefined;
    return { numericPrice: Number.isFinite(amount) && amount > 0 ? amount : null,
      priceDisplay: display, isQuoteOnly: false, priceBasis: product.premium_example_basis,
      ...(observation ? { priceObservation: { checked: observation.checked, scenario: observation.scenario, conditions: observation.conditions } } : {}) };
  }

  // 若標註未收錄或必須向公司查詢
  const isExplicitUnknown =
    /未收錄|向保險公司查詢|向宏利索取報價|即時報價|請按產品.*索取報價/i.test(range) &&
    !/(?:HK\$|HKD|\$)\s*\d+/i.test(range);

  if (isExplicitUnknown) {
    return {
      numericPrice: null,
      priceDisplay: "需向保險公司查詢",
      isQuoteOnly: true,
    };
  }

  // A product-level minimum belongs to the product, not to each of its tiers.
  if (tier && product.plan_tiers.length > 1) {
    const scoped = scopePlanText(range, tier, comparableTiers(product), "premium");
    const parsed = scoped ? parseAmountFromText(scoped.text) : null;
    if (parsed && scoped) {
      const building = product.category === "home" && tier.name === "獨立樓宇";
      return { numericPrice: parsed.amount, priceDisplay: withCommonPremiumConditions(scoped.text, range),
        isQuoteOnly: false, priceBasis: building ? "獨立樓宇 · " + parsed.basis : parsed.basis,
        priceSortNote: building ? parsed.note + "；只保樓宇，唔係家居財物保費" : parsed.note };
    }
    if (scoped) return { numericPrice: null, priceDisplay: withCommonPremiumConditions(scoped.text, range) + "（期間或條件未能可靠比較，請查保費表）", isQuoteOnly: false };
    return quoteOnly;
  }

  // 檢查 deriveKeyFacts 中的 premium30
  const facts = deriveKeyFacts(product);
  if (facts.premium30 && facts.premium30.male) {
    const m = parseInt(facts.premium30.male.replace(/,/g, ""), 10);
    if (!isNaN(m) && m > 0) {
      const basis = standardPremiumBasis(extractCertEntries(product).find(c => c.kind === "standard")?.code);
      return {
        numericPrice: m,
        priceDisplay: `HK$${m.toLocaleString()} /年（30歲男${basis ? "・" + basis : ""}）`,
        isQuoteOnly: false,
      };
    }
  }

  // 解析整體 range
  const parsed = parseAmountFromText(range);
  if (parsed) {
    return {
      numericPrice: parsed.amount,
      priceDisplay: range,
      isQuoteOnly: false,
      priceBasis: parsed.basis,
      priceSortNote: parsed.note,
    };
  }

  // Preserve published text when no safe common period can be identified.
  if (range.trim()) return { numericPrice: null, priceDisplay: range + "（期間或條件未能可靠比較，請查保費表）", isQuoteOnly: false };
  return {
    numericPrice: null,
    priceDisplay: product.quote_method === "adviser" ? "需個別報價" : "需向保險公司查詢",
    isQuoteOnly: true,
  };
}

export interface FlattenPriceSortOptions {
  categoryId?: string;
  trip?: "single" | "annual" | "all";
}

/**
 * 檢查旅遊子計劃是否純屬「全年計劃」（不適用於單次旅程）
 */
export function isTravelTierPureAnnual(tier: PlanTierItem): boolean {
  const text = `${tier.name} ${tier.fullName || ""}`;
  const hasAnnual = /全年|annual|每年/i.test(text) || tier.name.endsWith("多程");
  const hasSingle = /單次|single|只限單次/i.test(text);
  return hasAnnual && !hasSingle;
}

/**
 * 檢查旅遊子計劃是否純屬「單次旅程」（不適用於全年計劃）
 */
export function isTravelTierPureSingle(tier: PlanTierItem): boolean {
  const text = `${tier.name} ${tier.fullName || ""}`;
  const hasSingle = /單次|single|只限單次/i.test(text);
  const hasAnnual = /全年|annual|每年/i.test(text) || tier.name.endsWith("多程");
  return hasSingle && !hasAnnual;
}

type TravelPrice = Pick<FlatProductItem, "numericPrice" | "priceDisplay" | "isQuoteOnly" | "priceBasis">;
const quoteOnly: TravelPrice = { numericPrice: null, priceDisplay: "需向保險公司查詢", isQuoteOnly: true };
const unconfirmed: TravelPrice = { numericPrice: null, priceDisplay: "產品身份待核", isQuoteOnly: true };
const historical: TravelPrice = { ...quoteOnly, priceDisplay: "歷史參考，非現行報價" };

function fromSnapshot(raw: string, basis: string, display: (formatted: string) => string): TravelPrice {
  const amount = Number(raw.replaceAll(",", ""));
  if (!Number.isFinite(amount) || amount <= 0) return quoteOnly;
  return { numericPrice: amount, priceDisplay: display(amount.toLocaleString("en-HK")), priceBasis: basis, isQuoteOnly: false };
}

// Named-tier samples in the snapshot. Each match includes the name, currency and
// amount in the same clause. Keep unlisted tiers (and removed prices) quote-only.
function tierSample(range: string, tier: PlanTierItem | undefined, annual: boolean): TravelPrice | undefined {
  const parts = range.split(/全年[：:]/);
  const section = annual ? parts[1] : parts[0];
  if (!section) return undefined;
  const fixedDays = section.match(/單次\s*(\d+)\s*[日天](?:旅程|個人)?參考保費/);
  const entries = [...section.matchAll(/(簡易|優越|綜合|尊尚|智選|郵輪)(?:計劃)?\s*(?:(\d+)日)?\s*(?:HK\$|HKD)\s*([\d,]+(?:\.\d+)?)/g)];
  if (!entries.length) return undefined;
  const name = tier?.name.replace(/[(（].*$/, "").trim().split(/\s+(?=[A-Za-z])/)[0].replace(/計劃$/, "");
  const samples = entries.filter(entry => !tier || name === entry[1]).map(entry => {
    if (annual) return fromSnapshot(entry[3], "全年", value => `全年：約 HK$${value} /年`);
    const days = entry[2] ?? fixedDays?.[1];
    if (!days) return quoteOnly;
    return fromSnapshot(entry[3], `${days} 日旅程`, value => fixedDays
      ? `單次（${days}日${/單次\s*\d+\s*[日天]個人參考保費/.test(section) ? "・個人" : ""}）：約 HK$${value}`
      : `單次：約 HK$${value} 起`);
  });
  // A product-wide starting price is only meaningful on a common trip basis.
  if (!samples.length || new Set(samples.map(sample => sample.priceBasis)).size !== 1) return quoteOnly;
  return samples.reduce((lowest, sample) => (sample.numericPrice ?? Infinity) < (lowest.numericPrice ?? Infinity) ? sample : lowest);
}

function explicitTravelTierPrice(product: Product, annual: boolean, tier?: PlanTierItem): TravelPrice | undefined {
  if (product.id === "travel-hsbc" || product.id === "travel-hang-seng") {
    const rates = bankTravelRates(product);
    if (!rates) return quoteOnly;
    // Different destinations are not interchangeable. Without a named tier
    // don't create a product-wide "from" figure by picking one of them.
    const rate = tier && rates.get(tier.name);
    return rate && rate.annual === annual
      ? { numericPrice: rate.amount, priceDisplay: rate.display, isQuoteOnly: false, priceBasis: rate.basis }
      : quoteOnly;
  }
  const tiers = comparableTiers(product);
  const candidates = tier ? [tier] : tiers;
  const samples: TravelPrice[] = [];
  for (const candidate of candidates) {
    const scoped = scopePlanText(product.premium_range, candidate, tiers, "premium");
    for (const clause of scoped?.text.split("；") ?? []) {
      if (!(annual ? /^(?:官方單張所列)?(?:個人)?全年/ : /^單次/).test(clause)) continue;
      const money = clause.match(/\bHK\$\s*([\d,]+(?:\.\d+)?)/i);
      if (!money) continue;
      const days = clause.match(/(\d+)\s*[天日]/)?.[1];
      // Do not select a family price as the minimum for an individual comparison.
      if (/家庭/.test(clause)) continue;
      if (/^(?:全年全球|單次\d+日亞洲)個人\s+HK\$/.test(clause)) {
        const basis = clause.slice(0, money.index).trim();
        samples.push(fromSnapshot(money[1], basis, value => `${basis}：HK$${value}`));
      } else if (annual) samples.push(fromSnapshot(money[1], "全年", () => clause));
      else if (days) samples.push(fromSnapshot(money[1], `${days} 日旅程`, () => clause));
    }
  }
  if (!samples.length || new Set(samples.map(sample => sample.priceBasis)).size !== 1) return undefined;
  return samples.reduce((lowest, sample) => (sample.numericPrice ?? Infinity) < (lowest.numericPrice ?? Infinity) ? sample : lowest);
}

export function extractTravelSinglePrice(product: Product, tier?: PlanTierItem): TravelPrice {
  if (pendingIdentity(product)) return unconfirmed;
  if (isReferenceOnlyProduct(product)) return historical;
  if (pendingPremium(product)) return { ...unconfirmed, priceDisplay: "保費待核" };
  if (product.record_status !== "active") return {
    numericPrice: null, isQuoteOnly: true,
    priceDisplay: product.premium_range?.trim() || "未提供參考保費",
    priceBasis: "產品內容未核實，不作保費排序",
  };
  if (product.premium_available !== true) return quoteOnly;
  const range = product.premium_range ?? "";
  if (tier && isTravelTierPureAnnual(tier)) return quoteOnly;
  const named = tierSample(range, tier, false) ?? explicitTravelTierPrice(product, false, tier);
  if (named) return named;
  if (tier && product.plan_tiers.length !== 1) return quoteOnly;
  const daily = range.match(/每日(?:約)?\s*(?:HK\$|HKD)\s*([\d,]+(?:\.\d+)?)/i)
    ?? range.match(/(?:HK\$|HKD)\s*([\d,]+(?:\.\d+)?)\s*(?:\/|每)日/i);
  if (daily) return fromSnapshot(daily[1], "每日", value => `單次：約 HK$${value}/日起`);
  const days = range.match(/單次旅程\s*(\d+)\s*[天日]\s*(?:HK\$|HKD)\s*([\d,]+(?:\.\d+)?)/i);
  if (days) return fromSnapshot(days[2], `${days[1]} 日旅程`, value => `單次（${days[1]}天）：約 HK$${value} 起`);
  const single = range.match(/單次(?:旅程)?(?:保費)?(低至|每程約|約)?\s*(?:HK\$|HKD)\s*([\d,]+(?:\.\d+)?)/i);
  if (single) return fromSnapshot(single[2], "每程（未列日數）", value => single[1] === "每程約" ? `單次：約 HK$${value}/程起` : `單次 HK$${value} 起`);
  return quoteOnly;
}

export function extractTravelAnnualPrice(product: Product, tier?: PlanTierItem): TravelPrice {
  if (pendingIdentity(product)) return unconfirmed;
  if (isReferenceOnlyProduct(product)) return historical;
  if (pendingPremium(product)) return { ...unconfirmed, priceDisplay: "保費待核" };
  if (product.record_status !== "active") return {
    numericPrice: null, isQuoteOnly: true,
    priceDisplay: product.premium_range?.trim() || "未提供參考保費",
    priceBasis: "產品內容未核實，不作保費排序",
  };
  if (tier && isTravelTierPureSingle(tier)) return { ...quoteOnly, priceDisplay: "只限單次旅程" };
  if (product.premium_available !== true) return quoteOnly;
  const range = product.premium_range ?? "";
  const named = tierSample(range, tier, true) ?? explicitTravelTierPrice(product, true, tier);
  if (named) return named;
  if (tier && product.plan_tiers.length !== 1) return quoteOnly;
  const annual = range.match(/全年(?:計劃|旅程|多次)?(?:每年)?(?:約)?\s*(?:HK\$|HKD)\s*([\d,]+(?:\.\d+)?)/i);
  return annual ? fromSnapshot(annual[1], "全年", value => `全年：約 HK$${value} /年`) : quoteOnly;
}

/**
 * 將產品清單平鋪分拆為獨立計劃卡片清單（用於價格排序時展現每一個獨立產品）。
 * 支援 categoryId === 'travel' 及 trip ('single' | 'annual' | 'all') 精確提取與子計劃篩選。
 */
export function flattenProductsForPriceSort(
  products: Product[],
  options?: FlattenPriceSortOptions
): FlatProductItem[] {
  const items: FlatProductItem[] = [];
  const isTravel = options?.categoryId === "travel";
  const trip = options?.trip ?? "all";

  for (const product of products) {
    const productIsTravel =
      isTravel || product.category === "travel";
    let tiers = comparableTiers(product);

    // 如果是旅遊保險且有單次/全年篩選，過濾不適用的子計劃
    if (productIsTravel) {
      if (trip === "single") {
        tiers = tiers.filter((t) => !isTravelTierPureAnnual(t));
      } else if (trip === "annual") {
        tiers = tiers.filter((t) => !isTravelTierPureSingle(t));
      }
    }

    if (productIsTravel) {
      const priceFor = trip === "annual" ? extractTravelAnnualPrice : extractTravelSinglePrice;
      const sample = trip === "all" ? quoteOnly : priceFor(product);
      // A general product starting price cannot be assigned to every named tier.
      // Show individual tier cards only when the snapshot names tier prices.
      const namedTiers = product.record_status === "active" && product.premium_available === true && trip !== "all" &&
        tiers.some(tier => tierSample(product.premium_range, tier, trip === "annual")?.numericPrice != null ||
          explicitTravelTierPrice(product, trip === "annual", tier)?.numericPrice != null);
      if (namedTiers && tiers.length) {
        for (const tier of tiers) {
          items.push({ key: product.id + "-" + tier.id, product, tier, title: tier.name,
            insurer: product.insurer, insurerZh: product.insurer_zh, ...priceFor(product, tier) });
        }
      } else {
        items.push({ key: product.id, product, title: product.product_name_zh || product.product_name,
          insurer: product.insurer, insurerZh: product.insurer_zh, ...sample });
      }
      continue;
    }

    // 如果該產品有多個具名子計劃（例如 AIA 尊耀、標準等，或 AXA 智尊守慧、守慧等）
    if (tiers.length > 1) {
      if (tiers.every(tier => extractItemPrice(product, tier).isQuoteOnly)) {
        items.push({ key: product.id, product, title: product.product_name_zh || product.product_name,
          insurer: product.insurer, insurerZh: product.insurer_zh, ...extractItemPrice(product), priceBasis: extractItemPrice(product).priceBasis ?? product.premium_example_basis });
        continue;
      }
      for (const tier of tiers) {
        const pricing = extractItemPrice(product, tier);
        items.push({
          key: `${product.id}-${tier.id}`,
          product,
          tier,
          title: `${tier.name}${tier.code && !tier.name.includes(tier.code) ? ` (${tier.code})` : ""}`,
          insurer: product.insurer,
          insurerZh: product.insurer_zh,
          numericPrice: pricing.numericPrice,
          priceDisplay: pricing.priceDisplay,
          isQuoteOnly: pricing.isQuoteOnly,
          priceBasis: pricing.priceBasis,
          priceSource: pricing.priceSource,
          priceCertificate: pricing.priceCertificate,
          pricePlanSource: pricing.pricePlanSource,
          priceObservation: pricing.priceObservation,
          priceSortNote: pricing.priceSortNote,
        });
      }
    } else {
      // A single plan can use the product summary without a separate focused card.
      const pricing = extractItemPrice(product);
      items.push({
        key: product.id,
        product,
        title: product.product_name_zh || product.product_name,
        insurer: product.insurer,
        insurerZh: product.insurer_zh,
        numericPrice: pricing.numericPrice,
        priceDisplay: pricing.priceDisplay,
        priceBasis: pricing.priceBasis ?? product.premium_example_basis,
        priceSource: pricing.priceSource,
        priceCertificate: pricing.priceCertificate,
        pricePlanSource: pricing.pricePlanSource,
        priceObservation: pricing.priceObservation,
        priceSortNote: pricing.priceSortNote,
        isQuoteOnly: pricing.isQuoteOnly,
      });
    }
  }

  return items;
}

/**
 * 對平鋪後的卡片進行價格排序：
 * - price-asc：有金額從小到大，unknown 排在最後
 * - price-desc：有金額從大到小，unknown 排在最後
 */
export function sortFlatProductsByPrice(
  items: FlatProductItem[],
  direction: "asc" | "desc"
): FlatProductItem[] {
  return [...items].sort((a, b) => {
    // 兩者皆為 unknown
    if (a.numericPrice === null && b.numericPrice === null) {
      return a.insurer.localeCompare(b.insurer);
    }
    // a 為 unknown -> 排後面
    if (a.numericPrice === null) return 1;
    // b 為 unknown -> 排後面
    if (b.numericPrice === null) return -1;

    // 兩者皆有數值
    return direction === "asc"
      ? a.numericPrice - b.numericPrice
      : b.numericPrice - a.numericPrice;
  });
}
