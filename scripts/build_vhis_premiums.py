#!/usr/bin/env python3
"""Build public/data/vhis-premiums.json — VHIS Standard Plan premiums by attained age (0–99), male & female.

Source: the government "Standard Plan Premium Summary" (Male / Female) Excel files published on vhis.gov.hk
(same files build_vhis.py uses for its 30-year-old example). Each provider column is mapped to the provider's
Standard Plan certification number(s) in public/data/vhis-plans.json by exact (normalised) company name.
Ambiguous or changed providers and unmatched plans stop publication for a source review.

Usage:
    python3 scripts/build_vhis_premiums.py [--skip-download]
Python 3 standard library only.
"""

import argparse
import hashlib
import importlib.util
import json
import re
import urllib.request
from datetime import date
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
REPO = SCRIPT_DIR.parent
CACHE = SCRIPT_DIR / ".cache"
REGISTRY = REPO / "public" / "data" / "vhis-plans.json"
OUT = REPO / "public" / "data" / "vhis-premiums.json"
OVERRIDES = REPO / "public" / "data" / "vhis-premium-overrides.json"

spec = importlib.util.spec_from_file_location("build_vhis", SCRIPT_DIR / "build_vhis.py")
bv = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bv)

URLS = {k: bv.DOWNLOAD_URLS[k] for k in ("premium-male.xlsx", "premium-female.xlsx")}


def norm_zh(s):
    s = bv.zh_part(s or "")
    s = s.replace("（", "(").replace("）", ")")
    return re.sub(r"\s+", "", s)


def norm_en(s):
    s = (s or "").lower()
    s = s.replace("company", "co").replace("limited", "ltd").replace("insurance", "ins")
    return re.sub(r"[^a-z0-9]", "", s)


def clean_header(header):
    """drop 「前為…」/ "Formerly known as …" notes (they may contain nested brackets, so anchor on the quotes)"""
    header = re.sub(r"[(（]\s*前為「[^」]*」\s*[)）]", "", header or "")
    header = re.sub(r"\(\s*Formerly known as\s*[“\"][^”\"]*[”\"]\s*\)", "", header, flags=re.I)
    return header


def header_names(header):
    """'友邦保險(國際）有限公司 AIA International Ltd' → (zh, en); drops 「前為…」/ "Formerly known as …" notes"""
    header = clean_header(header)
    m = re.search(r"[A-Za-z]", header or "")
    zh = header[: m.start()] if m else header
    en = header[m.start():] if m else ""
    return norm_zh(zh), norm_en(en)


def to_num(v):
    try:
        return round(float(v), 2)
    except (TypeError, ValueError):
        return None


def in_range(grid, col, row, age):
    m = re.search(r"(\d+)\s*-\s*(\d+)", grid.get(f"{col}{row}", ""))
    return bool(m) and int(m.group(1)) <= age <= int(m.group(2))


def form_rank(grid, span, col):
    """0 = standalone policy, 1 = policy rider; a form label covers the columns after it until the next label."""
    label = ""
    for c in span:
        if grid.get(f"{c}5"):
            label = bv.zh_part(grid.get(f"{c}5"))
        if c == col:
            break
    return 0 if ("獨立保單" in label and "附加" not in label) else 1


def ages_for(grid, span, *, last=99):
    """Per attained age 0–99:
    - a number: premium for a NEW application at that age (standalone policy preferred);
    - [min, max]: age is renewal-only — the premium depends on the age the policy was taken out
      (some providers band renewal premiums by entry age), so the full spread is kept;
    - None: no premium published for that age.
    """
    out = []
    for age in range(last + 1):
        new = sorted((form_rank(grid, span, c), bv.col_index(c), c) for c in span if in_range(grid, c, 6, age))
        if new:
            out.append(to_num(grid.get(f"{new[0][2]}{8 + age}")))
            continue
        ren = [(form_rank(grid, span, c), c) for c in span if in_range(grid, c, 7, age)]
        best = min((r for r, _ in ren), default=None)
        vals = [to_num(grid.get(f"{c}{8 + age}")) for r, c in ren if r == best]
        vals = [v for v in vals if v is not None]
        out.append(None if not vals else (vals[0] if min(vals) == max(vals) else [min(vals), max(vals)]))
    return out


def age_range(grid, span, row):
    """union of the age ranges stated in a header row across the provider's columns"""
    lo, hi = None, None
    for c in span:
        m = re.search(r"(\d+)\s*-\s*(\d+)", grid.get(f"{c}{row}", ""))
        if m:
            a, b = int(m.group(1)), int(m.group(2))
            lo = a if lo is None else min(lo, a)
            hi = b if hi is None else max(hi, b)
    return None if lo is None else [lo, hi]


