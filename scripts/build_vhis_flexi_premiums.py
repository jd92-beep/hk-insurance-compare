#!/usr/bin/env python3
"""Extract ANNUAL premiums by age from every VHIS Flexi Plan "Standard Premium Schedule" PDF and merge them
into public/data/vhis-premiums.json under "flexi".

Each certified level publishes its own schedule on vhis.gov.hk. Layouts differ (attained age vs age next
birthday, HKD/USD, male/female, basic plan/rider, smoker/non-smoker, several payment modes side by side,
two age columns per page), so the parser is deliberately strict:

  * a page's data rows must form one consistent pattern of (age, value…) groups;
  * payment-mode labels in the page header decide which value columns are ANNUAL; if that cannot be
    decided unambiguously the page is skipped;
  * the document must yield a contiguous run of ages with plausible values.

Unresolved failures prevent publishing a partial grid. A reviewed extraction must match
both the current registry URL and the downloaded document hash. Monthly-only tables retain their
monthly payment basis and are never presented as annual-payment quotes.
Requires `pdftotext` (poppler). Usage: python3 scripts/build_vhis_flexi_premiums.py [--skip-download | --mirrors]
"""

import argparse
import hashlib
import json
import re
import subprocess
import urllib.request
from collections import Counter
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
REPO = SCRIPT_DIR.parent
CACHE = SCRIPT_DIR / ".cache" / "flexi"
REGISTRY = REPO / "public" / "data" / "vhis-plans.json"
OUT = REPO / "public" / "data" / "vhis-premiums.json"
OVERRIDES = REPO / "public" / "data" / "vhis-flexi-premium-overrides.json"

AGE_TOKEN = re.compile(r"^(\d{1,3})\+?\*?$|^15日$")
MONEY = re.compile(r"^\d{1,3}(,\d{3})*(\.\d+)?$|^\d+(\.\d+)?$")
MODE_PATTERNS = [
    ("annual", re.compile(r"年繳|Annual(ly)?\b", re.I)),
    ("half", re.compile(r"半年繳|Half[- ]?yearly|Semi[- ]?annual", re.I)),
    ("quarter", re.compile(r"季繳|Quarterly", re.I)),
    ("monthly", re.compile(r"月繳|Monthly", re.I)),
]


def money(tok):
    return float(tok.replace(",", ""))


def age_of(tok):
    return 0 if tok == "15日" else int(tok.rstrip("*").rstrip("+"))


def row_groups(line):
    """'  0   1,461.00   50  3,857.00 ...' → [(age, [(x, value), ...]), ...] or None if not a data row.
    x is the value's horizontal centre (used to match it with the payment-mode label above it).
    A bare integer only starts a new age group when it is ≤ 130 and is followed by a money value;
    otherwise it is a premium (e.g. a monthly '645' written without a thousands separator)."""
    line = line.replace("15 日", "15日 ")
    toks = [(m.start(), m.end(), m.group()) for m in re.finditer(r"\S+", line)]
    if not toks or not AGE_TOKEN.match(toks[0][2]):
        return None
    # A paired table can show unavailable values (e.g. smoker ages under 18)
    # in the left age group while the right age group is valid. Preserve the
    # original x positions for mode matching, and do not turn dashes into zero.
    # Restrict this to exactly two blanks followed by a later age and two
    # numeric payment columns; otherwise reject the row as before.
    if (len(toks) == 6 and AGE_TOKEN.match(toks[0][2])
            and toks[1][2] == toks[2][2] == "-"
            and AGE_TOKEN.match(toks[3][2])
            and age_of(toks[0][2]) < age_of(toks[3][2]) <= 130
            and all(MONEY.match(t[2].rstrip("*")) for t in toks[4:])):
        toks = toks[3:]
    groups, cur = [], None
    for i, (st, en, t) in enumerate(toks):
        nxt = toks[i + 1][2] if i + 1 < len(toks) else None
        is_age = bool(AGE_TOKEN.match(t)) and age_of(t) <= 130 and nxt is not None and bool(MONEY.match(nxt.rstrip("*")))
        if is_age and (cur is None or cur[1]):
            cur = (age_of(t), [])
            groups.append(cur)
        elif MONEY.match(t.rstrip("*")) and cur is not None:
            cur[1].append(((st + en) / 2, money(t.rstrip("*"))))
        else:
            return None
    if not groups or any(not g[1] for g in groups):
        return None
    return groups


