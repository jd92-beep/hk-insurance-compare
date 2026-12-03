<!-- review-2026-09-18 -->
> **2026-09-18 documentation review:** Current scope and remaining limitations: [delivery review](docs/review/2026-09-18-release.md). No blanket policy-currentness certificate.
<!-- /review-2026-09-18 -->
<!-- review-2026-09-21 -->
> **2026-09-21 UI delivery:** Multi-plan comparison matrix & cross-insurer audit Build `20260921.09` — [multi-plan matrix & audit](docs/review/2026-09-21-multi-plan-matrix-and-audit.md).
<!-- /review-2026-09-21 -->
<!-- review-2026-09-21-layout -->
> **2026-09-21 Layout delivery:** Top deck side-by-side & full-width matrix Build `20260921.10` — [layout review](docs/review/2026-09-21-layout-top-deck-and-fullwidth-matrix.md).
<!-- /review-2026-09-21-layout -->
<!-- review-2026-09-21-polish -->
> **2026-09-21 UI Polish & Price Sort delivery:** Overlap fix, card polish & flat price sort Build `20260921.11` — [ui polish & price sort](docs/review/2026-09-21-ui-polish-overlap-fix-and-price-sort.md).
<!-- /review-2026-09-21-polish -->
<!-- review-2026-09-21-features -->
> **2026-09-21 Six Feature Polish delivery:** Colorful cards, selling points, VHIS en & jumps, 3-tier PDF selector Build `20260921.12` — [six feature polish](docs/review/2026-09-21-six-feature-polish.md).
<!-- /review-2026-09-21-features -->
<!-- review-2026-09-21-favorites -->
> **2026-09-21 Favorites & Travel Pricing delivery:** LocalStorage favorites, heart badge, travel single/annual pricing sort & safe route aliases Build `20260921.14` — [delivery review](docs/review/2026-09-21-favorites-and-travel-fixes.md).
<!-- /review-2026-09-21-favorites -->
<!-- review-2026-09-22-selling-points -->
> **2026-09-22 Card Selling Points & Terms Redesign delivery:** Reorganized pricing, plan tiers and terms, concise selling points without initial disclaimer banners Build `20260922.01` — [card redesign review](docs/review/2026-09-22-card-selling-points-and-terms-redesign.md).
<!-- /review-2026-09-22-selling-points -->
<!-- review-2026-09-22-card-compact-and-highend-scenarios -->
> **2026-09-22 Card Compact & High-End Scenarios delivery:** 40% height reduction, focused selling points, 5 pain-point scenario filters, navigation rows removed Build `20260922.02` — [delivery review](docs/review/2026-09-22-card-compact-and-highend-scenarios.md).
<!-- /review-2026-09-22-card-compact-and-highend-scenarios -->
<!-- review-2026-09-22-comprehensive-category-filters -->
> **2026-09-22 Comprehensive Category Filters delivery:** Expanded 66 high-value filter tags across all 11 categories, FilterBar quick pills, and 117k deep boundary verification Build `20260922.03` — [delivery review](docs/review/2026-09-22-comprehensive-category-filters.md).
<!-- /review-2026-09-22-comprehensive-category-filters -->
<!-- review-2026-10-29-official-pdf-refresh -->
> **2026-10-29 Official PDF Corpus Refresh delivery:** Replaced 25 outdated/duplicate/misassigned PDFs with 22 latest official HK insurer PDFs, wired all 80 PDFs with zero orphans Build `20261029.01` — [delivery review](docs/review/2026-10-29-official-pdf-refresh-and-audit.md).
<!-- /review-2026-10-29-official-pdf-refresh -->

# AGENTS.md

Static React/TypeScript comparison site for Hong Kong insurance. Keep the
Traditional Chinese (Hong Kong) UI and its Sunlit Paper design tokens in
`src/index.css` (paper/ink, red = coral, jade = leaf, amber = sun, sky).
User instructions override this file and the global handbook owns generic workflow
and skill routing.

## Scope and release boundary

- Work only in the checked-out repository and inspect its status before editing.
  Preserve unrelated changes and coordinate overlapping work.
- Do not push, merge, enable auto-merge, or deploy unless Boss explicitly authorizes it.
  `master` is deployment-connected.
- Use current repository, Git, and live evidence. Handover and review notes are
  useful when relevant; `handoff/archive/` is historical only.

## Insurance evidence

When Boss asks to “check update” or to review insurance products, terms, or
PDF changes, start with [the insurance update playbook](docs/maintenance/check-insurance-updates.md).
It defines what to check, where to get the matching official sources, how to
record unresolved items, and how to verify website changes. Use the current
catalogue and latest dated review as the starting evidence.

- `public/data/insurance-data.json` is a site snapshot, not proof that a policy
  is current, available, comparable, or correctly interpreted. Derive insurer
  keys and counts from the snapshot; do not merge distinct identifiers without
  reviewed migration evidence.
- For each changed insurance claim, retain the product and tier, jurisdiction,
  document version, official source, PDF page, quotation, and relevant
  qualification. Missing evidence stays missing.
- Do not invent a page or URL, reuse a citation for another benefit, infer
  currentness from a filename/hash/HTTP result, or change policy amounts to make
  checks pass. Preserve conditional, negative, and unknown evidence. Do not turn
  absent values into zero or unlimited coverage into an invented value.
- A lexical match is not suitability, underwriting approval, or payout evidence.
  PDF/version changes need a source review, applicable audit regeneration, and a
  content diff; hashes only check consistency.

## Versioning

- Every coherent code, data, or document change updates `BUILD_NUMBER` and
  `BUILD_DATE` in `src/lib/version.ts`. Keep `APP_VERSION`, `package.json`, and
  the package-lock root version aligned; a build-only change may keep semantic
  version unchanged.

## Verification and delivery

- Match verification to the changed surface. For application behavior, use Node
  22, `npm ci`, and the lockfile, then run the relevant CI-equivalent checks: `npm test`,
  `npm run lint -- --max-warnings=0`, `npm run build`, and `npm run test:filters`.
  Data/evidence work also needs its focused audit or curation checks.
- UI changes need relevant desktop and mobile interaction evidence. State the
  browser/device used; a build alone is not browser or accessibility validation.
- Record the command, result, tested head SHA, and any blocked check. Never call
  a different head verified, weaken a check, or replace `Not run`/`Blocked` with
  a pass.
- Use `.github/PULL_REQUEST_TEMPLATE.md` for a PR. Keep remaining evidence gaps
  visible in the problem register when the work changes it.
