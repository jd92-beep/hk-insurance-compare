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
    def test_publication_requires_matching_dates_providers_forms_and_age_rows(self):
        grid = {"A1": "男性 (截至 2026年11月30日)", "C4": "測試保險 Example Limited",
                "C5": "獨立保單 Standalone policy", "C6": "0-80", "C7": "81-99",
                **{f"A{8 + i}": str(i) for i in range(100)}}
        female = {**grid, "A1": "女性 (截至 2026年11月30日)"}
        self.assertEqual(premium_builder.check_workbooks(grid, female)[0], "2026年11月30日")
        for cell, invalid in [("A1", grid["A1"]), ("A1", "女性 (截至 2026年7月17日)"),
                              ("C4", "乙公司 ABC Ltd"), ("C5", "附加契約"), ("C6", "0-60"), ("A107", "98")]:
            with self.subTest(cell=cell), self.assertRaises(ValueError):
                premium_builder.check_workbooks(grid, {**female, cell: invalid})

    def test_next_birthday_alignment_and_last_renewal_row_for_both_providers(self):
        overrides = json.loads(premium_builder.OVERRIDES.read_text())
        registry = json.loads(premium_builder.REGISTRY.read_text())
        for base in ("S00026", "S00036"):
            schedule = overrides[base]
            summary = {sex: [None, *schedule[sex]] for sex in ("male", "female")}
            def apply(rows):
                result = {base: {key: values.copy() for key, values in rows.items()}}
                premium_builder.apply_reviewed_overrides(result, registry, {base: schedule}, "2026年11月30日")
                return result[base]
            self.assertEqual(apply(summary)["male"][30], summary["male"][31])
            self.assertEqual(apply(summary)["female"][99], summary["female"][100])
            summary["female"][100] += 1
            with self.assertRaisesRegex(ValueError, base):
                apply(summary)

    def test_ctf_last_summary_column_is_a_tariff_not_permission_to_buy_at_99(self):
        base = "S00028"
        schedule = json.loads(premium_builder.OVERRIDES.read_text())[base]
        summary = {sex: schedule[sex].copy() for sex in ("male", "female")}
        bands = schedule["form_bands"]
        span = ["V", "W", "X", "Y", "Z", "AA", "AB", "AC"]
        grids = []
        for i, sex in enumerate(("male", "female")):
            grid = {"V5": "獨立保單", "Z5": "附加契約"}
            for index, col in enumerate(span):
                band = bands[index % 4]
                end = 99 if index % 4 == 3 else band["last_entry"]
                grid[col+"6"] = str(band["start"]) + "-" + str(end)
                if end < 99:
                    grid[col+"7"] = str(end+1) + "-99"
                for age, values in enumerate(band["rates"], band["start"]):
                    grid[col+str(age+8)] = str(values[2 * (index // 4)+i])
            grids.append(grid)
            for age in range(81, 100):
                summary[sex][age] = bands[3]["rates"][age-76][i]
        premium_builder.check_form_columns(base, bands, span, grids)
        premium_builder.check_ctf_bands(summary, schedule)
        self.assertEqual(schedule["new_application_ages"], [0, 80])
        self.assertIsInstance(schedule["female"][81], list)
        with self.assertRaisesRegex(ValueError, "Entry/form price"):
            premium_builder.check_form_columns(base, bands, span, [grids[0], {**grids[1], "AC107": "1"}])
        with self.assertRaisesRegex(ValueError, "Entry headers"):
            premium_builder.check_form_columns(base, bands, span, [{**grids[0], "Y6": "75-99"}, grids[1]])
        with self.assertRaisesRegex(ValueError, "Invalid S00028"):
            premium_builder.check_ctf_bands(summary, {**schedule, "new_application_ages": [0, 99]})

    def test_stale_review_cannot_be_bypassed_by_a_successful_generic_parse(self):
        with tempfile.TemporaryDirectory() as tmp:
            pdf = Path(tmp) / "changed.pdf"
            pdf.write_bytes(b"newer bytes")
            level = {"cert_no": "test", "premium_doc_url": "https://example.test/premium.pdf"}
            schedule = {"source": level["premium_doc_url"], "document_sha256": "0" * 64, "monthly": [230]}
            with patch.object(flexi_builder, "parse_doc", return_value=({"annual": [230]}, None)):
                result, reason = flexi_builder.resolve_schedule(level, pdf, "table", {"test": schedule})
            self.assertIsNone(result)
            self.assertIn("changed", reason)

    def test_last_merged_provider_includes_later_entry_age_not_notes(self):
        grid = {"AQ4": "Previous", "AR4": "Zurich", "AR6": "0-64", "AR7": "65-99",
                "AS6": "65-80", "AS7": "81-99", "AT6": "note: ages 0-99",
                "AR73": "10116", "AS73": "16848", "AR89": "18288", "AS89": "24396"}
        headers = builder.provider_header_columns(grid)
        self.assertEqual(builder.provider_span(headers, "AQ", grid), ["AQ"])
        span = builder.provider_span(headers, "AR", grid)
        self.assertEqual(span, ["AR", "AS"])
        prices = premium_builder.ages_for(grid, span)
        self.assertEqual(prices[65], 16848)
        self.assertEqual(prices[81], [18288, 24396])

    def test_standard_sex_cohorts_must_still_match_summary(self):
        base = "S00024"
        row = json.loads((ROOT / "public/data/vhis-premium-overrides.json").read_text())[base]
        registry = json.loads((ROOT / "public/data/vhis-plans.json").read_text())
        def summary():
            return {base: {sex: row[sex].copy() for sex in ("male", "female")}}
        def apply(data):
            premium_builder.apply_reviewed_overrides(data, registry, {base: row}, "2026年11月30日")
            return data[base]
        self.assertEqual(apply(summary())["new_application_ages"], [0, 80])
        for sex, age in [("male", 65), ("female", 81)]:
            changed = summary()
            changed[base][sex][age] = 0
            with self.assertRaises(ValueError):
                apply(changed)

    def test_identified_four_column_renewal_continuation_is_not_lost(self):
        table = """For Insured Persons from age 76 to 80 years at Policy commencement
                           Annual
                  Basic plan      Policy rider
        Attained Age  Male  Female  Male  Female
        127*   82,000.00   80,000.00   69,700.00   68,000.00
        """
        inherited = [(28, "annual")]
        self.assertEqual(flexi_builder.parse_page(table, inherited)[0], {127: (68000, 82000)})
        self.assertIsNone(flexi_builder.parse_page(table)[0])
        for changed in (table.replace("127*", "127"), table.replace("rider", "example"),
                        table.replace("Annual", "Monthly"), table.replace("Female", "Total")):
            self.assertIsNone(flexi_builder.parse_page(changed, inherited)[0])

    def test_detailed_cents_must_agree_with_whole_dollar_summary(self):
        from decimal import Decimal, ROUND_HALF_UP
        base = "S00039"
        row = json.loads((ROOT / "public/data/vhis-premium-overrides.json").read_text())[base]
        registry = json.loads((ROOT / "public/data/vhis-plans.json").read_text())
        def summary():
            return {base: {sex: [int(Decimal(str(v)).quantize(Decimal("1"), rounding=ROUND_HALF_UP))
                                 for v in row[sex]] for sex in ("male", "female")}}
        grid = summary()
        self.assertEqual(grid[base]["male"][30], 2274)
        premium_builder.apply_reviewed_overrides(grid, registry, {base: row}, "2026年7月17日")
        self.assertEqual(grid[base]["male"][30], 2274.46)
        grid = summary()
        grid[base]["female"][99] += 1
        with self.assertRaisesRegex(ValueError, "rounded summary"):
            premium_builder.apply_reviewed_overrides(grid, registry, {base: row}, "2026年7月17日")

    def test_older_entry_renewal_price_cannot_replace_the_new_application_amount(self):
        overrides = json.loads((ROOT / "public/data/vhis-premium-overrides.json").read_text())
        registry = json.loads((ROOT / "public/data/vhis-plans.json").read_text())
        source = overrides["S00020"]
        def apply(row):
            grid = {"S00020": {sex: source[sex].copy() for sex in ("male", "female")}}
            premium_builder.apply_reviewed_overrides(grid, registry, {"S00020": row}, "2026年7月17日")
            return grid["S00020"]
        output = apply(source)
        self.assertEqual(output["male"][60], 17973)
        self.assertEqual(output["entry_bands"][0]["annual"][60], 11982)
        self.assertEqual(output["renewal_only_ages"], [81, 99])
        with self.assertRaisesRegex(ValueError, "entry-age limits"):
            apply({**source, "renewal_only_ages": [60, 99]})
        wrong = source["female"].copy()
        wrong[60] = 11982
        with self.assertRaisesRegex(ValueError, "age 60"):
            apply({**source, "female": wrong})
        with self.assertRaisesRegex(ValueError, "Invalid entry-age"):
            apply({**source, "entry_bands": source["entry_bands"][1:]})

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

    def test_nearest_birthday_reconciles_newer_summary_before_retaining_age_100(self):
        override = {
            "cert_no": "S00034-01-000-03", "source_url": "https://example.test/premium.pdf",
            "effective_date": "2026-06-29", "basis": "nearest_birthday",
            "male": [1] * 100 + [5], "female": [2] * 100 + [6],
        }
        registry = {"standard_plans": [{"cert_base": "S00034", "cert_no": override["cert_no"], "premium_doc_url": override["source_url"]}]}
        plans = {"S00034": {"male": [1] * 100, "female": [2] * 100}}
        premium_builder.apply_reviewed_overrides(plans, registry, {"S00034": override}, "2026年7月17日")
        self.assertEqual(plans["S00034"]["female"][100], 6)
        changed = {"S00034": {"male": [1] * 100, "female": [2] * 99 + [3]}}
        with self.assertRaisesRegex(ValueError, "S00034 female"):
            premium_builder.apply_reviewed_overrides(changed, registry, {"S00034": override}, "2026年7月17日")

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
