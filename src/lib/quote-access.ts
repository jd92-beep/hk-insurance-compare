/**
 * Access caveats for the exact destinations reviewed in R2, not a claim that
 * an insurer or product is unavailable. To add a case, bind both product ID
 * and exact normalized HTTPS URL to a dated, product-specific test in
 * tests/quote-access.test.mjs; reassess when the destination changes.
 */
const accessLabels: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  "life-blue": {
    "https://www.blue.com.hk/en/wecare-term-life-protection-plan-3": "官方產品頁（曾受存取限制）",
  },
  "critical-illness-blue": {
    "https://www.blue.com.hk/en/wecare-109-refundable-critical-illness-insurance-plan": "官方產品頁（曾受存取限制）",
  },
  "accident-blue": {
    "https://www.blue.com.hk/online/publish/hk/product/f2376f77e8814838a607aad403d8b465.html": "官方產品頁（曾受存取限制）",
  },
  "domestic-helper-cntaiping": {
    "https://www.hk.cntaiping.com/product/110856.html": "官方產品頁（曾受存取限制）",
  },
  "motor-china-taiping": {
    "https://www.hk.cntaiping.com/product/110763.html": "官方產品頁（曾受存取限制）",
  },
  "medical-china-taiping": {
    "https://www.hk.cntaiping.com/": "保險公司首頁（非產品報價頁）",
  },
  "travel-allianz": {
    "https://www.personal.allianz.com.hk/tc/travel-insurance-quote": "官方報價入口（試算曾未成功）",
  },
};

export function quoteAccessLabel(id: string, url?: string): string | undefined {
  return url ? accessLabels[id]?.[url] : undefined;
}
