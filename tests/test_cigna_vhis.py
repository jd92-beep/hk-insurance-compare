"""The government summary workbook does not have a smoker column for Cigna."""
from copy import deepcopy
import importlib.util
import json
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('standard_builder', ROOT / 'scripts/build_vhis_premiums.py')
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)


class CignaPremiumTests(unittest.TestCase):
    def setUp(self):
        self.registry = json.loads((ROOT / 'public/data/vhis-plans.json').read_text())
        self.record = json.loads((ROOT / 'public/data/vhis-premium-overrides.json').read_text())['S00031']
        self.rows = {name: list(self.record[name]) for name in ('male', 'female')}

    def merge(self, record):
        rows = {'S00031': deepcopy(self.rows)}
        builder.apply_reviewed_overrides(rows, self.registry, {'S00031': record}, '2026年7月17日')
        return rows['S00031']

    def test_same_basis_keeps_the_additional_verified_column(self):
        merged = self.merge(self.record)
        self.assertEqual(merged['male'][30], merged['female'][30])
        self.assertEqual(merged['male'][30], 3089)
        self.assertEqual(merged['smoker_annual'][30], 3602)
        self.assertEqual(merged['smoker_annual'][17], None)

    def test_do_not_reuse_a_column_after_a_change_of_edition_or_price_basis(self):
        changed = {**self.record, 'cert_no': 'S00031-01-000-01'}
        self.assertNotIn('smoker_annual', self.merge(changed))
        self.rows['female'][30] += 1
        with self.assertRaisesRegex(ValueError, 'Smoking classes'):
            self.merge(self.record)

    def test_reject_invented_underage_or_missing_adult_smoker_price(self):
        for age, amount in [(17, 3000), (18, None)]:
            record = deepcopy(self.record)
            record['smoker_annual'][age] = amount
            with self.assertRaisesRegex(ValueError, 'Smoking classes'):
                self.merge(record)
