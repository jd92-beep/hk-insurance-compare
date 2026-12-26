import unittest
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from scripts.audit_evidence import local_path, literal_status, audit_product, build, pdf_version_evidence, vertical_tariff_status
class EvidenceTests(unittest.TestCase):
    def test_bell_list_separator_preserves_both_limbs_and_numbers(self):
        text = 'lesser of (i) \x07the balance; (ii) \x07the maximum'
        self.assertEqual(literal_status(text, 'lesser of (i) the balance; (ii) the maximum'), 'literal-match')
        self.assertEqual(literal_status(text, 'lesser of (i) the maximum'), 'not-found')
        self.assertEqual(literal_status('amount: 100\x07000', 'amount: 100000'), 'not-found')

    def test_column_first_tariff_requires_whole_unique_visual_row(self):
        words = [(col*60, y, col*60+40, y+10, amount)
                 for col, values in enumerate([('30','31'),('47,869','48,860'),('31,968','32,647')])
                 for y, amount in zip((5,20), values)]
        quote = '30 47,869 31,968'
        self.assertEqual(vertical_tariff_status(words, quote), 'visual-row-match')
        for wrong in ('30 47,869 32,647','31 47,869 31,968','30 31,968 47,869','30 47,869'):
            self.assertEqual(vertical_tariff_status(words, wrong), 'not-found')
        doubled = words + [(x,y+50,a,b+50,t) for x,y,a,b,t in words]
        self.assertEqual(vertical_tariff_status(doubled, quote), 'ambiguous')
        overlapping = words + [(65,5,85,15,'other')]
        self.assertEqual(vertical_tariff_status(overlapping, quote), 'not-found')
    def test_no_traversal(self):
        root=Path('/tmp/site').resolve()
        self.assertIsNone(local_path('//evil.test/a.pdf',root))
        self.assertIsNone(local_path('/docs/brochures/%2e%2e/a.pdf',root))
        self.assertEqual(local_path('/docs/brochures/a.pdf#page=2',root),root/'docs/brochures/a.pdf')
    def test_literal_is_not_semantic_verification(self):
        self.assertEqual(literal_status('medical benefits available','medical benefits available'),'literal-match')
        self.assertEqual(literal_status('xmedical benefits available medical benefits available','medical benefits available'),'ambiguous')
        self.assertEqual(literal_status('medical benefits available','other claim wording'),'not-found')
    def test_every_product_gets_unknown_freshness(self):
        row=audit_product({'id':'a','category':'travel','coverage':[]}, {}, {})
        self.assertEqual(row['latest_content_status'],'unverified')
        self.assertEqual(row['id'],'a')

    def test_superseded_editions_keep_a_trace_without_reappearing_as_current_claims(self):
        old = "/docs/brochures/old.pdf"
        live = "/docs/brochures/current.pdf"
        r = dict(status="superseded-edition", source_url="https://example.test/products",
                 document_url="https://example.test/old.pdf", checked_at="2026-12-04",
                 sha256="a"*64, scope="HK previous version", replaced_by=live)
        new = dict(r, status="matches-current-official-link", document_url="https://example.test/current.pdf")
        del new["replaced_by"]
        with TemporaryDirectory() as d:
            root = Path(d)
            register = root / "docs/review/pdf-version-evidence.json"
            register.parent.mkdir(parents=True)
            register.write_text(json.dumps({old: r, live: new}))
            self.assertEqual(pdf_version_evidence(root, "2026-12-04")[old]["replaced_by"], live)
            for invalid in [{old:r}, {old:r, live:dict(r, replaced_by=old)}]:
                register.write_text(json.dumps(invalid))
                with self.assertRaisesRegex(ValueError, "replacement"):
                    pdf_version_evidence(root, "2026-12-04")
        product = dict(id="current", category="medical", record_status="active",
                       coverage=[dict(source_url=old+"#page=1", page=1, quote="fixture text")])
        doc = {old: dict(latest_version_status="superseded-edition", pages=1)}
        with self.assertRaisesRegex(ValueError, "retired mirror"):
            audit_product(product, doc, {old:["fixture text"]})
        archive = audit_product(dict(product,record_status="archived"), doc, {old:["fixture text"]})
        self.assertEqual(archive["counts"]["literal-match"], 1)

    def test_version_evidence_requires_a_scope_date_source_and_matching_mirror(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            register = root / 'docs/review/pdf-version-evidence.json'
            register.parent.mkdir(parents=True)
            record = {
                'source_url': '', 'document_url': 'https://example.test/a.pdf',
                'checked_at': '2026-12-04', 'scope': 'HK fixture', 'sha256': 'a' * 64,
                'status': 'matches-current-official-link',
            }
            mirror = '/docs/brochures/a.pdf'
            for invalid in [
                {'scope': ' '}, {'checked_at': '2026-02-30'}, {'checked_at': '2026-12-05'},
                {'sha256': 'not a digest'}, {'document_url': ''}, {'status': 'verified every benefit'},
            ]:
                with self.subTest(invalid=invalid):
                    register.write_text(json.dumps({mirror: record | invalid}))
                    with self.assertRaises(ValueError):
                        pdf_version_evidence(root, '2026-12-04')
            distributed = record | {'status': 'distributor-copy-checked-against-issuer',
                                    'source_url': 'https://insurer.test/schedule'}
            register.write_text(json.dumps({mirror: distributed}))
            self.assertEqual(pdf_version_evidence(root, '2026-12-04'), {mirror: distributed})
            for change in [{'source_url': ''}, {'document_url': ''}, {'source_url': 'https://example.test/page'}]:
                register.write_text(json.dumps({mirror: distributed | change}))
                with self.assertRaises(ValueError):
                    pdf_version_evidence(root, '2026-12-04')
            register.write_text(json.dumps({mirror: record}))
            self.assertEqual(pdf_version_evidence(root, '2026-12-04'), {mirror: record})
            dataset = root / 'public/data/insurance-data.json'
            dataset.parent.mkdir(parents=True)
            dataset.write_text('{"products": [], "categories": []}')
            with self.assertRaisesRegex(ValueError, 'no matching mirror'):
                build(root, '2026-12-04')
            self.assertFalse((dataset.parent / 'evidence-audit.json').exists())

if __name__=='__main__': unittest.main()
