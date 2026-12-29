#!/usr/bin/env python3
"""Deterministic, offline insurance policy register. No source is auto-approved."""
import argparse
import hashlib
import json
import re
import sys
from datetime import date
from pathlib import Path

from policy_register_markdown import render_company, render_index

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "public/data"
GEN = ROOT / "src/lib/generated"
DOCS = ROOT / "docs/maintenance"
REGISTER = DOCS / "policies"
# Registry-only policies do not necessarily have a live catalogue listing.
EXTRA_COMPANIES = {
    "S00015": "Chubb Life", "S00020": "Bupa", "S00030": "Allianz",
    "S00042": "HSBC Life", "S00045": "ZA Insure", "F00029": "Bupa",
    "F00033": "Allianz", "F00035": "Bupa", "F00040": "Bupa",
    "F00076": "HSBC Life", "F00079": "HSBC Life",
}


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def fingerprint(row):
    return hashlib.sha256(json.dumps(row, ensure_ascii=False, sort_keys=True).encode()).hexdigest()


def slug(insurer):
    return re.sub(r"[^a-z0-9]+", "-", insurer.casefold()).strip("-")


def iso(value):
    if not value:
        return None
    zh = re.fullmatch(r"(\d{4})年(\d{1,2})月(\d{1,2})日", value)
    if zh:
        return date(*(int(x) for x in zh.groups())).isoformat()
    return date.fromisoformat(value).isoformat()


def premium_date(value):
    """A printed month is not evidence of an effective day."""
    if value and re.fullmatch(r"[0-9]{4}-(?:0[1-9]|1[0-2])", value):
        return value
    return iso(value)


def link(u):
    return (u or "").split("#")[0]


def cert_bases(p):
    if p["category"] != "medical":
        # A separate high-end card can describe the same certified policy.
        # Only follow explicit mappings here, not free text or teaser links.
        return {code for code in (p.get("plan_official_urls") or {}) if re.fullmatch(r"[SF]\d{5}", code)}
    text = " ".join([p["product_name_zh"], *p["plan_tiers"]])
    return set(p.get("plan_official_urls") or {}) | set(re.findall(r"[SF]\d{5}(?!\d)", text))


def audit(row, info, key):
    """An edited record cannot inherit the previously approved review stamp."""
    if not info:
        return {"review_state": "pending", "checked_at": None}
    if info[key] != fingerprint(row):
        return {"review_state": "changed-since-review", "checked_at": None,
                "limits": "資料已變動，舊覆核不能套用。", "previous_check": info["checked_at"]}
    return {"review_state": info["status"], "checked_at": iso(info["checked_at"]),
            "changes": info["changes"], "limits": info["limits"]}


def metadata():
    mapping = {}
    for path in sorted((DOCS / "policy-metadata").glob("*.json")):
        for key, value in read(path).items():
            if key in mapping and mapping[key] != value:
                raise ValueError(f"Conflicting manual version evidence for {key} in {path}")
            if value.get("effective_date"):
                (premium_date if value.get("role") == "premium" else iso)(value["effective_date"])
            if "embedded_premium_date" in value:
                if value.get("role") != "brochure" or not premium_date(value["embedded_premium_date"]):
                    raise ValueError(f"Invalid embedded rate date for {key}")
            if "cross_check_for" in value:
                if not (key.startswith("https://") and value.get("version") and value.get("note")
                        and iso(value.get("checked_at")) and re.fullmatch(r"[a-f0-9]{64}", value.get("sha256") or "")):
                    raise ValueError(f"Missing dated official cross-check evidence: {key}")
                if not all(type(i) is int and i >= 1 for i in value.get("pages", [])):
                    raise ValueError(f"Invalid physical page in {key}")
            mapping[key] = value
    return mapping


