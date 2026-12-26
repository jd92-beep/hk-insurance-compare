"""Offline registry candidates must never silently acquire today's retrieval date."""
import contextlib
import hashlib
import importlib.util
import io
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('vhis_date_builder', ROOT / 'scripts/build_vhis.py')
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)

class RegistryDatesTest(unittest.TestCase):
    def test_reviewed_source_hashes_reuse_documented_date_only(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            standard, flexi = root / 'standard.csv', root / 'flexi.csv'
            standard.write_bytes(b'standard')
            flexi.write_bytes(b'flexi')
            baseline = root / 'baseline.json'
            baseline.write_text(json.dumps({'checked_hk': '2026-01-02', 'sources': {
                'standard-plans.csv': {'sha256': hashlib.sha256(b'standard').hexdigest()},
                'flexi-plans.csv': {'sha256': hashlib.sha256(b'flexi').hexdigest()}}}))
            with patch.object(builder, 'BASELINE_JSON', baseline):
                self.assertEqual(builder.cached_registry_date(standard, flexi), '2026-01-02')
                flexi.write_bytes(b'changed')
                self.assertIsNone(builder.cached_registry_date(standard, flexi))
                self.assertEqual(builder.cached_registry_date(standard, flexi, '2026-01-03'), '2026-01-03')
                with self.assertRaises(ValueError):
                    builder.cached_registry_date(standard, flexi, '2099-01-01')
                with self.assertRaises(ValueError):
                    builder.cached_registry_date(standard, flexi, '2026-2-3')

    def test_local_candidate_unknown_or_explicit_date_and_no_site_writes(self):
        with tempfile.TemporaryDirectory() as td:
            standard, flexi = Path(td) / 's.csv', Path(td) / 'f.csv'
            for path in (standard, flexi):
                path.write_text('plan-info-certified-certification-no\n')
            with patch.object(builder, 'BASELINE_JSON', Path(td) / 'absent'):
                for args, expected in [([], None), (['--retrieved-date', '2026-01-02'], '2026-01-02')]:
                    out = io.StringIO()
                    with contextlib.redirect_stdout(out), patch.object(builder, 'download_all', side_effect=AssertionError('network')):
                        builder.main(['--registry-from-csv', str(standard), str(flexi), *args])
                    self.assertEqual(json.loads(out.getvalue())['fetched_at'], expected)
            self.assertEqual(sorted(p.name for p in Path(td).iterdir()), ['f.csv', 's.csv'])

    def test_unknown_cache_stops_before_site_writes(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            files = {name: root / name for name in builder.DOWNLOAD_URLS}
            for path in files.values(): path.write_bytes(b'unknown')
            with patch.object(builder, 'BASELINE_JSON', root / 'absent'), patch.object(builder, 'download_all', return_value=files), contextlib.redirect_stderr(io.StringIO()):
                with self.assertRaises(SystemExit) as error: builder.main(['--skip-download'])
                self.assertEqual(error.exception.code, 2)
            self.assertEqual(len(list(root.iterdir())), 4)

    def test_legacy_full_rebuild_disabled_even_with_python_optimized(self):
        script = str(ROOT / 'scripts/build_vhis.py')
        protected = [ROOT / 'public/data/vhis-plans.json', ROOT / 'public/data/insurance-data.json']
        before = [hashlib.sha256(path.read_bytes()).hexdigest() for path in protected]
        with tempfile.TemporaryDirectory() as td:
            for flags in ([], ['-O']):
                for args in ([], ['--skip-download'], ['--skip-download', '--retrieved-date', '2026-01-02']):
                    proc = subprocess.run([sys.executable, '-B', *flags, script, *args], cwd=td,
                                          capture_output=True, text=True, timeout=5)
                    self.assertNotEqual(proc.returncode, 0)
                    self.assertIn('obsolete full catalogue rebuild disabled', proc.stderr)
                    self.assertIn('--registry-from-csv', proc.stderr)
                    self.assertEqual(list(Path(td).iterdir()), [])
        self.assertEqual([hashlib.sha256(path.read_bytes()).hexdigest() for path in protected], before)

if __name__ == '__main__': unittest.main()
