# Policy and website investigation — 2 December 2026

This report supersedes the earlier same-day follow-up and its verification queue where they describe the current catalogue. It records a partial investigation, not certification that every insurance policy, PDF, exclusion, price or website statement is current. The app uses a local JSON catalogue; no production database or deployed website was changed.

## Scope and outstanding work

- This pass amended selected claims, sources or notes in **71 product records**. A touched record is not necessarily fully checked. Original values are retained in [retired values](2026-12-02-policy-retired-values.json), subject to the earlier report's four previously identified archive gaps.
- Across 162 catalogue records, statuses are 4 archived, 1 discontinued, 3 not recorded, 154 unverified. Missing status means unknown, not verified. The 80 local PDF mirrors have not all been checked against the currently issued version; an available or text-matching PDF is not proof of current terms.
- The refreshed [evidence audit](05-evidence-audit.md) is an automated lead list, not a semantic or current-version audit. Its missing, external-only, reused and nonmatching statuses still require source-by-source review. The earlier CSV queue is a historical snapshot and does not reflect all corrections in this pass.
- All product and benefit claims, exclusions, sales availability, actual premiums, offers and effective dates not individually checked remain open. A current new-business wording also does not establish the wording of an existing customer's contract. The prior VHIS extraction and date limitations remain in the [previous report](2026-12-02-policy-currency-followup.md).

## Examples of corrections

- Allianz single-trip medical tiers and conditions were checked against its [single-trip product page](https://www.allianz-travel.com.hk/zh_HK/products/single-trip.html); unsupported fixed prices were removed. AIG TravelWise's discontinued historical benefits were separated from current offerings.
- [Avo's insurer schedule and wording](https://www.avo.hk/en/travel-insurance/) distinguish public-transport injury limits from other causes and set plan-specific phone limits. [Prudential's current linked travel brochure](https://www.prudential.com.hk/content/dam/prudential-phkl/pdf/tc/brochure/pruchoice-travel-product-brochure.pdf) identifies its benefits and age restrictions; neither brochure alone proves every policy term.
- Official government standard VHIS policies were used to correct specific benefit tables while keeping standard and flexible plans distinct. The AIA intensive-care correction cites its specific standard and flexible policies. See [medical and pet/helper findings](2026-12-02-medical-pet-helper-investigation.md) for named products and sources.
- Bupa Global Elite's annual limit and Sun Life's WeHealth Prestige annual and lifetime limits were corrected against their Hong Kong product pages; mixed or unidentified AIA, Prudential and top-up products have unsupported numbers isolated.
- The [life, critical-illness and accident review](2026-12-02-life-accident-investigation.md) describes repeated unsupported claims removed and selected Bowtie critical-illness conditions checked.
- Dated and unsubstantiated travel and home premiums were removed from price comparisons where appropriate. Historical offer details are time-qualified. Product comparisons and policy PDFs still require review of all conditions.

## Website changes

The local website now handles unavailable premiums, unverified benefit placeholders and external PDF page links more carefully. The coverage view retains the complete recorded wording instead of inferring its applicability to different plan tiers. An unused legacy travel calculator component now uses visitor-entered amounts rather than invented market rates; the current category page does not mount that component. Guide text and homepage examples were revised to remove unsupported blanket claims and to label fictional examples. These changes do not verify the catalogue.

## Verification

- The updated local catalogue passed maintenance and citation-shape validation; the evidence ledger SHA-256 matches the catalogue. The JavaScript suite passed 250 tests, the filter boundary checks passed 85,737 assertions, and 7 evidence and registry Python tests passed. Lint, production build and `git diff --check` passed.
- The Allianz product page was inspected in the local browser at desktop and a 390 × 844 mobile viewport. Its single-trip wording remained qualified and no inferred annual column appeared. This was a focused UI check, not an end-to-end audit of every page.

## Records touched in this pass

- `accident-aia`
- `accident-boc-group-insurance`
- `accident-chubb`
- `accident-fwd`
- `accident-prudential`
- `critical-illness-axa`
- `critical-illness-bowtie`
- `critical-illness-fwd`
- `critical-illness-hsbc-life`
- `critical-illness-sun-life`
- `domestic-helper-msig`
- `high-end-aia-ceo`
- `high-end-bupa-elite`
- `high-end-prudential-apex`
- `high-end-sun-life-prestige`
- `home-axa`
- `home-blue-cross`
- `home-liberty`
- `home-onedegree`
- `home-prudential`
- `home-zurich`
- `life-aia`
- `life-axa`
- `life-blue`
- `life-boc-life`
- `life-bowtie`
- `life-china-life-overseas`
- `life-fwd`
- `life-hsbc-life`
- `life-manulife`
- `life-prudential`
- `life-sun-life`
- `life-za-insure`
- `medical-aia`
- `medical-asia-insurance`
- `medical-axa`
- `medical-blue-cross`
- `medical-boc-group-insurance`
- `medical-boc-life`
- `medical-bolttech`
- `medical-bowtie`
- `medical-bupa`
- `medical-china-life-overseas`
- `medical-china-taiping`
- `medical-china-taiping-life`
- `medical-chow-tai-fook-life`
- `medical-chubb-life`
- `medical-cigna`
- `medical-dah-sing`
- `medical-hong-kong-life`
- `medical-hsbc-life`
- `medical-liberty-international`
- `medical-msig`
- `medical-prudential`
- `medical-well-link-life`
- `medical-yf-life`
- `medical-zurich`
- `pet-bolttech`
- `pet-fwd`
- `topup-aia-extra-medic`
- `topup-prudential-mediextra`
- `travel-aig`
- `travel-allianz`
- `travel-avo`
- `travel-blue-cross`
- `travel-cntaiping`
- `travel-generali`
- `travel-hang-seng`
- `travel-hsbc`
- `travel-prudential`
- `travel-starr`

Catalogue SHA-256: `8084d36935b0e54e79227f35a079a4fd78160c9a4f7413fb160a15cd7db5075e`.
