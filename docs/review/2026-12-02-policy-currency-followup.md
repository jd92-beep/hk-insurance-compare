# Insurance policy currency follow-up — 2 December 2026

> Historical snapshot: subsequent changes and remaining gaps are recorded in the [later investigation](2026-12-02-policy-investigation.md).

This records the local update following the earlier [source-discovery review](../../../reports/2026-12-02-policy-currency-review/README.md). That earlier report describes the pre-update snapshot and must not be read as the current state. This is not a verification of every benefit, exclusion, premium, promotion, sales status, insured person or policy version. The app reads local files; no production database or website was changed.

## Scope and progress

- The catalogue has 162 records in 11 categories. Official-source discovery was attempted for all 162. This follow-up changed or explicitly isolated **70 records**; within these, selected claims were checked, not every policy clause. The other 92 had source discovery but no catalogue update in this follow-up.
- **15 records** could not be tied to the exact named Hong Kong product and now show unknown cover and premium. Search failure does not establish withdrawal. Their previous claims remain in the retired-values archive.
- Old record versions were archived for **66** of the 70 touched records in [retired values](2026-12-02-policy-retired-values.json). Four earlier direct edits (`pet-prudential`, `motor-blue-cross`, `motor-fwd`, `domestic-helper-fwd`) predate that archive; their earlier findings are in the source-discovery reports, but their full pre-edit records are not in the archive.
- The [per-product follow-up queue](2026-12-02-policy-verification-queue.csv) records disposition, source candidates, audit counts and review notes for every record. A source candidate does not establish an identity match or support every claim. The catalogue stores claim-level links and qualifications where checked.
- The regenerated [offline evidence audit](05-evidence-audit.md) tracks **2,461 coverage rows** and 3,531 coverage/citation entries: 765 have no source, 1,598 point to external-only sources, and 632 reuse a quote across different benefits. These are mechanical counts, not findings that all external sources are wrong or that all literal matches establish coverage. Semantic, version, age, tier, territory, exclusions and sales-status reviews remain necessary.

## Selected corrections