def check_form_columns(base, bands, span, grids):
    """The public summary groups provider cells by policy form, then entry age."""
    count = len(bands)
    if not count or len(span) != 2 * count:
        raise ValueError(f"Changed basic/rider column count for {base}")
    for index, col in enumerate(span):
        form, band_i = divmod(index, count)
        band = bands[band_i]
        for sex, grid in enumerate(grids):
            entry = age_range(grid, [col], 6)
            renewal = age_range(grid, [col], 7)
            # The S00028 comparison workbook extends the last price band
            # through renewal; some editions split that band at 80 instead.
            expected = ([band["start"], band["last_entry"]], [band["last_entry"] + 1, 99])
            if ((entry, renewal) != expected and
                    not (base == "S00028" and band_i == 3 and entry == [76, 99] and renewal is None)):
                raise ValueError(f"Entry headers changed: {base} {col}")
            if form_rank(grid, span, col) != form:
                raise ValueError(f"Reordered policy forms: {base} {col}")
            for age, row in enumerate(band["rates"], band["start"]):
                cell = f"{col}{age + 8}"
                if len(row) != 4 or to_num(grid.get(cell)) != row[2 * form + sex]:
                    raise ValueError(f"Entry/form price mismatch: {base} {cell} sex {sex}")


def check_ctf_bands(summary, override):
    # Nov 2026: the final *price column* in the HHB workbook says 76-99.
    # S00028-01-000-03 p.5 marks 81+ as renewal only, not new business.
    bands = override["form_bands"]
    if ([(v["start"], v["last_entry"]) for v in bands] != [(0, 64), (65, 70), (71, 75), (76, 80)]
            or any(len(b["rates"]) != 100 - b["start"] or
                   any(len(row) != 4 or min(row) <= 0 for row in b["rates"]) for b in bands)
            or override["new_application_ages"] != [0, 80] or override["renewal_only_ages"] != [81, 99]):
        raise ValueError("Invalid S00028 basic/rider schedule or entry bands")
    for i, sex in enumerate(("male", "female")):
        for age in range(100):
            rates = [v["rates"][age - v["start"]][i] for v in bands if age >= v["start"]]
            expected = rates[-1] if age <= 80 else [min(rates), max(rates)]
            if override[sex][age] != expected or summary[sex][age] not in (expected, rates[-1]):
                raise ValueError(f"Entry cohort changed: S00028 {sex} {age}")