def mode_columns(header_text):
    """[(x, mode)] for every payment-mode label in the header, Chinese/English duplicates merged by position."""
    hits = []
    for line in header_text.splitlines():
        found = []
        for name, pat in MODE_PATTERNS:
            for m in pat.finditer(line):
                found.append((m.start(), m.end(), name))
        for st, en, name in found:
            # 半年繳 also matches 年繳: drop an annual hit that sits inside a half-yearly hit
            if name == "annual" and any(n == "half" and s0 <= st < e0 for s0, e0, n in found):
                continue
            hits.append(((st + en) / 2, name))
    hits.sort()
    cols = []
    for x, name in hits:
        if cols and abs(cols[-1][0] - x) <= 10 and cols[-1][1] == name:
            continue
        cols.append((x, name))
    return cols


def parse_page(page, inherited=None):
    """→ ({age: (min_annual, max_annual)}, mode_columns) — mode columns carry over to continuation pages."""
    lines = page.splitlines()
    data = [(i, row_groups(l)) for i, l in enumerate(lines)]
    data = [(i, g) for i, g in data if g]
    if not data:
        return None, inherited
    header = "\n".join(lines[: data[0][0]])
    cols = mode_columns(header) or (inherited or [])
    # A single annual heading can be centred over the whole four-column table.
    # Apply it to every column only when all rows and both labelled plan types
    # unambiguously establish this layout; mixed modes keep positional logic.
    four_column_annual = (
        bool(mode_columns(header)) and {mode for _, mode in cols} == {"annual"}
        and bool(re.search(r"Basic plan", header, re.I))
        and bool(re.search(r"Policy rider", header, re.I))
        and all(len(groups) == 1 and len(groups[0][1]) == 4 for _, groups in data)
    )
    if len(data) < 8:
        # A final entry-age continuation can contain only one renewal row
        # (e.g. TopCare age 127). Don't drop that cohort's higher premiums,
        # but don't interpret examples or unlabelled fragments as a schedule.
        ages = [groups[0][0] for _, groups in data]
        if not (inherited and four_column_annual
                and re.search(r"\bAttained\s+Age\b", header, re.I)
                and re.search(r"\byears at Policy commencement\b", header, re.I)
                and re.findall(r"\b(?:fe)?male\b", header.lower()) == ["male", "female"] * 2
                and all(lines[i].strip().startswith(str(groups[0][0]) + "*") for i, groups in data)
                and ages == list(range(ages[0], ages[0] + len(ages)))):
            return None, inherited
    # Some tables put ages 0–49 and 50–99 side by side under ONE centred
    # annual label. Matching by distance to it drops the entire right half.
    paired_sex_annual = (
        bool(mode_columns(header)) and {mode for _, mode in cols} == {"annual"}
        and len(re.findall(r"\bAttained\s+Age\b", header, re.I)) == 2
        and re.findall(r"\b(?:fe)?male\b", header.lower()) == ["male", "female"] * 2
        and all(len(groups) == 2 and groups[0][0] < groups[1][0]
                and all(len(values) == 2 for _, values in groups) for _, groups in data)
        and len({age for _, groups in data for age, _ in groups}) == 2 * len(data)
    )
    if four_column_annual or paired_sex_annual:
        is_annual = lambda x: True  # noqa: E731
    elif not cols:
        # no payment-mode label at all: only a single-mode schedule is safe to read as annual
        if re.search(r"Monthly|月繳|半年|季繳|Quarterly|Half", header, re.I):
            return None, inherited
        is_annual = lambda x: True  # noqa: E731
    else:
        def is_annual(x):
            # the value belongs to the nearest label at or to the left of it (labels sit above their columns)
            near = min(cols, key=lambda c: abs(c[0] - x))
            return near[1] == "annual" and abs(near[0] - x) <= 30
    out = {}
    for _, groups in data:
        for age, vals in groups:
            picks = [v for x, v in vals if is_annual(x)]
            if picks:
                lo, hi = min(picks), max(picks)
                prev = out.get(age)
                out[age] = (lo, hi) if prev is None else (min(prev[0], lo), max(prev[1], hi))
    return (out or None), cols