- **Prudential PRUChoice Furkid Care:** checked the insurer-linked March 2024 brochure; its two tiers have annual medical limits of HK$35,000 / HK$90,000 and third-party liability of HK$1.5m / HK$3m. Hereditary and congenital conditions are excluded; prior generic coverage wording was removed. [Insurer](https://www.prudential.com.hk/en/products/home-and-pet/pruchoice-furkid-care-insurance/).
- **FWD/bolttech HelperCare:** corrected tier conditions, annual and two-year basic premiums, and benefit limits against the linked insurer brochure. Re-hiring is conditional; the old summary did not capture this qualification. [Distributor](https://www.fwd.com.hk/online-insurance/helper-care-insurance/en/).
- **HSBC ResidenceSurance:** replaced the previous two-tier summary with the four owner/occupier tiers and two landlord tiers, per-event limits, selected exclusions, deductibles and the insurer's ≤375 sq ft standard-premium example. [Product and linked documents](https://www.hsbc.com.hk/insurance/products/home/homesurance/).
- **Blue WeCare Personal Accident Plan 1:** replaced unsupported outpatient, fracture and daily cash claims with the seven specified benefit categories, terms and exclusions from Blue's current linked policy and product summary. The original record did not specify plan 1; its historical identity remains unresolved. The readable insurer page and documents were cached on 7 November; direct retrieval was blocked on 2 December, so latest-version status still needs confirmation. [Product and linked documents](https://www.blue.com.hk/en/wecare-personal-accident-protection-plan-1).
- **Generali Domestic Helper:** corrected the optional outpatient, hospitalisation and conditional replacement-helper descriptions against the insurer-linked brochure and policy DHIP/202407. The brochure does not state a premium effective date. The readable brochure and policy were cached on 8 September and 9 October respectively; direct retrieval was blocked on 2 December, so their latest-version status, current premium and historical product mapping remain unconfirmed. [Product and linked documents](https://www.generali.com.hk/EN_US/home-and-domestic-helper/domestic-helper-insurance).
- Other selected corrections include Blue term-life age bands, BOC Life Critical Illness 188, Bowtie accident medical limit, Sun Life medical limits, several travel/home claims and the standard VHIS wording for disclosed pre-existing conditions. See product citations and `review_notes` for exact sources, levels and unresolved matters.

## VHIS registry and premiums

The [government standard CSV](https://www.vhis.gov.hk/public/data/standard-plans.csv) and [flexi CSV](https://www.vhis.gov.hk/public/data/flexi-plans.csv) were retrieved 2 December 2026. The local registry has 33 standard products and 546 flexi levels. Three standard products and four flexi levels have withdrawn-provider status and no displayed premium; registry status is not proof of current sales availability.

All **542 non-withdrawn flexi levels** have a linked schedule represented in the local data. Of these, 126 previously represented levels had changed extracted values; 29 current levels were newly represented, including 14 monthly-only tables and 5 tables needing special parsing. The remaining 387 extracted the same values as before. The schedules were obtained from the government links; extraction was automated for most, and representative source rows were checked across changed groups. An effective date was not recorded for 59 levels because it was not established from their documents. This is not a manual audit of every cell. Premiums are ranges across applicable table columns, entry ages and/or the two possible nearest-birthday ages; they are not personal quotes. Monthly and annual rates are displayed separately.

The government standard-plan summary remains labelled **17 July 2026**. Five newer plan-specific schedules are separately recorded with their actual dates: Liberty S00017 (1 November), Prudential S00026 (1 October), Chow Tai Fook S00028 (23 November), HSBC S00042 (30 November), and Chubb S00044 (1 October). The other 25 available standard documents were retrieved. Eleven had an effective date recognised by the automated date check and none of those dates was newer than the summary; 14 did not have a date in the recognised format, so their date comparison remains incomplete. Their individual cells were not all manually revalidated. Missing dates and underwriting conditions must not be inferred. A reviewed flexi fallback extraction is only reused by the builder if the registry URL and exact document SHA-256 match.

## Records with unresolved exact identity

- `accident-generali`
- `accident-sun-life`
- `critical-illness-chubb-life`
- `critical-illness-generali`
- `critical-illness-za-insure`
- `domestic-helper-starr`
- `high-end-zurich-medelite`
- `home-fwd`
- `home-starr`
- `life-chubb-life`
- `life-generali`
- `motor-directasia`
- `pet-allianz`
- `pet-avo`
- `pet-zurich`

## Records touched in this follow-up

- **travel (7):** `travel-blue-cross`, `travel-fwd`, `travel-hsbc`, `travel-msig`, `travel-zurich`, `travel-bolttech`, `travel-asia-insurance`
- **medical (22):** `medical-aia`, `medical-asia-insurance`, `medical-avo`, `medical-boc-group-insurance`, `medical-boc-life`, `medical-blue-cross`, `medical-china-life-overseas`, `medical-china-taiping`, `medical-china-taiping-life`, `medical-chow-tai-fook-life`, `medical-chubb-life`, `medical-dah-sing`, `medical-fwd`, `medical-hsbc-life`, `medical-hong-kong-life`, `medical-liberty-international`, `medical-msig`, `medical-prudential`, `medical-sun-life`, `medical-well-link-life`, `medical-yf-life`, `medical-bolttech`
- **home (6):** `home-msig`, `home-onedegree`, `home-hsbc`, `home-prudential`, `home-fwd`, `home-starr`
- **life (4):** `life-blue`, `life-bowtie`, `life-generali`, `life-chubb-life`
- **critical-illness (8):** `critical-illness-aia`, `critical-illness-boc-life`, `critical-illness-blue`, `critical-illness-manulife`, `critical-illness-prudential`, `critical-illness-generali`, `critical-illness-chubb-life`, `critical-illness-za-insure`
- **accident (10):** `accident-axa`, `accident-blue-cross`, `accident-dah-sing`, `accident-fwd`, `accident-msig`, `accident-zurich`, `accident-bowtie`, `accident-blue`, `accident-generali`, `accident-sun-life`
- **pet (4):** `pet-zurich`, `pet-avo`, `pet-prudential`, `pet-allianz`
- **domestic-helper (5):** `domestic-helper-starr`, `domestic-helper-generali`, `domestic-helper-hsbc`, `domestic-helper-fwd`, `domestic-helper-cntaiping`
- **motor (3):** `motor-directasia`, `motor-fwd`, `motor-blue-cross`
- **high-end-medical (1):** `high-end-zurich-medelite`

## Verification and next steps

- Verified the dirty working-tree snapshot based on Git HEAD `4ca2bab6843a6e2530217431f2c51bc14b60cad1`, with Node 22.22.3 and `npm ci` in a separate temporary copy. `npm test`: 246 passed; `npm run lint -- --max-warnings=0`, `npm run build`, `npm run test:filters`, maintenance/citation checks and Python evidence/registry tests passed. The in-app browser showed the monthly labels and nearest-birthday ranges on desktop and the monthly rates at a 390 × 844 mobile viewport.
- The clean install reported three dependency advisories. `npm audit --omit=dev` reports one high-severity production dependency entry for React Router 7.18.2; applicability to this static app was not assessed. Dependencies were not changed as part of the policy review.
- For the remaining catalogue claims, identify the exact insurer, distributor, product, policy form and effective date; compare every tier's benefits, conditions, exclusions and available premiums; retain unknowns where evidence is unavailable. Historical policies may have different wording from current new-business schedules.
- Do not treat any product-level status, registry entry, page availability or scraped table as verification of an entire insurance contract.

Catalogue SHA-256 after this follow-up: `e2d2590d9685c957d453750e47e967c7795f235b8f776ccc5551af0ef080517d`.
