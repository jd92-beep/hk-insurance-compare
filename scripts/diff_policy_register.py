#!/usr/bin/env python3
"""Compare saved maintenance registers, without fetching or modifying anything."""
import argparse
from collections import Counter
import hashlib
import json
import sys
from pathlib import Path

PRODUCT_KEYS = ("name", "canonical_product_id", "category", "status", "review_state", "checked_at", "version", "official_urls",
                "catalogue_sha256", "field_hashes", "premium_examples", "certifications", "changes", "limits", "documents")
DOCUMENT_KEYS = ("local_path", "official_url", "source_url", "sha256", "cert", "supplement_for", "supplement_sections", "effective_basis", "effective_date", "version",
                 "role", "fields", "pages", "plan_effective_date", "embedded_premium_date", "registry_status", "source_status",
                 "checked_at", "level", "period", "currency", "note", "scope", "has_registry_highlight", "references")
MISSING = object()


def load(path):
    path = Path(path)
    files = sorted(path.glob("*.json")) if path.is_dir() else [path]
    if not files:
        raise ValueError(f"no JSON files in {path}")
    result = {}
    for file in files:
        with file.open(encoding="utf-8") as f:
            report = json.load(f)
        if not isinstance(report, dict) or report.get("schema_version") != 1 or not isinstance(report.get("insurer"), str) or not isinstance(report.get("products"), list):
            raise ValueError(f"invalid schema version 1 report: {file}")
        insurer = report["insurer"]
        if insurer in result:
            raise ValueError(f"duplicate insurer {insurer!r}: {file}")
        products = {}
        for product in report["products"]:
            if not isinstance(product, dict) or not isinstance(product.get("id"), str) or not product["id"]:
                raise ValueError(f"invalid product ID in {file}")
            if product["id"] in products:
                raise ValueError(f"duplicate product ID {product['id']!r} in {file}")
            if not isinstance(product.get("documents", []), list) or any(not isinstance(d, dict) for d in product.get("documents", [])):
                raise ValueError(f"invalid documents in {file}: {product['id']}")
            products[product["id"]] = product
        result[insurer] = {"file": str(file), "products": products,
                           "insurer_zh": report.get("insurer_zh", MISSING)}
    return result


def source(doc, index):
    keys = ("cert", "supplement_for", "supplement_sections", "effective_basis", "role", "version", "plan_effective_date", "embedded_premium_date", "effective_date",
            "checked_at", "source_status", "local_path", "official_url", "source_url", "sha256", "fields", "pages")
    return {"document_index": index, **{k: doc.get(k) for k in keys}}


def sources(product):
    if product is None:
        return []
    return [source(doc, i) for i, doc in enumerate(product.get("documents", []))]


def walk(old, new, path=""):
    if old is MISSING and new is MISSING:
        return
    if old is not MISSING and new is not MISSING and type(old) is type(new):
        if isinstance(old, dict):
            for key in sorted(old.keys() | new.keys()):
                yield from walk(old.get(key, MISSING), new.get(key, MISSING), f"{path}.{key}" if path else key)
            return
        if isinstance(old, list):
            for i in range(max(len(old), len(new))):
                yield from walk(old[i] if i < len(old) else MISSING, new[i] if i < len(new) else MISSING, f"{path}[{i}]")
            return
        if old == new:
            return
    yield {"field": path, "old_present": old is not MISSING, "old": None if old is MISSING else old,
           "new_present": new is not MISSING, "new": None if new is MISSING else new}


def normalized(product):
    obj = {k: product[k] for k in PRODUCT_KEYS if k in product and k != "documents"}
    if "documents" in product:
        obj["documents"] = [{k: d[k] for k in DOCUMENT_KEYS if k in d} for d in product["documents"]]
    return obj


def compare(old_path, new_path):
    old, new = load(old_path), load(new_path)
    changes = []
    companies = []
    for insurer in sorted(old.keys() | new.keys()):
        old_company, new_company = old.get(insurer), new.get(insurer)
        company_delta = list(walk(old_company["insurer_zh"] if old_company else MISSING,
                                  new_company["insurer_zh"] if new_company else MISSING, "insurer_zh"))
        if old_company is None or new_company is None or company_delta:
            companies.append({"insurer": insurer, "old_present": old_company is not None,
                              "new_present": new_company is not None, "changes": company_delta})
        a, b = old.get(insurer, {}).get("products", {}), new.get(insurer, {}).get("products", {})
        for product_id in sorted(a.keys() | b.keys()):
            before, after = a.get(product_id), b.get(product_id)
            if before is None or after is None:
                delta = [{"field": "product", "old_present": before is not None, "old": normalized(before) if before else None,
                          "new_present": after is not None, "new": normalized(after) if after else None}]
            else:
                delta = list(walk(normalized(before), normalized(after)))
            if delta:
                changes.append({"insurer": insurer, "product_id": product_id, "changes": delta,
                                "old_sources": sources(before), "new_sources": sources(after),
                                "old_register": old.get(insurer, {}).get("file"), "new_register": new.get(insurer, {}).get("file")})
    return {"mode": "compare", "changed": bool(changes or companies), "companies": companies, "products": changes}


