import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildFormRates } from '../scripts/build_vhis_form_rates.mjs';
import { standardAt, flexiAt } from '../src/lib/vhis-premium.ts';
import { lowerStandardPremium, lowerFlexiPremium } from '../src/components/vhis/vhis-listing-sort.ts';
import { standardPremiumAgeNote, standardPremiumBasis } from '../src/components/product/vhis-utils.ts';
const read = name => JSON.parse(readFileSync('public/data/' + name + '.json', 'utf8'));
const data = read('vhis-premiums');
const registry = read('vhis-plans');
const levels = registry.flexi_products.flatMap(p => p.levels).filter(l => l.status !== 'withdrawn');

test('current registry, tariff tables and payment bases match exactly, with no superseded rates', () => {
  assert.deepEqual(Object.keys(data.standard).sort(),
    registry.standard_plans.filter(p => p.status !== 'withdrawn').map(p => p.cert_base).sort());
  assert.deepEqual(Object.keys(data.flexi).sort(), levels.map(l => l.cert_no).sort());
  assert.deepEqual(data.flexi, buildFormRates());
  for (const l of levels) {
    const s = data.flexi[l.cert_no];
    assert.equal(s.source, l.premium_doc_url);
    assert.match(s.document_sha256, /^[a-f0-9]{64}$/);
    assert.notEqual(!!s.monthly, !!s.annual, l.cert_no);
    assert.equal(!!s.new_application_ages, l.status === 'active', l.cert_no);
  }
  assert.equal(data.flexi['F00075-01-000-01'], undefined);
  assert.ok(data.flexi['F00075-01-000-02']);
  for (const k of ['premium-male.xlsx', 'premium-female.xlsx']) {
    assert.match(data.source.workbook_sha256[k], /^[a-f0-9]{64}$/);
    assert.equal(data.source.urls[k], registry.source_urls[k]);
  }
});

test('age zero is never an unexplained issue-age guarantee; preserve the exact age basis', () => {
  for (const k of Object.keys(data.standard)) assert.ok(standardPremiumAgeNote(k, 0), k);
  assert.match(standardPremiumBasis('S00026'), /下次生日/);
  for (const k of ['S00018','S00026','S00029']) assert.match(standardPremiumAgeNote(k, 0), /15日/);
  for (const k of ['S00017','S00025']) assert.match(standardPremiumAgeNote(k, 0), /最低日齡須向公司確認/);
  for (const age of [0, 17, 18, 60, 61, 80]) {
    const uncertain = age < 18 || age > 60;
    assert.equal(!!standardPremiumAgeNote('S00040', age), uncertain);
    assert.equal(lowerStandardPremium(standardAt(data, 'S00040', age), 'male') == null, uncertain);
    for (const l of levels.filter(l => l.cert_no.startsWith('F00042-'))) {
      assert.equal(lowerFlexiPremium(flexiAt(data, l.cert_no, age)) == null, uncertain);
    }
  }
  assert.equal(standardAt(data,'S00028',81).renewalOnly, true);
  assert.equal(lowerStandardPremium(standardAt(data,'S00028',99),'female'), null);
});

test('new business is never ranked by a rider price or the wrong entry cohort', () => {
  let split = 0, riderOnly = 0;
  for (const l of levels.filter(l => l.status === 'active')) {
    const c = l.cert_no;
    const s = data.flexi[c];
    if (s.rider_only) riderOnly++;
    if (s.policy_rates) split++;
    for (let age = 0; age <= 80; age++) {
      const rate = flexiAt(data, c, age), rank = lowerFlexiPremium(rate);
      if (s.rider_only) { assert.equal(rank, null, c); continue; }
      if (s.policy_rates) {
        const v = s.policy_rates[age];
        assert.deepEqual(rate.policyRates, v, c);
        assert.equal(rank.value, Math.min(...v.slice(0, v.length / 2)), c);
      }
      if (s.form_bands) {
        const band = s.form_bands.find(b => age >= b.start && age <= b.last_entry);
        assert.equal(rank.value, Math.min(...band.rates[age - band.start].slice(0,2)), c);
      }
    }
  }
  assert.equal(split,55);
  assert.equal(riderOnly,59);
  const axa = flexiAt(data, 'F00017-01-000-04',30);
  assert.deepEqual(axa.policyRates, [2737,3534,2637,3434]);
  assert.equal(lowerFlexiPremium(axa).value,2737);
  assert.equal(lowerFlexiPremium(flexiAt(data, 'F00022-01-000-03',30)).value,5075.2);
  assert.equal(lowerFlexiPremium(flexiAt(data, 'F00037-01-000-03',80)).value,53407.62);
  const broken = { flexi: { test: { basis:'attained', start:0, annual:[[100,200]], currency:'HKD', policy_rates:[[1,2]] } } };
  assert.equal(lowerFlexiPremium(flexiAt(broken,'test',0)),null);
});