def apply_reviewed_overrides(plans, registry, overrides, summary_as_of):
    """Keep a reviewed newer insurer schedule when the government summary predates it."""
    match = re.fullmatch(r"(\d{4})年(\d{1,2})月(\d{1,2})日", summary_as_of or "")
    summary_date = date(*(int(part) for part in match.groups())) if match else None
    registry_by_base = {p["cert_base"]: p for p in registry["standard_plans"]}
    for base, override in overrides.items():
        plan = registry_by_base.get(base)
        if not plan or base not in plans or plan["cert_no"] != override["cert_no"]:
            continue
        if plan.get("premium_doc_url") != override["source_url"]:
            continue
        if override.get("period") == "monthly":
            # The government comparison workbook annualises monthly-only plans.
            # Never silently turn the annualised total into a payment option on refresh.
            for sex in ("male", "female"):
                if [round(x * 12, 2) for x in override[sex]] != plans[base][sex]:
                    raise ValueError(f"Monthly tariff no longer reconciles with annual summary: {base} {sex}")
        elif override.get("basis") == "next_birthday":
            # A blank printed age 0 precedes ages 1–100. Map to attained ages
            # exactly once. Older workbooks omitted the final renewal row.
            if (base not in ("S00026", "S00036") or override.get("new_application_ages") != [0, 80]
                    or override.get("renewal_only_ages") != [81, 99] or any(
                        len(plans[base][sex]) not in (100, 101) or
                        plans[base][sex] != [None, *override[sex]][:len(plans[base][sex])] or not override[sex][-1]
                        for sex in ("male", "female"))):
                raise ValueError(f"Next birthday tariff no longer matches summary: {base}")
        elif base == "S00028" and override.get("form_bands"):
            check_ctf_bands(plans[base], override)
        elif base == "S00024" and override.get("form_bands"):
            # Two entry cohorts, each with separate annual male / female rates.
            # A renewal for a person who entered younger is NOT a new offer.
            bands = override["form_bands"]
            if ([(b["start"], b["last_entry"]) for b in bands] != [(0, 64), (65, 80)] or
                    any(len(b["rates"]) != 100 - b["start"] or
                        any(len(row) != 2 or min(row) <= 0 for row in b["rates"]) for b in bands) or
                    override["new_application_ages"] != [0, 80] or override["renewal_only_ages"] != [81, 99]):
                raise ValueError(f"Invalid sex-specific entry tariff: {base}")
            for i, sex in enumerate(("male", "female")):
                for age in range(100):
                    prices = [b["rates"][age - b["start"]][i] for b in bands if b["start"] <= age]
                    expected = prices[-1] if age <= 80 else [min(prices), max(prices)]
                    if any(p[sex][age] != expected for p in (plans[base], override)):
                        raise ValueError(f"Entry cohort no longer matches summary: {base} {sex} {age}")
        elif override.get("entry_bands"):
            # Published summary has only new-entry rates or a renewal range.
            # Keep the full starting-age breakdown only while ALL rows agree.
            bands = override["entry_bands"]
            start = 0
            for band in bands:
                if (band["start"] != start or not start <= band["last_entry"] < 100
                        or len(band["annual"]) != 100 - start or not all(v > 0 for v in band["annual"])):
                    raise ValueError(f"Invalid entry-age tariff: {base}")
                start = band["last_entry"] + 1
            if override["new_application_ages"] != [0, start - 1] or override["renewal_only_ages"] != [start, 99]:
                raise ValueError(f"Inconsistent entry-age limits: {base}")
            for age in range(100):
                values = [b["annual"][age - b["start"]] for b in bands if age >= b["start"]]
                expected = values[-1] if age < start else [min(values), max(values)]
                if any(p[sex][age] != expected for p in (plans[base], override) for sex in ("male", "female")):
                    raise ValueError(f"Entry-age tariff no longer reconciles with annual summary: {base} age {age}")
        elif override.get("smoker_annual") is not None:
            # The standard summary lists only the non-smoker tariff for both
            # sexes. Keep the second column only alongside the exact reviewed basis.
            smoker = override["smoker_annual"]
            if (len(smoker) != 100 or smoker[:18] != [None] * 18 or
                    any(plans[base][sex] != override["male"] for sex in ("male", "female")) or
                    override["female"] != override["male"] or
                    any(smoker[i] is None or smoker[i] <= override["male"][i] for i in range(18, 100))):
                raise ValueError(f"Smoking classes no longer match reviewed tariff: {base}")
        elif override.get("rounded_summary"):
            # The comparison workbook rounds to whole HKD. Preserve published
            # cents only while every amount is consistent with that workbook.
            from decimal import Decimal, ROUND_HALF_UP
            for sex in ("male", "female"):
                rounded = [int(Decimal(str(v)).quantize(Decimal("1"), rounding=ROUND_HALF_UP))
                           for v in override[sex]]
                if rounded != plans[base][sex]:
                    raise ValueError(f"Detailed annual premium no longer matches rounded summary: {base} {sex}")
        elif summary_date and summary_date >= date.fromisoformat(override["effective_date"]) and override.get("basis") == "nearest_birthday":
            # Use the last printed rate (age 100) when the summary contains it.
            for sex in ("male", "female"):
                count = len(plans[base][sex])
                if count not in (100, 101) or override[sex][:count] != plans[base][sex]:
                    raise ValueError(f"Nearest birthday tariff no longer matches summary: {base} {sex}")
        elif summary_date and summary_date >= date.fromisoformat(override["effective_date"]):
            # Retain version, eligibility and source metadata if all prices
            # still agree. A newer workbook cannot license stale PDF links.
            if any(override[sex] != plans[base][sex] for sex in ("male", "female")):
                continue
        required_rows = 101 if override.get("basis") == "nearest_birthday" else 100
        if any(len(override[sex]) != required_rows for sex in ("male", "female")):
            raise ValueError(f"Invalid reviewed premium schedule for {base}")
        plans[base].update(override)