def parse_doc(text):
    basis = "next_birthday" if re.search(r"下次生日|Next Birthday", text, re.I) else "nearest_birthday" if re.search(r"最接近生日|Nearest", text, re.I) else "attained"
    currency = "USD" if re.search(r"美元|USD|US\$", text) and not re.search(r"港元\s*HKD|HKD", text) else "HKD"
    ages = {}
    modes = None  # continuation pages often repeat columns without repeating the payment-mode labels
    for page in text.split("\f"):
        got, modes = parse_page(page, modes)
        if got:
            for a, (lo, hi) in got.items():
                prev = ages.get(a)
                ages[a] = (lo, hi) if prev is None else (min(prev[0], lo), max(prev[1], hi))
    if len(ages) < 20:
        return None, "too few ages"
    ks = sorted(ages)
    if len(ks) != ks[-1] - ks[0] + 1:
        return None, "non-contiguous ages"
    if min(lo for lo, _ in ages.values()) < 50:
        return None, "implausible values"
    # annual columns differ by sex / smoking / basic-vs-rider, never by a payment-mode factor
    if any(hi > lo * 4 for lo, hi in ages.values()):
        return None, "mixed payment modes suspected"
    # compact: consecutive ages from `start`; a single number when min == max
    vals = []
    for a in ks:
        lo, hi = round(ages[a][0], 2), round(ages[a][1], 2)
        vals.append(lo if lo == hi else [lo, hi])
    return {"basis": basis, "currency": currency, "start": ks[0], "annual": vals}, None


def reviewed_fallback(level, pdf, overrides):
    override = overrides.get(level["cert_no"])
    if not override or override.get("source") != level["premium_doc_url"]:
        return None
    if hashlib.sha256(pdf.read_bytes()).hexdigest() != override.get("document_sha256"):
        return None
    if sum(isinstance(override.get(key), list) for key in ("annual", "monthly")) != 1:
        raise ValueError(f'Invalid reviewed premium schedule for {level["cert_no"]}')
    return dict(override)


def resolve_schedule(level, pdf, text, overrides):
    """Use an explicitly prioritised review only for its exact source and bytes."""
    override = overrides.get(level["cert_no"], {})
    if override:
        # A generic extraction of a different issue can look valid but lose
        # form, currency, entry ages or the monthly-only payment basis.
        reviewed = reviewed_fallback(level, pdf, overrides)
        if not reviewed:
            return None, "reviewed URL or PDF changed"
        return reviewed, None
    return parse_doc(text)


def main():
    ap = argparse.ArgumentParser()
    mode = ap.add_mutually_exclusive_group()
    mode.add_argument("--skip-download", action="store_true")
    mode.add_argument("--mirrors", action="store_true", help="read checked-in government PDFs offline, not the live site")
    args = ap.parse_args()
    mirrors = {}
    if args.mirrors:
        manifest = json.loads((REPO / "docs/review/pdf-version-evidence.json").read_text())
        mirrors = {row["document_url"]: REPO / "public" / key.lstrip("/")
                   for key, row in manifest.items() if row.get("document_url") and key.startswith("/docs/brochures/")}
    else:
        CACHE.mkdir(parents=True, exist_ok=True)
    registry = json.loads(REGISTRY.read_text())
    overrides = json.loads(OVERRIDES.read_text()) if OVERRIDES.exists() else {}
    levels = [lv for p in registry["flexi_products"] for lv in p["levels"] if lv["status"] != "withdrawn"]
    flexi, failures = {}, Counter()
    for lv in levels:
        pdf = mirrors[lv["premium_doc_url"]] if args.mirrors else CACHE / f'{lv["cert_no"]}.pdf'
        if not args.skip_download and not args.mirrors:
            urllib.request.urlretrieve(lv["premium_doc_url"], pdf)
        if not pdf.is_file():
            raise FileNotFoundError(f"Missing cached premium schedule: {pdf}")
        txt = subprocess.run(["pdftotext", "-layout", str(pdf), "-"], capture_output=True, text=True, check=True).stdout
        parsed, why = resolve_schedule(lv, pdf, txt, overrides)
        if parsed:
            parsed["source"] = lv["premium_doc_url"]
            effective = re.search(r"Effective Date\s*\(DD/MM/YYYY\)\s*:\s*(\d{1,2})/(\d{1,2})/(\d{4})", txt, re.I)
            if effective:
                day, month, year = effective.groups()
                printed = f"{int(year):04}-{int(month):02}-{int(day):02}"
                if parsed.get("effective_date", printed) != printed:
                    raise ValueError(f'Conflicting premium date: {lv["cert_no"]}')
                parsed["effective_date"] = printed
            flexi[lv["cert_no"]] = parsed
        else:
            failures[(lv["cert_no"], why or "unknown")] += 1
    if not levels or failures or len(flexi) != len(levels):
        raise ValueError(f"Not replacing flexi schedules with incomplete data: {dict(failures)}")
    data = json.loads(OUT.read_text())
    data["flexi"] = flexi
    data["source"]["flexi_note"] = "靈活計劃按各認可級別官方費表列示，月繳不當年繳。基本及附加保費分開，金額可因性別、吸煙習慣、生日及首次投保年齡而異。"
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    print(f"flexi levels parsed: {len(flexi)} / {len(levels)}; skipped: {dict(failures)}")


if __name__ == "__main__":
    main()
