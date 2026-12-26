import copy
import hashlib
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "diff_policy_register.py"


class RegisterDiffTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.pdf = b"%PDF-1.7\nexample candidate\n%%EOF\n"
        (self.root / "candidate.pdf").write_bytes(self.pdf)
        self.report = {"schema_version": 1, "insurer": "example", "products": [
            {"id": "medical-example", "name": "Medical", "documents": [{
                "local_path": "/docs/policy.pdf", "official_url": "https://example.test/policy.pdf",
                "source_url": "https://example.test/plan", "cert": "F00001-01-000-01",
                "sha256": hashlib.sha256(self.pdf).hexdigest(), "fields": ["coverage[0]", "key_terms[2]"],
                "pages": [40], "role": "policy"}]}]}

    def save(self, name, data):
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(data), encoding="utf-8")
        return path

    def run_cli(self, *args, expected=0):
        result = subprocess.run([sys.executable, str(SCRIPT), *map(str, args)], capture_output=True, text=True)
        self.assertEqual(result.returncode, expected, result.stderr or result.stdout)
        return json.loads(result.stdout) if "--json" in args and expected != 2 else result

    def test_changed_fields_indices_and_sources(self):
        new = copy.deepcopy(self.report)
        doc = new["products"][0]["documents"][0]
        doc["sha256"] = "a" * 64
        doc["fields"][1] = "key_terms[3]"
        doc["pages"].append(41)
        result = self.run_cli("compare", self.save("old.json", self.report), self.save("new.json", new), "--json", expected=1)
        p = result["products"][0]
        self.assertEqual(p["product_id"], "medical-example")
        self.assertEqual({x["field"] for x in p["changes"]}, {"documents[0].sha256", "documents[0].fields[1]", "documents[0].pages[1]"})
        self.assertEqual(p["old_sources"][0]["cert"], "F00001-01-000-01")
        self.assertEqual(p["old_sources"][0]["source_url"], "https://example.test/plan")
        self.assertEqual(p["new_sources"][0]["fields"][1], "key_terms[3]")

    def test_older_tariff_reappears_at_new_source_without_overriding_the_current_record(self):
        docs = self.report["products"][0]["documents"]
        current = docs[0]
        current.update(role="premium", plan_effective_date="2026-10-01", effective_date="2026-10-01")
        archived = {**current, "local_path": None, "official_url": "https://example.test/archive.pdf",
                    "effective_date": "2025-04-01", "source_status": "official-comparison-only"}
        current["sha256"] = "c" * 64
        docs.append(archived)
        args = ["pdf", self.save("report.json", self.report), self.root / "candidate.pdf",
                "--official-url", current["official_url"]]
        result = self.run_cli(*args, "--json", expected=1)
        self.assertEqual(result["matches"][0]["status"], "changed")
        self.assertEqual(result["matches"][0]["source"]["effective_date"], "2026-10-01")
        copies = result["other_recorded_copies"]
        self.assertEqual(len(copies), 1)
        self.assertEqual(copies[0]["source"]["effective_date"], "2025-04-01")
        self.assertIn("official-comparison-only", self.run_cli(*args, expected=1).stdout)
        self.assertEqual(self.run_cli(*args[:-1], archived["official_url"], "--json")["other_recorded_copies"], [])

    def test_reject_wrong_baseline_before_opening_it(self):
        original = self.root / "wrong.pdf"
        original.write_bytes(b"%PDF-1.7\nwrong\n%%EOF\n")
        msg = self.run_cli("pdf", self.save("report.json", self.report), self.root / "candidate.pdf",
                           "--local-path", "/docs/policy.pdf", "--baseline", original, expected=2)
        self.assertIn("baseline must match", msg.stderr)

    def test_baseline_detects_redrawn_and_moved_pages_and_names_fields(self):
        try:
            import fitz
        except ImportError:
            self.skipTest("optional PyMuPDF page check")
        old, candidate = self.root / "original.pdf", self.root / "new.pdf"
        for path in (old, candidate):
            with fitz.open() as pdf:
                for label in (["policy", "A", "B"] if path == old else ["policy", "B", "A"]):
                    page = pdf.new_page(width=150, height=160)
                    page.insert_text((20, 50), label)
                    if path == candidate and label == "policy":
                        page.draw_line((10, 90), (130, 90))
                pdf.save(path)
        doc = self.report["products"][0]["documents"][0]
        doc.update(sha256=hashlib.sha256(old.read_bytes()).hexdigest(), pages=[1, 2],
                   fields=["coverage[0]", "citations[2]", "premium_range"],
                   references={"coverage[0]": {"page": 1}, "citations[2]": {"page": 2, "target": "exclusions[1]"}})
        report = self.save("report.json", self.report)
        args = ["--local-path", "/docs/policy.pdf", "--baseline", old]
        r = self.run_cli("pdf", report, candidate, *args, "--json", expected=1)
        first, second, third = r["page_check"]["differences"]
        self.assertTrue(first["appearance_changed"])
        self.assertFalse(first["text_changed"])
        self.assertEqual([second["possible_new_page"], third["possible_new_page"]], [3, 2])
        self.assertEqual(r["matches"][0]["other_fields_to_review"], ["premium_range"])
        self.assertIn("p.2 → citations[2] → exclusions[1]", self.run_cli("pdf", report, candidate, *args, expected=1).stdout)
        same = self.run_cli("pdf", report, old, *args, "--json")
        self.assertEqual(same["page_check"]["differences"], [])
        self.assertFalse(same["changed"])

    def test_product_identity_order_and_directory_add_remove(self):
        old = copy.deepcopy(self.report)
        old["products"].append({"id": "old", "documents": []})
        new = copy.deepcopy(self.report)
        new["products"].insert(0, {"id": "new", "documents": []})
        self.save("a/one.json", old)
        self.save("b/one.json", new)
        result = self.run_cli("compare", self.root / "a", self.root / "b", "--json", expected=1)
        self.assertEqual([p["product_id"] for p in result["products"]], ["new", "old"])
        self.assertFalse(result["products"][0]["changes"][0]["old_present"])
        self.assertFalse(result["products"][1]["changes"][0]["new_present"])

    def test_equal_and_extra_keys_ignored(self):
        newer = copy.deepcopy(self.report)
        newer["products"][0]["unrelated"] = "ignored"
        newer["products"][0]["documents"][0]["unrelated"] = 123
        result = self.run_cli("compare", self.save("old.json", self.report), self.save("new.json", newer), "--json")
        self.assertFalse(result["changed"])
        self.assertEqual(result["products"], [])

    def test_pdf_matches_every_exact_selector_and_unknown(self):
        report = copy.deepcopy(self.report)
        report["products"].append({"id": "vhis-F00001", "documents": [dict(report["products"][0]["documents"][0], sha256=None)]})
        path = self.save("register.json", report)
        result = self.run_cli("pdf", path, self.root / "candidate.pdf", "--official-url", "https://example.test/policy.pdf", "--json")
        self.assertEqual([p["status"] for p in result["matches"]], ["same", "unknown"])
        self.assertEqual(result["matches"][1]["source"]["fields"], ["coverage[0]", "key_terms[2]"])
        self.run_cli("pdf", path, self.root / "candidate.pdf", "--official-url", "https://example.test/policy.pdf?changed=1", expected=2)

    def test_pdf_changed_and_invalid_inputs(self):
        self.report["products"][0]["documents"][0]["sha256"] = "b" * 64
        path = self.save("register.json", self.report)
        result = self.run_cli("pdf", path, self.root / "candidate.pdf", "--local-path", "/docs/policy.pdf", "--json", expected=1)
        self.assertEqual(result["matches"][0]["status"], "changed")
        (self.root / "bad.pdf").write_text("not a PDF")
        self.run_cli("pdf", path, self.root / "bad.pdf", "--local-path", "/docs/policy.pdf", expected=2)
        self.report["products"][0]["documents"][0]["sha256"] = "bad"
        path = self.save("register.json", self.report)
        self.run_cli("pdf", path, self.root / "candidate.pdf", "--local-path", "/docs/policy.pdf", expected=2)

    def test_duplicate_ids_and_insurers_rejected(self):
        duplicate = copy.deepcopy(self.report)
        duplicate["products"].append(copy.deepcopy(duplicate["products"][0]))
        self.run_cli("compare", self.save("dup.json", duplicate), self.save("valid.json", self.report), expected=2)
        self.save("dir/a.json", self.report)
        self.save("dir/b.json", self.report)
        self.run_cli("compare", self.root / "dir", self.root / "valid.json", expected=2)

    def test_company_metadata_change_does_not_invent_impacted_products(self):
        changed = copy.deepcopy(self.report)
        changed["insurer_zh"] = "測試公司"
        result = self.run_cli("compare", self.save("a.json", self.report), self.save("b.json", changed), "--json", expected=1)
        self.assertEqual(result["products"], [])
        self.assertEqual(result["companies"][0]["changes"][0]["field"], "insurer_zh")
        self.assertFalse(result["companies"][0]["changes"][0]["old_present"])


if __name__ == "__main__":
    unittest.main()