def pdf_digest(candidate):
    with open(candidate, "rb") as f:
        if f.read(5) != b"%PDF-":
            raise ValueError("candidate does not start with a PDF signature")
        f.seek(0)
        h = hashlib.sha256()
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def page_signatures(path):
    """Local comparison aid only, not evidence of contractual equivalence."""
    try:
        import fitz
    except ImportError as e:
        raise ValueError("--baseline requires PyMuPDF; omit it for a file hash check only") from e
    pages = []
    try:
        with fitz.open(path) as pdf:
            if not pdf.is_pdf or pdf.needs_pass or not len(pdf):
                raise ValueError("cannot inspect an empty or locked PDF")
            for page in pdf:
                # Render too: a changed scan, superscript or table column can
                # preserve the entire selectable text layer.
                scale = min(1.5, 1800 / max(page.rect.width, page.rect.height))
                pix = page.get_pixmap(matrix=fitz.Matrix(scale, scale), alpha=False, annots=True)
                text = hashlib.sha256(page.get_text().encode("utf-8")).digest()
                image = hashlib.sha256(pix.samples).digest()
                pages.append((text, image, tuple(page.rect), page.rotation))
                del pix
    except (RuntimeError, ValueError, ZeroDivisionError) as exc:
        raise ValueError(f"cannot compare pages in {path}: {exc}") from exc
    return pages


def page_delta(before, after):
    old_counts, new_counts = Counter(before), Counter(after)
    positions = {value: n for n, value in enumerate(after, 1)}
    different = []
    for index in range(max(len(before), len(after))):
        old = before[index] if index < len(before) else None
        new = after[index] if index < len(after) else None
        if old == new:
            continue
        row = {"page": index + 1, "baseline_present": old is not None, "candidate_present": new is not None}
        if old and new:
            row.update(text_changed=old[0] != new[0], appearance_changed=old[1:] != new[1:])
        if old and old_counts[old] == new_counts[old] == 1:
            row["possible_new_page"] = positions[old]
        different.append(row)
    return {"old_pages": len(before), "new_pages": len(after), "differences": different}


def compare_pdf(report_path, candidate, selector, value, baseline=None):
    reports = load(report_path)
    if len(reports) != 1:
        raise ValueError("PDF comparison requires exactly one company report")
    digest = pdf_digest(candidate)
    insurer, report = next(iter(reports.items()))
    hits, other_copies = [], []
    for product_id, product in sorted(report["products"].items()):
        for i, doc in enumerate(product.get("documents", [])):
            old_hash = doc.get("sha256")
            if doc.get(selector) != value:
                # A seemingly "new" file may match an older tariff retained
                # for discrepancy checks, or be shared with another product.
                if isinstance(old_hash, str) and old_hash.lower() == digest:
                    other_copies.append({"product_id": product_id, "source": source(doc, i)})
            else:
                if old_hash is not None and (not isinstance(old_hash, str) or len(old_hash) != 64 or any(c not in "0123456789abcdefABCDEF" for c in old_hash)):
                    raise ValueError(f"invalid saved SHA-256 at {product_id} documents[{i}]")
                status = "unknown" if old_hash is None else ("same" if old_hash.lower() == digest else "changed")
                hits.append({"insurer": insurer, "product_id": product_id, "status": status,
                             "candidate_sha256": digest, "source": source(doc, i)})
    if not hits:
        raise ValueError(f"no exact {selector} match for {value!r}")
    result = {"mode": "pdf", "report": report["file"], "candidate": str(candidate), "selector": {selector: value},
              "changed": any(hit["status"] == "changed" for hit in hits), "matches": hits,
              "other_recorded_copies": other_copies}
    if baseline is not None:
        original = pdf_digest(baseline)
        if any(original != (hit["source"]["sha256"] or "").lower() for hit in hits):
            raise ValueError("baseline must match the recorded SHA-256 for every selected document")
        prior = page_signatures(baseline)
        pages = page_delta(prior, prior if original == digest else page_signatures(candidate))
        result["page_check"] = pages
        changed = {row["page"] for row in pages["differences"]}
        for hit in hits:
            doc = report["products"][hit["product_id"]]["documents"][hit["source"]["document_index"]]
            refs = doc.get("references", {})
            hit["affected_references"] = {key: ref for key, ref in refs.items() if ref.get("page") in changed}
            # Coverage references are page-specific. An unpaged fee table,
            # announcement or batch of anchors still needs a complete review.
            hit["other_fields_to_review"] = [key for key in doc.get("fields", []) if not refs.get(key, {}).get("page")]
    return result


