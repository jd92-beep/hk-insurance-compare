"""Exercise real, offline policy data rather than only schema examples."""
import json
import os
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import build_policy_register as reg
import diff_policy_register as diff
import policy_register_markdown as policy_md


class PolicyRegisterTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.companies = reg.Register(metadata_only=os.environ.get("PDF_TEST_SCOPE") == "public").build()
        cls.products = {p["id"]: p for c in cls.companies.values() for p in c["products"]}

    def test_recorded_manifest_does_not_obscure_missing_or_changed_fingerprints(self):
        path = "/docs/brochures/sunlife-term-en-0825.pdf"
        register = reg.Register(metadata_only=True)
        del register.recorded[path]
        with self.assertRaisesRegex(ValueError, "Missing recorded PDF fingerprint"):
            register.document(path)
        register.recorded[path] = "0" * 64
        with self.assertRaisesRegex(ValueError, "Changed mirror"):
            register.document(path)

    def test_registry_repricing_keeps_the_independent_wording_date_and_supplements(self):
        s = self.products["vhis-S00042"]
        main = next(d for d in s["documents"] if d["role"] == "policy" and d["cert"])
        self.assertEqual(main["effective_date"], "2021-03-29")
        self.assertEqual(main["plan_effective_date"], "2026-11-30")
        self.assertEqual({d["effective_date"] for d in s["documents"] if d.get("supplement_for")},
                         {"2021-12-06", "2023-02-06"})
        f = self.products["vhis-F00076"]
        branch = next(d for d in f["documents"] if d["role"] == "policy" and d["cert"] == "F00076-02-000-02")
        self.assertTrue({31, 49, 52, 62}.issubset(branch["pages"]))
        self.assertIsNone(branch["effective_date"])  # the cover month is not an effective date
        self.assertIn("vhis-wording.json:F00076-02-000-02.clauses[1]", branch["fields"])

    def test_embedded_fee_dates_do_not_redate_the_whole_brochure(self):
        p = self.products["accident-manulife-take-care"]
        books = [d for d in p["documents"] if d.get("embedded_premium_date")]
        self.assertEqual(len(books), 4)
        fees = policy_md._date_summary(p, "premium")
        for book in books:
            expected = "2018-03-26" if "MKTPP112" in book["version"] else "2018-11-05"
            self.assertEqual(book["role"], "brochure")
            self.assertIsNone(book["effective_date"])
            self.assertIsNone(book["plan_effective_date"])
            self.assertEqual(diff.source(book, 0)["embedded_premium_date"], expected)
            self.assertIn("冊內參考表：" + expected, fees)
            self.assertNotIn(expected, policy_md._date_summary(p, "policy"))

    def test_liberty_shared_amendments_include_both_levels_and_relative_start(self):
        product = self.products["medical-liberty-international"]
        extras = [d for d in product["documents"] if d.get("supplement_for")]
        self.assertEqual(len(extras), 8)
        for code in ("F00047", "F00048"):
            targets = [f"{code}-01-000-02", f"{code}-01-001-02"]
            amendments = [d for d in extras if d["supplement_for"] == targets]
            self.assertEqual(len(amendments), 2)
            for d in amendments:
                self.assertIsNone(d["cert"])
                for target in targets:
                    self.assertIn("vhis-supplements.json:" + target, d["fields"])
            tax = next(d for d in amendments if d["version"] == "稅項補充")
            self.assertIsNone(tax["effective_date"])
            self.assertEqual(diff.source(tax, 0)["effective_basis"], "policy-inception")
            hospital = next(d for d in amendments if d["version"] == "醫院定義補充")
            self.assertEqual(hospital["effective_date"], "2023-04-01")

    def test_asia_issuer_versions_are_distinct_from_each_embedded_amendment_date(self):
        product = self.products["medical-asia-insurance"]
        docs = [d for d in product["documents"] if d.get("supplement_sections")]
        self.assertEqual(len(docs), 8)
        self.assertEqual(len({d["supplement_for"] for d in docs}), 8)
        for doc in docs:
            cert = doc["supplement_for"]
            code, page = {
                "S00027": ("SVHIS-08112022", 47),
                "F00038": ("FVHIS-08112022", 54),
                "F00061": ("iCARE-01102026", 56 if "-000-" in cert else 57),
            }[cert[:6]]
            self.assertEqual(doc["version"], code)
            self.assertIsNone(doc["effective_date"])
            self.assertIsNone(doc["cert"])
            self.assertIn("vhis-supplements.json:" + cert, doc["fields"])
            sections = [{"label": "合資格稅項", "page": page, "effective_date": "2022-03-01"},
                        {"label": "香港醫院定義", "page": page + 1, "effective_date": "2023-01-01"}]
            self.assertEqual(doc["supplement_sections"], sections)
            self.assertEqual(diff.source(doc, 0)["supplement_sections"], sections)
            self.assertTrue({page, page + 1}.issubset(doc["pages"]))

    def test_quote_dates_and_promotions_are_not_published_tariff_dates(self):
        for product_id in ("home-fwd", "pet-fwd", "motor-fwd", "domestic-helper-fwd"):
            p = self.products[product_id]
            calc = next(d for d in p["documents"] if d["role"] == "calculator")
            self.assertEqual(calc["checked_at"], "2026-12-24")
            self.assertIsNone(calc["effective_date"])
            self.assertEqual(calc["official_url"], p["premium_examples"][0]["source"])
            promo = next(d for d in p["documents"] if d["role"] == "promotion")
            self.assertIsNone(promo["effective_date"])
            self.assertEqual(promo["source_status"], "matches-current-official-link")
            self.assertTrue(promo["sha256"])
            self.assertTrue(promo["checked_at"])

    def test_inventory_both_catalogues(self):
        ds = reg.read(reg.DATA / "insurance-data.json")["products"]
        main = [p for p in self.products.values() if p["category"] != "medical-registry"]
        self.assertEqual({p["id"] for p in main}, {p["id"] for p in ds})
        self.assertEqual(len(main), len(ds))
        self.assertEqual({x["insurer"] for x in self.companies.values()}, {p["insurer"] for p in ds})
        registry = reg.read(reg.DATA / "vhis-plans.json")
        plans = registry["standard_plans"] + registry["flexi_products"]
        expected = sorted(row["cert_no"] for p in plans for row in p.get("levels", [p]) if row.get("plan_doc_url"))
        actual = sorted(d["cert"] for p in self.products.values() for d in p["documents"]
                        if d["cert"] and d["role"] == "policy" and p["category"] in {"medical", "medical-registry"})
        self.assertEqual(actual, expected)
        # Cross-listed high-end plans remain discoverable from either product,
        # without double-counting the policy or losing a revision.
        pink = self.products["high-end-bowtie-pink"]
        self.assertEqual(set(pink["certifications"]), {"F00060"})
        self.assertEqual(sorted(d["cert"] for d in pink["documents"] if d["cert"] and d["role"] == "policy"),
                         [cert for cert in expected if cert.startswith("F00060-")])

    def test_fwd_vtheone_preserves_each_level_and_prices_on_both_pages(self):
        high = self.products["high-end-fwd-premier"]
        medical = self.products["medical-fwd"]
        self.assertEqual(set(high["certifications"]), {"F00067"})
        def versions(p):
            return sorted((d["cert"], d["role"], d["sha256"], d["official_url"])
                          for d in p["documents"] if (d["cert"] or "").startswith("F00067-")
                          and d["role"] in {"policy", "premium"})
        self.assertEqual(len(versions(high)), 48)
        self.assertEqual(versions(high), versions(medical))
        self.assertTrue(all(cert.endswith("-000-03") for cert, *_ in versions(high)))
        self.assertFalse(any("-000-02-hk" in (d["local_path"] or "") for d in high["documents"]))
        services = next(d for d in high["documents"] if d["version"] == "PMH249AC2506")
        self.assertEqual(services["role"], "brochure")
        self.assertIsNone(services["effective_date"])

    def test_each_reviewed_entry_points_back_to_its_catalogue_field(self):
        for p in reg.read(reg.DATA / "insurance-data.json")["products"]:
            rec = self.products[p["id"]]
            self.assertEqual(reg.fingerprint(p), rec["catalogue_sha256"])
            refs = {k: v for d in rec["documents"] for k, v in d.get("references", {}).items()}
            for key in ("coverage", "citations"):
                for i, x in enumerate(p.get(key, [])):
                    if not (x.get("source_url") or x.get("url")):
                        continue
                    ref = refs[f"{key}[{i}]"]
                    self.assertEqual(ref["page"], x.get("page"))
                    self.assertEqual(ref["record_sha256"], reg.fingerprint(x))

    def test_days_mean_different_things(self):
        p = self.products["medical-bowtie"]
        tariff = next(x for x in p["documents"] if x["cert"] == "F00031-01-000-08" and x["role"] == "premium")
        self.assertEqual(tariff["plan_effective_date"], "2026-03-23")
        self.assertEqual(tariff["effective_date"], "2025-12-29")
        self.assertEqual(tariff["period"], "monthly")
        source = self.products["medical-bolttech"]
        unknown = next(x for x in source["documents"] if x["cert"] == "S00012-01-000-03" and x["role"] == "premium")
        self.assertIsNone(unknown["effective_date"])
        self.assertEqual(unknown["plan_effective_date"], "2023-06-23")

    def test_chubb_endorsements_do_not_invent_another_plan_or_tariff_day(self):
        from policy_register_markdown import render_company
        p = self.products["medical-chubb-life"]
        docs = p["documents"]
        policies = {d["cert"] for d in docs if d["cert"] and d["role"] == "policy"}
        supplements = [d for d in docs if d.get("supplement_for")]
        self.assertEqual(len(policies), 40)
        self.assertEqual(len(supplements), 9)
        self.assertEqual({d["supplement_for"] for d in supplements},
                         {c for c in policies if c.startswith(("F00055-", "F00056-"))})
        for d in supplements:
            self.assertIsNone(d["cert"])
            self.assertEqual(d["effective_date"], "2023-04-01")
            self.assertTrue(d["references"])
            self.assertEqual(d["pages"], [32] if d["supplement_for"].startswith("F00055-") else [34])
            self.assertEqual(diff.source(d, 0)["supplement_for"], d["supplement_for"])
        self.assertEqual(sum(d["role"] == "premium" and d["effective_date"] == "2022-07"
                             and d["source_status"] == "official-comparison-only" for d in docs), 9)
        md = render_company({"products": [p]}, "chubb-life")
        for code, count in (("F00055", 1), ("F00056", 8)):
            self.assertIn(f"| {code} | {count} | 2022-11-01<br>補充文件：2023-04-01 | 2022-07 |", md)
        self.assertIn("| F00082 | 4 | 2026-10-01 | 2025-12-16 |", md)

    def test_lookup_shows_publication_without_making_it_an_effective_date(self):
        from policy_register_markdown import render_company
        p = self.products["travel-chubb"]
        line = next(s for s in render_company({"products": [p]}, "chubb").splitlines()
                    if "(#policy-travel-chubb)" in s)
        self.assertIn("條款版本：", line)
        self.assertIn("HKTPA · 08/2025", line)
        self.assertIn("HKTPS · 08/2025", line)
        self.assertIn(f"| 未列明 | — | {p['checked_at']} |", line)

    def test_lookup_separates_brochure_wording_and_old_price_evidence(self):
        from policy_register_markdown import render_company
        p = self.products["home-chubb"]
        md = render_company({"products": [p]}, "chubb")
        line = next(s for s in md.splitlines() if "(#policy-home-chubb)" in s)
        self.assertIn("中介存檔 · 09/2022", line)
        self.assertIn("MyHomeGuard 代理版 · 10/2022", line)
        self.assertNotIn("03/2020", line)
        self.assertIn("舊冊 · 03/2020", md)

    def test_later_website_notice_does_not_redate_wording_or_prices(self):
        from policy_register_markdown import render_company
        p = self.products["critical-illness-bowtie"]
        notice = next(d for d in p["documents"] if d["role"] == "web" and d["effective_date"])
        self.assertEqual(notice["effective_date"], "2026-09-01")
        self.assertTrue(notice["references"])
        self.assertTrue(all(not d["effective_date"] for d in p["documents"] if d["role"] in {"policy", "premium"}))
        md = render_company({"products": [p]}, "bowtie")
        self.assertIn("未列明<br>[官網更新生效：2026-09-01](" + notice["official_url"] + ")", md)

    def test_secondary_source_later_cited_directly_keeps_one_version(self):
        p = self.products["life-sun-life"]
        matches = [d for d in p["documents"] if "One_Five_Term_EN.pdf" in (d["official_url"] or "")]
        self.assertEqual(len(matches), 1)
        entry = matches[0]
        self.assertEqual(entry["source_status"], "matches-current-official-link")
        self.assertEqual(entry["local_path"], "/docs/brochures/sunlife-term-en-0825.pdf")
        self.assertTrue({2, 3, 4, 5, 8}.issubset(entry["pages"]))
        self.assertIn("cross-check", entry["fields"])
        self.assertTrue(any(v.startswith("citations[") for v in entry["fields"]))
        register = reg.Register(metadata_only=os.environ.get("PDF_TEST_SCOPE") == "public")
        register.manual[entry["official_url"]]["sha256"] = "0" * 64
        original = next(x for x in reg.read(reg.DATA / "insurance-data.json")["products"]
                        if x["id"] == p["id"])
        with self.assertRaisesRegex(ValueError, "Conflicting mirrored cross-check"):
            register.product(original, set())

    def test_issuer_cross_check_does_not_relabel_distributor_as_official(self):
        from policy_register_markdown import render_company
        p = self.products["high-end-bupa-elite"]
        md = render_company({"products": [p]}, "bupa")
        copies = [d for d in p["documents"] if d["source_status"] == "distributor-copy-checked-against-issuer"]
        self.assertTrue(copies)
        for doc in copies:
            self.assertIn("[中介託管副本](" + doc["official_url"] + ")", md)
            self.assertIn("[承保人對照頁](" + doc["source_url"] + ")", md)
            self.assertNotIn("[官方文件](" + doc["official_url"] + ")", md)

    def test_registry_version_and_price_are_independently_visible_by_group(self):
        from policy_register_markdown import render_company
        p = self.products["medical-aia"]
        md = render_company({"products": [p]}, "aia")
        self.assertIn("| F00074 | 16 | 2026-07-15 | 2026-07-15 |", md)
        self.assertIn("| F00081 | 10 | 2025-10-27 | 2025-10-27 |", md)
        self.assertIn(p["certifications"]["F00074"]["checked_at"], md)
        self.assertIn("US$3,150", md)

    def test_quick_view_is_per_plan_not_the_most_recent_date_on_the_catalogue_page(self):
        from policy_register_markdown import render_company
        product = self.products["medical-chow-tai-fook-life"]
        quick = render_company({"products": [product]}, "chow-tai-fook-life").split('<a id=')[0]
        rows = [line for line in quick.splitlines() if line.startswith("| [")]
        self.assertEqual(len(rows), len(product["certifications"]))
        old = next(line for line in rows if "F00021" in line)
        self.assertIn("只供續保", old)
        self.assertIn("2026-11-23 | 2026-11-23", old)
        other = next(line for line in rows if "F00077" in line)
        self.assertIn("逸康保", other)
        self.assertIn("2025-01-10 | 2025-01-10", other)
        self.assertNotIn("2026-11-23", other)
        self.assertNotIn("只供續保", other)
        self.assertNotIn("2022-03-01", quick)

    def test_official_alternate_is_addressable_but_never_a_second_certification(self):
        bupa = self.products["medical-bupa"]
        versions = [d for d in bupa["documents"] if d["source_status"] == "official-comparison-only"]
        hero = [d for d in versions if d["role"] == "policy" and "certifications.F00040" in d["fields"]]
        self.assertEqual(len(hero), 24)
        self.assertEqual(len({d["sha256"] for d in hero}), len(hero))
        for doc in hero:
            self.assertIsNone(doc["cert"])
            self.assertIsNone(doc["local_path"])
            self.assertIsNone(doc["effective_date"])
            self.assertRegex(doc["sha256"], r"^[0-9a-f]{64}$")
            self.assertTrue(doc["checked_at"])
            self.assertIn(2, doc["pages"])
            self.assertIn("2025-04-01", doc["version"])
            self.assertIn("/medical-insurance/hero/", doc["source_url"])
        tariff = next(d for d in bupa["documents"] if d["cert"] == "F00040-01-000-05"
                      and d["role"] == "premium")
        self.assertEqual(tariff["effective_date"], "2026-03-02")
        self.assertEqual(tariff["plan_effective_date"], "2026-12-01")

    def test_policy_metadata_and_changed_record(self):
        pet = self.products["pet-bolttech"]
        policy = next(d for d in pet["documents"] if d["role"] == "policy")
        self.assertEqual(policy["version"], "PET.2023.06")
        self.assertIsNone(policy["effective_date"])
        self.assertIn("key_terms[0]", policy["fields"])
        self.assertEqual(policy["sha256"], reg.Register(metadata_only=True).recorded[policy["local_path"]])
        stamp = dict(checked_at="2026-12-23", catalogue_sha256="0" * 64)
        outcome = reg.audit({"premium_range": "changed"}, stamp, "catalogue_sha256")
        self.assertEqual(outcome["review_state"], "changed-since-review")
        self.assertIsNone(outcome["checked_at"])

    @unittest.skipIf(os.environ.get("PDF_TEST_SCOPE") == "public", "requires the private Bolttech policy PDF")
    def test_private_current_file_comparison(self):
        policy = next(d for d in self.products["pet-bolttech"]["documents"] if d["role"] == "policy")
        result = diff.compare_pdf(reg.REGISTER / "bolttech.json", ROOT / "public" / policy["local_path"][1:],
                                  "official_url", policy["official_url"])
        self.assertEqual(result["matches"][0]["status"], "same")
        self.assertIn("key_terms[0]", result["matches"][0]["source"]["fields"])

    def test_outputs_up_to_date_and_self_contained(self):
        for file, content in reg.render(self.companies).items():
            self.assertEqual((reg.REGISTER / file).read_text(encoding="utf-8"), content, file)
            self.assertNotIn("/Users/", content)
            if file.endswith(".json"):
                self.assertEqual(json.loads(content)["schema_version"], 1)


if __name__ == "__main__":
    unittest.main()
