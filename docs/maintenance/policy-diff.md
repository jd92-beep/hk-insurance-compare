# Offline policy register comparison

Use saved version-1 company JSON registers in `docs/maintenance/policies/`. The tool reads files only: it does **not** fetch URLs, update a register, inspect actual coverage, determine the applicable policy, or publish anything. Preserve the dated snapshots to compare.

```sh
python3 scripts/diff_policy_register.py compare /path/old/company.json /path/new/company.json
python3 scripts/diff_policy_register.py compare /path/old-directory /path/new-directory --json
python3 scripts/diff_policy_register.py pdf docs/maintenance/policies/bolttech.json /path/candidate.pdf --local-path /docs/brochures/example.pdf
python3 scripts/diff_policy_register.py pdf docs/maintenance/policies/bolttech.json /path/candidate.pdf --official-url https://example.com/policy.pdf --json
```

`compare` accepts files or directories of company JSON files; directory entries are non-recursive `*.json`. Reports are matched by insurer and products by stable `id`, not file name or product order. Company presence and `insurer_zh`, plus product fields and document fields from the version-1 schema are compared; unrecognised extra keys are ignored. Company-only changes do not imply an impacted product. Array changes are positional and include indices: reordering documents may consequently appear as several changes. Each impacted product includes old and new source records, certificates, source URLs, local paths, pages and impacted field references when available. Missing and explicit null are distinct. A product addition or removal is shown as a whole product.

`pdf` checks a separately downloaded PDF's SHA-256 against every exact `local_path` or `official_url` match in one selected company report. It emits every matching product and document, including certification number, original URLs, fields and pages. `same` means bytes match the recorded hash, not that the document is current or applicable; `changed` means bytes differ, not necessarily that terms changed; `unknown` means no saved hash. A PDF signature check is not full PDF validation. A missing selector match or invalid saved hash is an error. No network request is made even for an official URL.

Use `--baseline /path/to/stored.pdf` to compare pages against the recorded digest using PyMuPDF, including page drawings and moved text. Check `other_recorded_copies` for identical candidate bytes at a different stored source in this company, including historical cross-checks. This is not a judgement about which version applies. In particular, `plan_effective_date`, `effective_date` and `checked_at` can refer to different dates.

Use `--json` for structured machine-readable output. Exit status 0 means no known byte/register change (including unknown saved PDF hashes), 1 means at least one known change, and 2 means error. Always inspect `unknown` statuses before drawing conclusions. Source records identify where to investigate, not proof that all affected fields changed; compare terms, endorsements, effective dates, distribution channel and policyholder-specific documents before making any decision.

Tests: `python3 -m unittest discover -s tests -p 'test_diff_policy_register.py'`.