def recorded_manifest():
    """Read the pinned public index as data; never execute TypeScript."""
    source = (GEN / "pdf-manifest.ts").read_text(encoding="utf-8")
    prefix, separator, payload = source.partition(" = ")
    if not separator or not prefix.endswith("PDF_DOCUMENT_HASHES: Readonly<Record<string, string>>"):
        raise ValueError("Unknown PDF manifest format")
    entries = json.loads(payload.strip().removesuffix(";"))
    if not isinstance(entries, dict) or not entries or not all(
        key.startswith("/docs/brochures/") and re.fullmatch(r"[a-f0-9]{64}", value or "")
        for key, value in entries.items()
    ):
        raise ValueError("Invalid PDF manifest")
    return entries


class Register:
    def __init__(self, *, metadata_only=False):
        self.recorded = recorded_manifest() if metadata_only else None
        self.manual = metadata()
        self.versions = read(ROOT / "docs/review/pdf-version-evidence.json")
        self.stamps = read(DOCS / "policy-audits.json")
        vhis = read(DATA / "vhis-plans.json")
        self.registry = {p["cert_base"]: p for p in vhis["standard_plans"] + vhis["flexi_products"]}
        self.anchors = read(GEN / "vhis-wording.json")
        self.supplements = read(GEN / "vhis-supplements.json")
        self.premiums = {}
        for path in sorted((GEN / "vhis-anchors").glob("*.json")):
            self.premiums.update(read(path))
        self.mirrors = {}
        for local, info in self.versions.items():
            url = info.get("document_url")
            if url:
                self.mirrors.setdefault(url, []).append(local)
        self.hashes = {}

    def document(self, name, **extra):
        local = name if name.startswith("/docs/") else None
        evidence = self.versions.get(local, {})
        url = evidence.get("document_url") if local else name
        info = self.manual.get(name) or self.manual.get(url, {})
        expected = info.get("sha256") or evidence.get("sha256")
        status = evidence.get("status", "external" if url else "unresolved")
        if local:
            if local not in self.hashes:
                path = (ROOT / "public" / local[1:]).resolve()
                if not path.is_relative_to((ROOT / "public/docs").resolve()):
                    raise ValueError(f"Invalid local document {name}")
                if self.recorded is not None:
                    if local not in self.recorded:
                        raise ValueError(f"Missing recorded PDF fingerprint: {local}")
                    self.hashes[local] = self.recorded[local]
                else:
                    self.hashes[local] = hashlib.sha256(path.read_bytes()).hexdigest() if path.is_file() else None
            actual = self.hashes[local]
            if expected and (actual != expected or evidence.get("sha256", expected) != expected):
                raise ValueError(f"Changed mirror {local}: check the issuer and update version evidence first")
            if not actual:
                status = "missing"
            expected = actual
        role = "other" if local or ".pdf" in (url or "").lower() else "web"
        result = dict(local_path=local, official_url=url or None, source_url=evidence.get("source_url"),
                      sha256=expected, cert=None,
                      effective_date=(premium_date if info.get("role") == "premium" else iso)(info.get("effective_date")),
                      plan_effective_date=None, version=info.get("version"), role=info.get("role", role),
                      checked_at=iso(evidence.get("checked_at") if local else info.get("checked_at")), source_status=status,
                      fields=[], pages=[], note=info.get("note") or evidence.get("scope"))
        if info.get("embedded_premium_date"):
            result["embedded_premium_date"] = premium_date(info["embedded_premium_date"])
        if "supplement_for" in info:
            result["supplement_for"] = info["supplement_for"]
        result.update(extra)
        if "supplement_sections" in info:
            # One insurer PDF can contain several amendments with different
            # commencement dates. The document code is not an effective date.
            sections = info["supplement_sections"]
            if not (info.get("supplement_for") and info.get("version") and sections and
                    not info.get("effective_date") and all(s.get("label") and iso(s.get("effective_date")) and
                    isinstance(s.get("page"), int) and s["page"] > 0 for s in sections)):
                raise ValueError(f"Invalid embedded supplementary wording: {name}")
            result["supplement_sections"] = sections
            result["version"] = info["version"]
            result["effective_date"] = None
        return result

    def product(self, p, bases, standalone=False):
        """Build an inverse index: external file -> every local field and page using it."""
        docs = {}
        aliases = {}
        stamps = {}
        for base in sorted(bases):
            plan = self.registry[base]
            stamps[base] = audit(plan, self.stamps["registry"].get(base), "registry_sha256")
            stamps[base].update(
                registry_sha256=fingerprint(plan), plan_name=plan.get("name_zh") or plan.get("name_en"),
                registry_status=plan.get("status"),
                level_statuses=sorted({level["status"] for level in plan.get("levels", [plan]) if level.get("status")}),
                issuer_page=(p.get("plan_official_urls") or {}).get(base),
            )
            for l in plan.get("levels", [plan]):
                cert = l["cert_no"]
                for note in self.supplements.get(cert, []):
                    local = note["localUrl"]
                    # Some amendments apply at the individual policy's inception,
                    # not on a calendar date. Do not substitute the tariff date.
                    at_inception = note["effectiveDate"] == "保單生效日"
                    day = None if at_inception else iso(note["effectiveDate"])
                    doc = docs.get(local) or self.document(local, registry_status=l["status"],
                                                           version=note["label"], effective_date=day)
                    if doc.get("supplement_for"):
                        targets = doc["supplement_for"]
                        targets = [targets] if isinstance(targets, str) else targets
                        sections = doc.get("supplement_sections")
                        if sections:
                            anchors = [{"label": item["label"], "page": item["page"],
                                        "effective_date": item["effectiveDate"]}
                                       for item in self.supplements[cert] if item["localUrl"] == local]
                            valid = sections == anchors and len({x["label"] for x in sections}) == len(sections)
                        else:
                            valid = day == doc["effective_date"] and doc["version"] == note["label"]
                        if cert not in targets or not valid:
                            raise ValueError(f"Wrong VHIS certificate for supplement: {cert} {local}")
                        if at_inception:
                            doc["effective_basis"] = "policy-inception"
                    else:  # A transfer notice is not a change to the policy terms.
                        doc["cert"] = cert
                    if note["sha256"] != doc["sha256"] or note["officialUrl"] != doc["official_url"]:
                        raise ValueError(f"Stale VHIS supplement: {cert} {local}")
                    doc["fields"].append(f"vhis-supplements.json:{cert}")
                    doc["pages"].append(note["page"])
                    doc["has_registry_highlight"] = True
                    docs[local] = doc
                    aliases[note["officialUrl"]] = local
                for key, kind, anchors in [("plan_doc_url", "policy", self.anchors),
                                           ("premium_doc_url", "premium", self.premiums)]:
                    url = l[key]
                    if not url:
                        continue
                    anchor = anchors.get(cert, {})
                    if anchor and anchor["officialUrl"] != url:
                        raise ValueError(f"Stale VHIS {kind} URL: {cert}")
                    candidates = self.mirrors.get(url, [])
                    name = anchor.get("localUrl") or (candidates[0] if len(candidates) == 1 else url)
                    doc = self.document(name, role=kind, version=cert, cert=cert,
                                        plan_effective_date=iso(l.get("effective_date_zh")),
                                        level=l.get("level_zh"), registry_status=l["status"])
                    if kind == "premium":
                        doc["effective_date"] = premium_date(anchor.get("effectiveDate"))
                    # For wording keep only an independently dated edition from
                    # the metadata. A registry reprice need not revise the policy.
                    if anchor and (anchor["sha256"] != doc["sha256"] or url != doc["official_url"]):
                        raise ValueError(f"Wrong VHIS {kind} mirror: {cert}")
                    if kind == "policy" and anchor:
                        doc["pages"] = [anchor["page"]] + [r["page"] for r in anchor.get("ageBands", [])]
                        doc["fields"].append(f"vhis-wording.json:{cert}")
                        for idx, clause in enumerate(anchor.get("clauses", [])):
                            doc["pages"].append(clause["page"])
                            doc["fields"].append(f"vhis-wording.json:{cert}.clauses[{idx}]")
                    if kind == "premium" and anchor:
                        monthly = anchor.get("monthly", {})
                        blocks = [anchor, anchor.get("laterEntry", {}), anchor.get("rider", {}), anchor.get("smoker", {})]
                        issuer = monthly.get("issuer")
                        if issuer:
                            # The government's annual document may contain only a payment
                            # factor. Direct the next reviewer to the actual monthly file.
                            key_monthly = issuer["localUrl"]
                            printed = self.document(key_monthly, role="premium", cert=cert,
                                                    effective_date=iso(issuer["effectiveDate"]),
                                                    level=l.get("level_zh"), period="monthly",
                                                    currency=anchor["currency"], scope=issuer["scope"])
                            if (issuer["cert"] != cert or issuer["effectiveDate"] != anchor["effectiveDate"] or
                                    issuer["sha256"] != printed["sha256"] or
                                    issuer["officialUrl"] != printed["official_url"]):
                                raise ValueError(f"Wrong VHIS monthly table: {cert}")
                            if key_monthly in docs:
                                # Shared booklet: preserve the reverse reference for
                                # every level instead of retaining just the last one.
                                previous = docs[key_monthly]
                                if previous["effective_date"] != printed["effective_date"]:
                                    raise ValueError(f"Conflicting tariffs for {key_monthly}")
                                printed = previous
                                printed["cert"] += " / " + cert
                                printed["level"] += " / " + l["level_zh"]
                            printed["pages"].extend(r[0] for r in monthly["rows"] if r)
                            printed["fields"].append(f"vhis-anchors/{base}.json:{cert}.monthly")
                            printed["has_registry_highlight"] = True
                            docs[key_monthly] = printed
                            aliases[issuer["officialUrl"]] = key_monthly
                        else:
                            blocks.append(monthly)
                        blocks.extend(anchor.get("additionalEntries", []))
                        doc["pages"] = [r[0] for block in blocks for r in block.get("rows", []) if r]
                        if l["status"] != "withdrawn":
                            doc["fields"].append(f"vhis-premiums.json:{base if base.startswith('S') else cert}")
                        doc["fields"].append(f"vhis-anchors/{base}.json:{cert}")
                        doc.update(period=anchor["period"], currency=anchor["currency"], scope=anchor.get("scope"))
                    doc["fields"].append(f"vhis-plans.json:{cert}.{key}")
                    doc["has_registry_highlight"] = bool(anchor)
                    docs[name] = doc
                    aliases[url] = name

        def bind(u, *fields, page=None, record=None):
            url = link(u)
            if not url:
                return
            name = aliases.get(url, url)
            if name not in docs:
                docs[name] = self.document(name)
            doc = docs[name]
            doc["fields"].extend(k for k in fields if k)
            if page:
                doc["pages"].append(page)
            if record:
                # Keep just the index, title and fingerprint; no duplicate policy passages.
                doc.setdefault("references", {})[fields[0]] = dict(
                    page=page, target=record.get("item") or record.get("claim_field"),
                    record_sha256=fingerprint(record))

        for key in ("coverage", "citations"):
            for i, entry in enumerate(p.get(key, [])):
                bind(entry.get("source_url") or entry.get("url"), f"{key}[{i}]", entry.get("claim_field"),
                     page=entry.get("page"), record=entry)
        for path, doc in docs.items():
            if doc.get("official_url"):
                aliases[doc["official_url"]] = path
        urls = set()
        for key, url in [("official_buy_url", p.get("official_buy_url")), *[
                (f"plan_official_urls.{b}", u) for b, u in (p.get("plan_official_urls") or {}).items()]]:
            if url:
                urls.add(url)
                bind(url, key)
        if not urls:
            urls.update(d["source_url"] for d in docs.values() if d["source_url"])
        for i, u in enumerate(p.get("source_urls", [])):
            bind(u, f"source_urls[{i}]")
        # Other official editions used to check the canonical policy. Do not count
        # an insurer's copy as a second certification or imply a website mirror.
        for url, info in self.manual.items():
            if info.get("cross_check_for") != p["id"]:
                continue
            partner = info.get("compared_to")
            if partner and partner not in bases:
                raise ValueError(f"Wrong product for corroborating source: {partner} {url}")
            if url in aliases and aliases[url] != url:
                # A comparison copy can become cited directly in a later round.
                # Bind its reviewed pages to the same bytes, never to a new
                # edition at a reused URL. Preserve the original provenance.
                document = docs[aliases[url]]
                if not (document.get("official_url") == url and document.get("local_path")
                        and document.get("sha256") == info["sha256"]
                        and document.get("role") == info.get("role")):
                    raise ValueError(f"Conflicting mirrored cross-check: {url}")
            else:
                document = docs.setdefault(url, self.document(url))
                document.update(checked_at=iso(info["checked_at"]), source_status="official-comparison-only",
                                source_url=info.get("source_url"))
            document["pages"].extend(info.get("pages", []))
            document["fields"].append(f"certifications.{partner}" if partner else "cross-check")
        examples = []
        for i, sample in enumerate([p.get("premium_sample"), *p.get("premium_trials", [])]):
            if not sample:
                continue
            field = "premium_sample" if not i else f"premium_trials[{i-1}]"
            bind(sample["source"], field)
            # A calculator timestamp is not an offer deadline. Keep both, and
            # index the exact affected rows so future edits can find them.
            qualifiers = {}
            if sample.get("observationOnly"):
                qualifiers["observation_only"] = True
            if "groupOfferUntil" in sample:
                qualifiers["group_offer_until"] = iso(sample["groupOfferUntil"])
            if "trialOffer" in sample:
                offer = sample["trialOffer"]
                bind(offer["source"], field + ".trialOffer")
                qualifiers["trial_offer"] = dict(valid_until=iso(offer["validUntil"]),
                                                 deadline_type=offer.get("deadlineType", "issue-and-effective"),
                                                 source=offer["source"])
                if "evidence" in offer:
                    qualifiers["trial_offer"]["evidence"] = offer["evidence"]
            for j, row in enumerate(sample["rows"]):
                row_field = f"{field}.rows[{j}]"
                bind(row.get("source"), row_field)
                if "tableOffer" in row:
                    offer = row["tableOffer"]
                    bind(offer["source"], row_field + ".tableOffer")
                    qualifiers.setdefault("table_offers", []).append(dict(
                        field=row_field, plan=row["plan"], valid_until=iso(offer["validUntil"]), source=offer["source"]))
            examples.append(dict(field=field, method=sample["method"], checked_at=iso(sample["checked"]),
                                 scenario=sample["scenario"], conditions=sample["conditions"],
                                 source=sample["source"], rows=len(sample["rows"]), sha256=fingerprint(sample),
                                 **qualifiers))
        policy_ids = {d["cert"] for d in docs.values() if d["role"] == "policy" and d["cert"]}
        for d in docs.values():
            if "supplement_for" in d:
                targets = d["supplement_for"]
                if isinstance(targets, str):
                    targets = [targets]
                # Retain every reference if different levels share one file.
                bound = {f.split(":", 1)[1] for f in d["fields"] if f.startswith("vhis-supplements.json:")}
                if (not targets or len(set(targets)) != len(targets) or not set(targets) <= policy_ids
                        or ((bound or len(targets) > 1) and set(targets) != bound)
                        or d["cert"] or d["role"] != "policy"
                        or (d.get("supplement_sections") and set(targets) != bound)
                        or (not d["effective_date"] and not d.get("supplement_sections")
                            and d.get("effective_basis") != "policy-inception")
                        or not d["sha256"] or not d["local_path"] or not d["official_url"]):
                    raise ValueError(f"Unbound or undated supplementary wording: {d['local_path']}")
            d["fields"] = sorted(set(d["fields"]))
            d["pages"] = sorted(set(d["pages"]))
        state = next(iter(stamps.values())) if standalone else audit(
            p, self.stamps["products"].get(p["id"]), "catalogue_sha256")
        fields = {k: fingerprint(value) for k, value in p.items()
                  if k not in {"coverage", "citations", "premium_sample", "premium_trials"}} if not standalone else {}
        return dict(id=p["id"], name=p["product_name_zh"], category=p["category"], **state,
                    status=p.get("record_status") or "unspecified", version=p.get("source_document_version"),
                    canonical_product_id=p.get("canonical_product_id"),
                    official_urls=sorted(urls), premium_examples=examples, certifications=stamps,
                    catalogue_sha256=None if standalone else fingerprint(p), field_hashes=fields,
                    documents=sorted(docs.values(), key=lambda d: (
                        d["cert"] or "", ["policy", "premium", "brochure", "promotion", "calculator", "other", "web"].index(d["role"]),
                        d["official_url"] or d["local_path"] or "")))

    def build(self):
        companies, linked, aliases = {}, {}, []
        for p in read(DATA / "insurance-data.json")["products"]:
            company = companies.setdefault(slug(p["insurer"]), dict(
                schema_version=1, insurer=p["insurer"], insurer_zh=p["insurer_zh"], products=[]))
            if company["insurer"] != p["insurer"]:
                raise ValueError("Conflicting company slugs")
            bases = cert_bases(p)
            for base in bases:
                if p["category"] != "medical":
                    aliases.append((base, p["insurer"], p["id"]))
                elif base in linked:
                    raise ValueError(f"Duplicate catalogue owner of {base}")
                else:
                    linked[base] = p["insurer"]
            company["products"].append(self.product(p, bases))
        for base, insurer, product_id in aliases:
            if linked.get(base) != insurer:
                raise ValueError(f"{product_id}: no matching medical catalogue owner for {base}")
        for base in sorted(self.registry.keys() - linked.keys()):
            r = self.registry[base]
            if base not in EXTRA_COMPANIES:
                raise ValueError(f"New unassigned certified plan {base} ({r['company_en']}); verify owner")
            p = dict(id="vhis-" + base, category="medical-registry", product_name_zh=r["name_zh"],
                     record_status=r["status"], source_document_version=base)
            companies[slug(EXTRA_COMPANIES[base])]["products"].append(self.product(p, [base], True))
        product_ids = {p["id"] for company in companies.values() for p in company["products"]}
        for url, info in self.manual.items():
            if "cross_check_for" in info and info["cross_check_for"] not in product_ids:
                raise ValueError(f"Unknown cross-check product for {url}")
        for company in companies.values():
            company["products"].sort(key=lambda item: item["id"])
        return companies


