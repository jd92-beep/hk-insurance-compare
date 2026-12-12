import unittest
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from scripts.audit_evidence import local_path, literal_status, audit_product, build, pdf_version_evidence
class EvidenceTests(unittest.TestCase):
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
            register.write_text(json.dumps({mirror: record}))
            self.assertEqual(pdf_version_evidence(root, '2026-12-04'), {mirror: record})
            dataset = root / 'public/data/insurance-data.json'
            dataset.parent.mkdir(parents=True)
            dataset.write_text('{"products": [], "categories": []}')
            with self.assertRaisesRegex(ValueError, 'no matching mirror'):
                build(root, '2026-12-04')
            self.assertFalse((dataset.parent / 'evidence-audit.json').exists())

if __name__=='__main__': unittest.main()