def check_workbooks(grid_m, grid_f):
    if not all(name in grid.get("A1", "") for name, grid in (("男性", grid_m), ("女性", grid_f))):
        raise ValueError("Check male/female workbook titles")
    dates = [re.search(r"截至\s*([0-9]{4}年[0-9]{1,2}月[0-9]{1,2}日)", g["A1"]) for g in (grid_m, grid_f)]
    if not all(dates) or dates[0].group(1) != dates[1].group(1):
        raise ValueError("Missing or inconsistent male/female summary dates")
    headers = bv.provider_header_columns(grid_m)
    if (not headers or {c: header_names(v) for c, v in headers.items()} !=
            {c: header_names(v) for c, v in bv.provider_header_columns(grid_f).items()}):
        raise ValueError("Provider columns differ between workbooks")
    for cell in set(grid_m) | set(grid_f):
        if (re.fullmatch(r"[A-Z]+[567]", cell) and
                re.sub(r"\s+", "", grid_m.get(cell, "")) != re.sub(r"\s+", "", grid_f.get(cell, ""))):
            raise ValueError(f"Provider age or form headers differ at {cell}")
    for age in range(100):
        if any(g.get(f"A{8 + age}") != str(age) for g in (grid_m, grid_f)):
            raise ValueError(f"Unexpected premium row for age {age}")
    return dates[0].group(1), headers


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--skip-download", action="store_true")
    ap.add_argument("--cache-dir", type=Path, default=CACHE)
    args = ap.parse_args()
    cache = args.cache_dir
    cache.mkdir(parents=True, exist_ok=True)
    for name, url in URLS.items():
        path = cache / name
        if not args.skip_download:
            urllib.request.urlretrieve(url, path)
        elif not path.is_file():
            raise FileNotFoundError(f"Missing cached government summary: {path}")

    registry = json.loads(REGISTRY.read_text())
    grid_m, grid_f = (bv.load_xlsx_grid(cache / name) for name in URLS)
    as_of, headers = check_workbooks(grid_m, grid_f)
    overrides = json.loads(OVERRIDES.read_text()) if OVERRIDES.exists() else {}
    by_zh, by_en = {}, {}
    for col, name in headers.items():
        zh, en = header_names(name)
        for label, mapping in ((zh, by_zh), (en, by_en)):
            if label and label in mapping:
                raise ValueError(f"Ambiguous provider name: {label}")
            if label:
                mapping[label] = col

    plans, unmatched = {}, []
    for p in registry["standard_plans"]:
        if p.get("status") == "withdrawn":
            continue
        zh_col = by_zh.get(norm_zh(p["company_zh"]))
        en_col = by_en.get(norm_en(p["company_en"]))
        if zh_col and en_col and zh_col != en_col:
            raise ValueError(f'Provider name conflict: {p["cert_base"]}')
        col = zh_col or en_col
        if not col:
            unmatched.append(f'{p["cert_base"]} {p["company_zh"]} / {p["company_en"]}')
            continue
        span = bv.provider_span(headers, col, grid_m)
        base = p["cert_base"]
        override = overrides.get(base, {})
        last = 99
        if override.get("basis") in ("next_birthday", "nearest_birthday"):
            if any(g.get("A108") == "100" for g in (grid_m, grid_f)):
                if not all(g.get("A108") == "100" for g in (grid_m, grid_f)):
                    raise ValueError(f"Missing age 100: {base}")
                last = 100
        if base == "S00028" and override.get("form_bands"):
            check_form_columns(base, override["form_bands"], span, (grid_m, grid_f))
        male, female = ages_for(grid_m, span, last=last), ages_for(grid_f, span, last=last)
        if not any(male) and not any(female):
            unmatched.append(f'{p["cert_base"]} (no premiums in column {col})')
            continue
        plans[p["cert_base"]] = {
            "provider": bv.zh_part(clean_header(headers[col])),
            "new_application_ages": age_range(grid_m, span, 6),
            "renewal_only_ages": age_range(grid_m, span, 7),
            "male": male,
            "female": female,
        }

    if unmatched:
        raise ValueError(f"Unmatched standard plans: {unmatched}")
    apply_reviewed_overrides(plans, registry, overrides, as_of)
    for base, plan in plans.items():
        if base in overrides and plan.get("cert_no") != overrides[base]["cert_no"]:
            raise ValueError(f"Reviewed schedule or version changed: {base}; reconcile the source before publishing")

    data = {
        "vhis_attribution": json.loads((REPO / "src/lib/vhis-attribution.json").read_text(encoding="utf-8")),
        "source": {
            "document": "自願醫保標準計劃標準保費一覽表（男性／女性），醫務衞生局編製",
            "urls": URLS,
            "as_of": as_of,
            "fetched_at": date.fromtimestamp(min((cache / name).stat().st_mtime for name in URLS)).isoformat(),
            "workbook_sha256": {name: hashlib.sha256((cache / name).read_bytes()).hexdigest() for name in URLS},
            "note": "年度標準保費（港元），只供參考；未包括保費徵費、折扣及附加保費；以保險公司標準保費表為準。",
        },
        "standard": plans,
    }
    # Refreshing only the standard grid must not silently delete the flexi
    # schedules. Never carry a row forward for a replaced certificate or URL.
    previous = json.loads(OUT.read_text()) if OUT.exists() else {}
    if "flexi" in previous:
        sources = {lv["cert_no"]: lv["premium_doc_url"] for group in registry["flexi_products"]
                   for lv in group["levels"] if lv.get("status") != "withdrawn"}
        for cert, grid in previous["flexi"].items():
            if not sources.get(cert) or sources[cert] != grid["source"]:
                raise ValueError(f"Refresh changed flexi schedule first: {cert}")
        data["flexi"] = previous["flexi"]
        if "flexi_note" in previous["source"]:
            data["source"]["flexi_note"] = previous["source"]["flexi_note"]
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    print(f"wrote {OUT.name}: {len(plans)} standard plans; as of {as_of}")

if __name__ == "__main__":
    main()