def render(companies):
    files = {"README.md": render_index(companies)}
    for key, row in companies.items():
        files[key + ".json"] = json.dumps(row, indent=2, ensure_ascii=False) + "\n"
        files[key + ".md"] = render_company(row, key)
    return files


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="fail if saved registers differ")
    parser.add_argument("--metadata-only", action="store_true", help="check against recorded hashes, not private PDF bytes")
    args = parser.parse_args()
    if args.metadata_only:
        if not args.check:
            parser.error("--metadata-only requires --check; public data cannot generate new registers")
        print("Public metadata comparison only. PDF bytes are NOT checked.")
    companies = Register(metadata_only=args.metadata_only).build()
    files = render(companies)
    if not args.check:
        REGISTER.mkdir(parents=True, exist_ok=True)
    stale = []
    for name, value in files.items():
        path = REGISTER / name
        if not path.exists() or path.read_text(encoding="utf-8") != value:
            if args.check:
                stale.append(name)
            else:
                path.write_text(value, encoding="utf-8")
    stale += sorted(p.name for p in REGISTER.glob("*") if p.suffix in (".json", ".md") and p.name not in files)
    if stale:
        print("Outdated/unexpected policy registers:", *stale, file=sys.stderr)
        return 1
    print(f"{len(companies)} insurers, {sum(len(c['products']) for c in companies.values())} product/registry records")
    return 0


if __name__ == "__main__":
    sys.exit(main())
