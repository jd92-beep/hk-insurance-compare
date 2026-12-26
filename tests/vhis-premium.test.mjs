import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cellText, clampAge, flexiAt, flexiProductAt, scheduleAge, standardAt } from '../src/lib/vhis-premium.ts';
import { standardPremiumAgeNote, standardPremiumBasis } from '../src/components/product/vhis-utils.ts';

const data = JSON.parse(readFileSync('public/data/vhis-premiums.json', 'utf8'));
const insurance = JSON.parse(readFileSync('public/data/insurance-data.json', 'utf8'));

test('AIA standard listing uses basic annual premiums and exposes entry-age limits', () => {
  const rate = standardAt(data, 'S00013', 30);
  assert.equal(cellText(rate.male), 'HK$2,324.80');
  assert.equal(cellText(rate.female), 'HK$3,586.40');
  assert.equal(standardPremiumBasis('S00013'), '基本計劃（非附加契約）');
  assert.match(standardPremiumAgeNote('S00013', 0), /15日/);
  assert.equal(standardPremiumAgeNote('S00013', 1), undefined);
  assert.match(standardPremiumAgeNote('S00012', 0), /15日/);
  assert.equal(standardPremiumAgeNote('S00012', 1), undefined);
  assert.equal(standardAt(data, 'S00013', 80).renewalOnly, false);
  assert.equal(standardAt(data, 'S00013', 81).renewalOnly, true);
});

test('standard plan premiums agree with the 30-year-old figure already in the product snapshot', () => {
  // S00012 provides distinct annual and monthly columns in its government schedule.
  const s = standardAt(data, 'S00012', 30);
  assert.equal(s.male, 1993);
  assert.equal(s.female, 2576);
  const bolttech = insurance.products.find((p) => p.id === 'medical-bolttech');
  assert.match(bolttech.premium_range, /S00012：30歲年繳標準保費：男 HK\$1,993／女 HK\$2,576，月繳：男 HK\$180／女 HK\$232/);
});

test('every active standard plan has a premium for a 30-year-old', () => {
  for (const [cert, p] of Object.entries(data.standard)) {
    assert.ok(p.male[30] != null || p.female[30] != null, cert);
  }
});

test('Liberty uses its newer sex-neutral 2026-11-01 official schedule', () => {
  const liberty = standardAt(data, 'S00017', 30);
  assert.equal(liberty.male, 2277);
  assert.equal(liberty.female, 2277);
  assert.equal(data.standard.S00017.effective_date, '2026-11-01');
  assert.match(data.standard.S00017.source_url, /S00017-01-000-02-StandardPremium/);
  assert.equal(standardAt(data, 'S00017', 81).renewalOnly, true);
});

test('reviewed standard schedules use the right age basis and entry-age band', () => {
  assert.equal(standardAt(data, 'S00026', 30).male, 2646.63); // next birthday 31
  assert.equal(standardAt(data, 'S00028', 30).female, 3200);
  assert.equal(standardAt(data, 'S00042', 30).male, 2285);
  const chubb = standardAt(data, 'S00044', 30);
  assert.deepEqual(chubb.male, [3523, 3604]);
  assert.deepEqual(chubb.female, [4451, 4555]);
  assert.equal(chubb.birthDateDependent, true);
  // Age-nearest 81 can price an 80-year-old applicant, not a new 81-year-old.
  assert.equal(standardAt(data, 'S00044', 80).renewalOnly, false);
  assert.equal(standardAt(data, 'S00044', 81).renewalOnly, true);
  assert.equal(standardAt(data, 'S00044', 81).eligibilityUncertain, false);
  assert.equal(standardAt(data, 'S00044', 82).renewalOnly, true);
});

test('ages beyond the new-application range are flagged renewal-only and may be a range', () => {
  const ctf = standardAt(data, 'S00028', 99);
  assert.ok(ctf);
  const aia = standardAt(data, 'S00013', 90);
  assert.equal(aia.renewalOnly, true);
  assert.equal(standardAt(data, 'S00013', 40).renewalOnly, false);
  assert.equal(cellText([1000, 1500]), 'HK$1,000–1,500');
  assert.equal(cellText(2324.8), 'HK$2,324.80');
});

test('flexi schedules map attained age to the schedule row (next-birthday schedules shift by one)', () => {
  assert.equal(scheduleAge('next_birthday', 30), 31);
  assert.equal(scheduleAge('attained', 30), 30);
  // Cigna F00012 annual non-smoker / smoker at 30 = 6,126 / 7,134 (official schedule)
  assert.deepEqual(flexiAt(data, 'F00012-01-000-03', 30), { min: 6126, max: 7134, currency: 'HKD' });
  // MSIG F00023: annual 6,966 at 30 — the monthly 645 column must not leak in
  assert.deepEqual(flexiAt(data, 'F00023-01-000-02', 30), { min: 6966, max: 6966, currency: 'HKD' });
  // AIA USD schedule with annual + half-yearly columns: annual only
  assert.deepEqual(flexiAt(data, 'F00025-04-000-03', 30), { min: 2198, max: 2198, currency: 'USD' });
});

test('current flexi schedules preserve document dates and nearest-birthday uncertainty', () => {
  assert.deepEqual(flexiAt(data, 'F00046-01-000-02', 30), { min: 11660, max: 11660, currency: 'HKD' });
  assert.equal(data.flexi['F00046-01-000-02'].effective_date, '2026-11-01');
  assert.deepEqual(flexiAt(data, 'F00075-01-000-02', 30), { min: 11144, max: 12456, currency: 'HKD' });
  const missingNextAge = { flexi: { sample: { basis: 'nearest_birthday', currency: 'HKD', start: 30, annual: [1000] } } };
  assert.equal(flexiAt(missingNextAge, 'sample', 30), null);
});

test('monthly-only schedules stay monthly and never mix with an annual range', () => {
  const bowtie = flexiAt(data, 'F00031-01-000-08', 30);
  assert.deepEqual(bowtie, { min: 254, max: 433, currency: 'HKD', period: 'monthly' });
  assert.deepEqual(flexiAt(data, 'F00060-01-000-07', 30), { min: 909, max: 909, currency: 'HKD', period: 'monthly' });
  assert.deepEqual(flexiAt(data, 'F00057-01-000-02', 30), {
    min: 13888, max: 13888, currency: 'HKD', laterEntryMinimum: 13888,
    entryPrices: [{ start: 0, end: 59, amount: 13888, renewal: false }],
  });
  assert.equal(flexiAt(data, 'F00072-01-000-01', 30), null);
  assert.deepEqual(flexiAt(data, 'F00072-01-000-02', 30), { min: 5076, max: 6673, currency: 'HKD' });
  const both = flexiProductAt(data, ['F00031-01-000-08', 'F00057-01-000-02'], 30);
  assert.equal(both.length, 2);
  assert.equal(both.find(value => value.period === 'monthly').min, 254);
  assert.equal(both.find(value => !value.period).min, 13888);
});

test('product range groups levels by currency and ignores unknown levels', () => {
  const r = flexiProductAt(data, ['F00012-01-000-03', 'F00023-01-000-02', 'NOPE'], 30);
  assert.deepEqual(r, [{ min: 6126, max: 7134, currency: 'HKD' }]);
  assert.equal(clampAge(150), 99);
  assert.equal(clampAge(-3), 0);
  assert.equal(clampAge(Number.NaN), 30);
});