def edition(doc):
    keys = ("role", "cert", "supplement_for", "supplement_sections", "effective_basis", "version", "plan_effective_date", "embedded_premium_date", "effective_date", "source_status")
    return " · ".join(f"{k}={doc[k]}" for k in keys if doc.get(k)) or "no edition recorded"


def render(result):
    lines = []
    if result["mode"] == "compare":
        lines.append(f"# Register comparison: {len(result['products'])} impacted product(s)")
        for company in result["companies"]:
            lines.append(f"\n## Company {company['insurer']}")
            lines.append(f"- Present: {company['old_present']} → {company['new_present']}")
            for c in company["changes"]:
                before = json.dumps(c["old"], ensure_ascii=False) if c["old_present"] else "<missing>"
                after = json.dumps(c["new"], ensure_ascii=False) if c["new_present"] else "<missing>"
                lines.append(f"- `{c['field']}`: {before} → {after}")
        for p in result["products"]:
            lines.append(f"\n## {p['insurer']} / {p['product_id']}")
            for c in p["changes"]:
                before = json.dumps(c["old"], ensure_ascii=False) if c["old_present"] else "<missing>"
                after = json.dumps(c["new"], ensure_ascii=False) if c["new_present"] else "<missing>"
                lines.append(f"- `{c['field']}`: {before} → {after}")
            lines.append(f"- Old sources: {json.dumps(p['old_sources'], ensure_ascii=False)}")
            lines.append(f"- New sources: {json.dumps(p['new_sources'], ensure_ascii=False)}")
    else:
        lines.append(f"# Candidate PDF SHA-256 comparison: {result['candidate']}")
        if result.get("other_recorded_copies"):
            lines.append("Same bytes under another source (possibly historical; check applicability before updating):")
            for copy in result["other_recorded_copies"]:
                doc = copy["source"]
                lines.append(f"- {copy['product_id']} · {edition(doc)} · {doc.get('official_url') or doc.get('local_path')}")
        if "page_check" in result:
            pages = result["page_check"]
            lines.append(f"PDF pages: {pages['old_pages']} → {pages['new_pages']}. Text/render hints only; recheck the complete version.")
            for row in pages["differences"]:
                flags = [name for name in ("text", "appearance") if row.get(name + "_changed")]
                if not row["candidate_present"]:
                    flags.append("old position missing")
                if not row["baseline_present"]:
                    flags.append("new position")
                if row.get("possible_new_page"):
                    flags.append(f"old page may now be p.{row['possible_new_page']}")
                lines.append(f"- p.{row['page']}: {', '.join(flags)}")
        for hit in result["matches"]:
            if "affected_references" in hit:
                lines.append(f"## {hit['product_id']} · {hit['status']}")
                lines.append(f"- Stored edition: {edition(hit['source'])}")
                for key, ref in hit["affected_references"].items():
                    lines.append(f"- p.{ref['page']} → {key} → {ref.get('target') or key}")
                lines.append("- Also review: " + (", ".join(hit["other_fields_to_review"]) or "—"))
                continue
            lines.append(f"- {hit['insurer']} / {hit['product_id']}: **{hit['status']}**; candidate SHA-256 `{hit['candidate_sha256']}`; source: {json.dumps(hit['source'], ensure_ascii=False)}")
    return "\n".join(lines)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    diff = sub.add_parser("compare", help="compare two saved JSON files or two directories")
    diff.add_argument("old")
    diff.add_argument("new")
    diff.add_argument("--json", action="store_true")
    pdf = sub.add_parser("pdf", help="compare a downloaded PDF against saved SHA-256")
    pdf.add_argument("report")
    pdf.add_argument("candidate")
    pdf.add_argument("--baseline", help="original PDF matching the saved SHA-256; add page and field comparison (PyMuPDF)")
    selection = pdf.add_mutually_exclusive_group(required=True)
    selection.add_argument("--local-path")
    selection.add_argument("--official-url")
    pdf.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)
    try:
        if args.command == "compare":
            result = compare(args.old, args.new)
        else:
            selector = "local_path" if args.local_path is not None else "official_url"
            result = compare_pdf(args.report, args.candidate, selector, getattr(args, selector), args.baseline)
        print(json.dumps(result, ensure_ascii=False, indent=2) if args.json else render(result))
        return 1 if result["changed"] else 0
    except (OSError, ValueError, json.JSONDecodeError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
