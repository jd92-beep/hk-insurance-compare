# Hong Kong policy and PDF verification, 2–3 December 2026

This review uses the local catalogue at Git base `4ca2bab` with its existing working-tree changes. The build is `20261203.01`. The live website and production storage were outside the update.

## Products

The catalogue contains 162 records. The 154 explicitly marked unverified are listed in the [product verification register](2026-12-03-product-verification-register.csv). Three other catalogue records have no lifecycle status, four are archived and one is discontinued. The register records accessible sources, exact-identity gaps, and the checks still outstanding for each record.

- Selected claims were rechecked and updated in five records. The other 149 received source and evidence triage. Of those, 108 had a source candidate accessible in the checks, 22 had no readable specific catalogue source during the check, and 19 still lacked an exact product match.
- The catalogue’s original 461 declared endpoints were rechecked. 353 returned a usable HTTP 200 response outside the soft-error detector. Access failures included blocked requests, missing pages, timeouts and unsupported endpoints. A reachable page remains a candidate until the product, terms, channel and effective dates match.
- The government lists matched the catalogue’s separate VHIS registry for all 33 standard certification numbers and 546 flexi levels, including their displayed dates, remarks and Chinese policy and premium URLs. This checks registry links and metadata. A separately dated policy or premium table requires its own review. [Standard register](https://www.vhis.gov.hk/public/data/standard-plans.csv) · [Flexi register](https://www.vhis.gov.hk/public/data/flexi-plans.csv).

### Corrections

- **AIA Xtra Protect** — Replaced the Macau-only brochure with the Hong Kong edition, PTA999947.0426. The page-by-page text comparison shows Hong Kong levy, cooling-off and claims handling information. Pages 3–5 support the selected benefits and the HK$2,128 annual or HK$188 monthly Plan 1 example. The complete policy contract and exclusions still require further review. [AIA product page](https://www.aia.com.hk/en/products/health/xtra-protect) · [Hong Kong brochure](https://www.aia.com.hk/content/dam/hk/en/pdf/product-brochure/individuals/xtraprotect/XtraProtect_en.pdf).
- **AXA SmartTraveller Plus** — The AXA direct page links policy N-H901 with different tiers from the local agent/broker N-H902 PDF. The HKBN channel has its own benefit table. The catalogue now identifies the channel on each checked benefit and links to the applicable page. The agent/broker and Chinese HKBN copies remain pending their separate version checks. [AXA direct](https://www.axa.com.hk/en/travel-insurance-protection) · [HKBN](https://www.hkbn.net/personal/travelinsurance/en).
- **HSBC VHIS Flexi F00049** — Five zero-deductible schedules published for 30 November 2026 support distinct annual and lifetime limits, coverage territories and room categories on physical page 62. The adjusted summary covers those exact five variants. [Bronze](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00049/F00049-01-000-03-PlanDoc-c.pdf#page=62) · [Silver](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00049/F00049-05-000-03-PlanDoc-c.pdf#page=62) · [Gold](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00049/F00049-09-000-03-PlanDoc-c.pdf#page=62) · [Platinum](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00049/F00049-17-000-01-PlanDoc-c.pdf#page=62) · [Diamond](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00049/F00049-13-000-03-PlanDoc-c.pdf#page=62).
- **Prudential and Zurich VHIS** — Added benefit summaries limited to the certified standard plans. Zurich’s age-30 premium example now comes from the actual government-linked schedule, which was readable but lacked a confirmed effective date. The corresponding flexi terms still need their own checks. [Prudential policy](https://www.vhis.gov.hk/doc/certifiedplan/sp/S00026/S00026-01-000-02-PlanDoc-c.pdf#page=29) · [Zurich policy](https://www.vhis.gov.hk/doc/certifiedplan/sp/S00024/S00024-01-000-02-PlanDoc-c.pdf#page=39) · [Zurich premium schedule](https://www.vhis.gov.hk/doc/certifiedplan/sp/S00024/S00024-01-000-02-StandardPremium-c.pdf#page=1).

## PDFs

The [PDF version register](2026-12-03-pdf-version-register.csv) covers all 80 files in the corrected catalogue. The removed Macau Xtra Protect edition is available in Git history. Its replacement and the unchanged mirrors were checked against declared URLs and candidate links extracted from 252 readable pages. The broad pass attempted 760 PDF endpoints and downloaded 674 PDF responses. A separate targeted pass compared 68 current registry PDFs across four VHIS product families and matched four exact plan levels.

The recorded official match applies to the document, language and channel named in its evidence. A sample wording or brochure can remain officially linked while an individual contract uses another edition.

| Result | PDFs |
|---|---:|
| Byte-for-byte match with the currently linked official document, within the stated scope | 31 |
| Historical document for a product confirmed withdrawn | 1 |
| Identical online copy found, current product-link scope unresolved | 18 |
| Current equivalent unresolved | 30 |

OneDegree’s Home v8 and Pet CEO v11 are currently linked sample wordings. The MSIG iTravel Go September 2026 match applies to the single-trip brochure. AIG confirms TravelWise is unavailable for new business and cannot be renewed, so its brochure remains historical. [OneDegree Home](https://www.onedegree.hk/zh-hk/home-insurance) · [OneDegree Pet](https://www.onedegree.hk/zh-hk/pet-insurance) · [MSIG iTravel Go](https://www.msig.com.hk/en/personal-insurance/itravel-go-single-trip) · [AIG TravelWise](https://www.aig.com.hk/personal/travel-insurance).

[PDF evidence](pdf-version-evidence.json) is tied to each local SHA-256. Regenerating the [offline audit](05-evidence-audit.md) clears recorded version evidence if the local file bytes change. Endpoint failures and unmatched files still need sourcing by exact product, channel and language.

## Verification

Node 22.22.3. All 250 JavaScript tests, 86,179 filter assertions and seven Python tests passed. Lint, production build, evidence regeneration, PDF manifest, catalogue maintenance and `git diff --check` passed. The tested catalogue SHA-256 is `0b4963d920725c0d408245f3b2f1b2f123ea4a78075d12be6b45b8c59d991c65`.

[Previous values for the five updated records](2026-12-02-policy-recheck-previous-values.json) · [Earlier investigation](2026-12-02-policy-investigation.md).
