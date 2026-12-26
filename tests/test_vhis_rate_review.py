import hashlib
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

REPO = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('builder', REPO / 'scripts/build_vhis_flexi_premiums.py')
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)

class ReviewedRates(unittest.TestCase):
    def test_all_six_real_schedules_against_independent_four_column_evidence(self):
        # Isolated reviewed fixtures are supplied by the audit workspace, not network downloads.
        root = REPO.parent / 'reports/2026-12-19-audit/AIA/F00022'
        if not root.exists():
            self.skipTest('audit fixtures not present')
        for i in range(1, 7):
            cert = f'F00022-{i:02}-000-03'
            text = (root / f'gov/{cert}-StandardPremium-Bilingual.txt').read_text()
            evidence = json.loads((root / f'pricing/{cert}.json').read_text())
            result, why = builder.parse_doc(text)
            self.assertIsNone(why, cert)
            for expected, actual in zip(evidence['comparison'], result['annual'], strict=True):
                actual = actual if isinstance(actual, list) else [actual, actual]
                self.assertEqual(actual, [float(expected['expected_min']), float(expected['expected_max'])], (cert, expected['age']))

    def test_four_columns_and_mixed_mode_guard(self):
        lines = '\n'.join(f'{i:3}  1000.00  1100.00  1200.00  1300.00' for i in range(8))
        header = '          Annual\n Basic plan     Policy rider\n'
        rows, _ = builder.parse_page(header + lines)
        self.assertEqual(rows[0], (1000.0, 1300.0))
        # A mixed-mode header must not classify every column as annual.
        rows, _ = builder.parse_page(' Annual                           Monthly\n Basic plan Policy rider\n' + lines)
        self.assertNotEqual(rows[0], (1000.0, 1300.0))
        # Apparent extra age column does not activate the 4-column rule.
        self.assertEqual(len(builder.row_groups('0 1000.00 1 1200.00')), 2)

    def test_one_annual_heading_over_two_age_and_sex_groups(self):
        header = (' ' * 54 + 'Annual 年繳\n'
                  ' Attained Age  Male 男   Female 女' + ' ' * 44 +
                  'Attained Age  Male 男   Female 女\n')
        lines = '\n'.join(f'{i:3}    8,046   10,689' + ' ' * 65 + f'{i+50:3}    13,811    16,720' for i in range(50))
        rows, _ = builder.parse_page(header + lines)
        self.assertEqual(len(rows), 100)
        self.assertEqual(rows[30], (8046, 10689))
        self.assertEqual(rows[99], (13811, 16720))
        monthly = header.replace('Annual 年繳', 'Monthly 月繳')
        self.assertIsNone(builder.parse_page(monthly + lines)[0])
        mixed = header.replace('Annual 年繳', 'Annual 年繳' + ' ' * 30 + 'Monthly 月繳')
        self.assertNotIn(99, builder.parse_page(mixed + lines)[0] or {})

    def test_prioritised_review_requires_certificate_url_and_hash(self):
        with tempfile.TemporaryDirectory() as d:
            pdf = Path(d) / 'x.pdf'; pdf.write_bytes(b'version1')
            level = {'cert_no': 'X', 'premium_doc_url': 'https://example.test/a.pdf'}
            review = {'source': level['premium_doc_url'], 'document_sha256': hashlib.sha256(pdf.read_bytes()).hexdigest(), 'priority': 'reviewed', 'annual': [123]}
            overrides = {'X': review}
            parsed, _ = builder.resolve_schedule(level, pdf, 'no parseable table', overrides)
            self.assertEqual(parsed['annual'], [123])
            for wrong in ({**level, 'cert_no': 'Y'}, {**level, 'premium_doc_url': 'https://example.test/b.pdf'}):
                self.assertIsNone(builder.resolve_schedule(wrong, pdf, '', overrides)[0])
            pdf.write_bytes(b'version2')
            self.assertIsNone(builder.resolve_schedule(level, pdf, '', overrides)[0])

if __name__ == '__main__':
    unittest.main()
