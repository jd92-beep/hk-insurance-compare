"""Regression for renewal schedules with blank young-smoker columns."""
import importlib.util
from pathlib import Path
import unittest

REPO = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('flexi_builder', REPO / 'scripts/build_vhis_flexi_premiums.py')
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)


class ChubbRenewalTests(unittest.TestCase):
    def test_blank_left_age_group_preserves_right_group_position(self):
        line = '           0                        -                         -                       50                     8,999                      783'
        groups = builder.row_groups(line)
        self.assertEqual([(age, [v for _, v in values]) for age, values in groups], [(50, [8999, 783])])
        self.assertIsNone(builder.row_groups('0 - - 50 not-a-price 783'))
        self.assertIsNone(builder.row_groups('0 - 50 8999 783'))
        self.assertIsNone(builder.row_groups('50 - - 0 8999 783'))

    def test_all_ages_and_smoker_ranges_without_monthly_contamination(self):
        header = ('Age 年齡                 Annual 年繳                Monthly 月繳                 '
                  'Age 年齡                  Annual 年繳                Monthly 月繳\n')
        def line(a, left, right):
            return f'{a:>12} {left[0]:>26} {left[1]:>25} {a+50:>24} {right[0]:>26} {right[1]:>24}\n'
        pages = []
        for smoker in (False, True):
            text = header
            for age in range(50):
                def values(a):
                    if smoker and a < 18:
                        return ('-', '-')
                    return (f'{2000 + 7*a + (200 if smoker else 0):,}', str(200 + a))
                text += line(age, values(age), values(age + 50))
            pages.append(text)
        parsed, reason = builder.parse_doc('\f'.join(pages))
        self.assertIsNone(reason)
        self.assertEqual(parsed['start'], 0)
        self.assertEqual(len(parsed['annual']), 100)
        for age in range(100):
            non_smoker = 2000 + 7 * age
            expected = non_smoker if age < 18 else [non_smoker, non_smoker + 200]
            self.assertEqual(parsed['annual'][age], expected, f'age {age}')


if __name__ == '__main__':
    unittest.main()
