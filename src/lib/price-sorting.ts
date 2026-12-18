import type { Product } from "../types/insurance";
import type { PlanTierItem } from "../components/product/plan-parser.ts";
import { deriveKeyFacts, extractCertEntries, standardPremiumBasis } from "../components/product/vhis-utils.ts";
import { comparableTiers, scopePlanText } from "./plan-scope.ts";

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
}

/**
 * 嘗試由字串中提取金額並按單位（月/日/年）換算為基準年費數值。
 */
function parseAmountFromText(text: string): { amount: number; display: string } | null {
  if (!text) return null;

  // 1. 匹配月繳模式，如「HK$1,504/月」或「約HK$138/月」
  const monthMatch = text.match(/(?:HK\$|HKD)\s*([\d,]+(?:\.\d+)?)\s*(?:[／/]|每)\s*月/i);
  if (monthMatch) {
    const val = parseFloat(monthMatch[1].replace(/,/g, ""));
    if (!isNaN(val) && val > 0) {
      return {
        amount: Math.round(val * 12),
        display: `約 HK$${Math.round(val * 12).toLocaleString()} /年（HK$${val.toLocaleString()}/月）`,
      };
    }
  }

  // 2. 匹配日繳模式，如「HKD 9/日起」或「每日約 HK$28 起」
  const dayMatch = text.match(/(?:HK\$|HKD)\s*([\d,]+(?:\.\d+)?)\s*(?:[／/]|每)\s*日/i);
  if (dayMatch) {
    const val = parseFloat(dayMatch[1].replace(/,/g, ""));
    if (!isNaN(val) && val > 0) {
      return {
        amount: Math.round(val * 365),
        display: `約 HK$${Math.round(val * 365).toLocaleString()} /年（約HK$${val}/日）`,
      };
    }
  }

  // 3. 匹配年繳模式，如「年繳保費（30歲）：男性約 HK$2,153」
  const yearMatch = text.match(/(?:HK\$|HKD)\s*([\d,]+(?:\.\d+)?)(?:\s*[-至–]\s*(?:HK\$|HKD|\$)?[\d,.]+)?\s*[／/]年/i)
    ?? text.match(/(?:年繳|每年|1年期?)(?:保費)?(?:最低至|低至|約|為)?\s*(?:HK\$|HKD)\s*([\d,]+(?:\.\d+)?)(?![\d,.萬億])/i);
  if (yearMatch) {
    const val = parseFloat(yearMatch[1].replace(/,/g, ""));
    if (!isNaN(val) && val > 0) {
      return {
        amount: Math.round(val),
        display: `約 HK$${Math.round(val).toLocaleString()} /年`,
      };
    }
  }

  return null;
}

/**
 * 萃取單一產品或其子計劃的基準年費。
 */
export function extractItemPrice(product: Product, tier?: PlanTierItem): {
  numericPrice: number | null;
  priceDisplay: string;
  isQuoteOnly: boolean;
} {
  if (product.premium_available !== true) return quoteOnly;
  const range = product.premium_range ?? "";

  // 若標註未收錄或必須向公司查詢
  const isExplicitUnknown =
    /未收錄|向保險公司查詢|向宏利索取報價|即時報價|請按產品.*索取報價/i.test(range) &&
    !/(?:HK\$|HKD|\$)\s*\d+/i.test(range);

  if (isExplicitUnknown) {
    return {
      numericPrice: null,
      priceDisplay: "需往官網即時報價",
      isQuoteOnly: true,
    };
  }

  // A product-level minimum belongs to the product, not to each of its tiers.
  if (tier && product.plan_tiers.length > 1) {
    const scoped = scopePlanText(range, tier, comparableTiers(product), "premium");
    const parsed = scoped ? parseAmountFromText(scoped.text) : null;
    if (parsed) return { numericPrice: parsed.amount, priceDisplay: parsed.display, isQuoteOnly: false };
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
      priceDisplay: parsed.display,
      isQuoteOnly: false,
    };
  }

  // 兜底為 quote only
  return {
    numericPrice: null,
    priceDisplay: "需往官網即時報價",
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
  const hasAnnual = /全年|annual|每年/i.test(text);
  const hasSingle = /單次|single|只限單次/i.test(text);
  return hasAnnual && !hasSingle;
}

/**
 * 檢查旅遊子計劃是否純屬「單次旅程」（不適用於全年計劃）
 */
export function isTravelTierPureSingle(tier: PlanTierItem): boolean {
  const text = `${tier.name} ${tier.fullName || ""}`;
  const hasSingle = /單次|single|只限單次/i.test(text);
  const hasAnnual = /全年|annual|每年/i.test(text);
  return hasSingle && !hasAnnual;
}

type TravelPrice = Pick<FlatProductItem, "numericPrice" | "priceDisplay" | "isQuoteOnly" | "priceBasis">;
const quoteOnly: TravelPrice = { numericPrice: null, priceDisplay: "需往官網即時報價", isQuoteOnly: true };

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
      ? `單次（${days}日）：約 HK$${value}`
      : `單次：約 HK$${value} 起`);
  });
  // A product-wide starting price is only meaningful on a common trip basis.
  if (!samples.length || new Set(samples.map(sample => sample.priceBasis)).size !== 1) return quoteOnly;
  return samples.reduce((lowest, sample) => (sample.numericPrice ?? Infinity) < (lowest.numericPrice ?? Infinity) ? sample : lowest);
}

function explicitTravelTierPrice(product: Product, annual: boolean, tier?: PlanTierItem): TravelPrice | undefined {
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
      if (annual) samples.push(fromSnapshot(money[1], "全年", value => `全年：約 HK$${value} /年`));
      else if (days) samples.push(fromSnapshot(money[1], `${days} 日旅程`, value => `單次（${days}日）：約 HK$${value}`));
    }
  }
  if (!samples.length || new Set(samples.map(sample => sample.priceBasis)).size !== 1) return undefined;
  return samples.reduce((lowest, sample) => (sample.numericPrice ?? Infinity) < (lowest.numericPrice ?? Infinity) ? sample : lowest);
}

export function extractTravelSinglePrice(product: Product, tier?: PlanTierItem): TravelPrice {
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
      const namedTiers = product.premium_available === true && trip !== "all" &&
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
          insurer: product.insurer, insurerZh: product.insurer_zh, ...extractItemPrice(product) });
        continue;
      }
      for (const tier of tiers) {
        const pricing = extractItemPrice(product, tier);
        items.push({
          key: `${product.id}-${tier.id}`,
          product,
          tier,
          title: `${tier.name}${tier.code ? ` (${tier.code})` : ""}`,
          insurer: product.insurer,
          insurerZh: product.insurer_zh,
          numericPrice: pricing.numericPrice,
          priceDisplay: pricing.priceDisplay,
          isQuoteOnly: pricing.isQuoteOnly,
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
