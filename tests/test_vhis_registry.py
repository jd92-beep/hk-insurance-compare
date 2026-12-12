import importlib.util
import hashlib
import json
import tempfile
import unittest
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
from unittest.mock import patch


ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("build_vhis", ROOT / "scripts/build_vhis.py")
builder = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(builder)
PREMIUM_SPEC = importlib.util.spec_from_file_location("build_vhis_premiums", ROOT / "scripts/build_vhis_premiums.py")
premium_builder = importlib.util.module_from_spec(PREMIUM_SPEC)
PREMIUM_SPEC.loader.exec_module(premium_builder)
FLEXI_SPEC = importlib.util.spec_from_file_location("build_vhis_flexi_premiums", ROOT / "scripts/build_vhis_flexi_premiums.py")
flexi_builder = importlib.util.module_from_spec(FLEXI_SPEC)
FLEXI_SPEC.loader.exec_module(flexi_builder)


class VhisRegistryTest(unittest.TestCase):
    def test_local_registry_proposal_does_not_download_or_write_site_files(self):
        with tempfile.TemporaryDirectory() as directory:
            standard = Path(directory) / 'standard.csv'
            flexi = Path(directory) / 'flexi.csv'
            for file in (standard, flexi):
                file.write_text('plan-info-certified-certification-no\n')
            output = StringIO()
            with patch.object(builder, 'download_all', side_effect=AssertionError('unexpected download')):
                with patch.object(builder, 'REGISTRY_JSON', Path(directory) / 'forbidden-registry.json'):
                    with patch.object(builder, 'INSURANCE_JSON', Path(directory) / 'forbidden-data.json'):
                        with redirect_stdout(output):
                            builder.main(['--registry-from-csv', str(standard), str(flexi)])
            self.assertEqual(json.loads(output.getvalue())['summary']['total_cert_bases'], 0)
            self.assertEqual(sorted(path.name for path in Path(directory).iterdir()), ['flexi.csv', 'standard.csv'])

    def test_flexi_remarks_and_dates_are_preserved_per_level(self):
        common = {
            "plan-name-zh-hk": "測試計劃",
            "plan-name-en": "Test plan",
            "company-name-zh-hk": "測試公司",
            "company-name-en": "Test company",
            "plan-info-certified-plan-level-zh-hk": "計劃",
            "plan-info-certified-plan-level-en": "Plan",
            "plan-info-certified-plan-doc-url-zh-hk": "/plan.pdf",
            "plan-info-certified-premium-doc-url-zh-hk": "/premium.pdf",
        }
        rows = [
            dict(common, **{"plan-info-certified-certification-no": "F00001-01-000-01", "remarks-zh-hk": "(只供現有保單續保)", "plan-date-zh-hk": "2026年1月1日"}),
            dict(common, **{"plan-info-certified-certification-no": "F00001-02-000-02", "remarks-zh-hk": "", "plan-date-zh-hk": "2026年10月1日"}),
        ]
        product = builder.build_registry([], rows)["flexi_products"][0]
        self.assertEqual(product["remarks_zh"], "")
        self.assertEqual(product["status"], "active")
        self.assertEqual([level["status"] for level in product["levels"]], ["renewal-only", "active"])
        self.assertEqual(product["levels"][0]["remarks_zh"], "(只供現有保單續保)")
        self.assertEqual(product["levels"][1]["effective_date_zh"], "2026年10月1日")

    def test_newer_reviewed_premium_requires_matching_registry_version(self):
        override = {
            "cert_no": "S00017-01-000-02", "source_url": "https://example.test/premium.pdf",
            "effective_date": "2026-11-01", "male": [2277] * 100, "female": [2277] * 100,
        }
        registry = {"standard_plans": [{"cert_base": "S00017", "cert_no": override["cert_no"], "premium_doc_url": override["source_url"]}]}
        plans = {"S00017": {"male": [2070] * 100, "female": [2070] * 100}}
        premium_builder.apply_reviewed_overrides(plans, registry, {"S00017": override}, "2026年7月17日")
        self.assertEqual(plans["S00017"]["male"][30], 2277)
        self.assertEqual(plans["S00017"]["effective_date"], "2026-11-01")

        for date_text, cert_no in [("2026年12月1日", override["cert_no"]), ("2026年7月17日", "S00017-01-000-03")]:
            old = {"S00017": {"male": [2070] * 100, "female": [2070] * 100}}
            current = {"standard_plans": [{**registry["standard_plans"][0], "cert_no": cert_no}]}
            premium_builder.apply_reviewed_overrides(old, current, {"S00017": override}, date_text)
            self.assertEqual(old["S00017"]["male"][30], 2070)

    def test_nearest_birthday_override_requires_the_extra_age_row(self):
        override = {
            "cert_no": "S00044-01-000-03", "source_url": "https://example.test/premium.pdf",
            "effective_date": "2026-10-01", "basis": "nearest_birthday", "male": [1] * 101, "female": [1] * 101,
        }
        registry = {"standard_plans": [{"cert_base": "S00044", "cert_no": override["cert_no"], "premium_doc_url": override["source_url"]}]}
        plans = {"S00044": {"male": [2] * 100, "female": [2] * 100}}
        premium_builder.apply_reviewed_overrides(plans, registry, {"S00044": override}, "2026年7月17日")
        self.assertEqual(len(plans["S00044"]["male"]), 101)
        with self.assertRaises(ValueError):
            premium_builder.apply_reviewed_overrides(plans, registry, {"S00044": {**override, "male": [1] * 100}}, "2026年7月17日")

    def test_flexi_fallback_requires_the_same_document_hash_and_url(self):
        with tempfile.TemporaryDirectory() as tmp:
            pdf = Path(tmp) / "source.pdf"
            pdf.write_bytes(b"reviewed document")
            level = {"cert_no": "F00031-01-000-08", "premium_doc_url": "https://example.test/premium.pdf"}
            override = {"source": level["premium_doc_url"], "document_sha256": hashlib.sha256(pdf.read_bytes()).hexdigest(), "monthly": [123]}
            overrides = {level["cert_no"]: override}
            self.assertEqual(flexi_builder.reviewed_fallback(level, pdf, overrides)["monthly"], [123])
            pdf.write_bytes(b"updated document")
            self.assertIsNone(flexi_builder.reviewed_fallback(level, pdf, overrides))
            self.assertIsNone(flexi_builder.reviewed_fallback({**level, "premium_doc_url": "https://example.test/new.pdf"}, pdf, overrides))


if __name__ == "__main__":
    unittest.main()
