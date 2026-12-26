// Read alongside docs/maintenance/policies/aia.md. A fee-table entry or
// contract selector does not override the scope of the issued policy.
export const AIA_RENEWAL_CONFLICT = {
  checked: "2026-12-27",
  registry: "https://www.vhis.gov.hk/public/data/flexi-plans.csv",
  sources: [
    { code: "F00025", revision: "03", url: "https://www.aia.com.hk/zh-hk/tools/modal-pages/our-products/vhis-prime/vhis-prime-download-policy-contract.html" },
    { code: "F00053", revision: "02", url: "https://www.aia.com.hk/en/tools/modal-pages/vhis-privilege-download-policy-contract.html" },
    { code: "F00054", revision: "02", url: "https://www.aia.com.hk/zh-hk/tools/modal-pages/our-products/vhis-privilege-plus/vhis-privilege-plus-download-policy-contract.html" },
  ],
} as const;

export const AIA_DEDUCTIBLE_CONFLICT = {
  checked: "2026-12-27",
  cert: "F00074-15-000-01",
  approved: "https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-15-000-01-PlanDoc-c.pdf#page=44",
  zh: "https://www.aia.com.hk/zh-hk/products/health/vhis-privilege-ultra",
  en: "https://www.aia.com.hk/en/products/health/vhis-privilege-ultra",
} as const;
