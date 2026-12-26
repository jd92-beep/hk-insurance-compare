/**
 * Rebuild the *column roles* behind the flexi page from reviewed PDF selections.
 * Never infer a rider price from a minimum. Do not replace entry-cohort grids.
 * Run before build_vhis_flexi_premiums.py (or npm test for the offline consistency check).
 */
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { premiumAnchor } from '../src/lib/vhis-premium-anchors.ts';

const read = file => JSON.parse(readFileSync(new URL(file, import.meta.url)));
const reviewed = new URL('../public/data/vhis-flexi-premium-overrides.json', import.meta.url);
const columns = new Map([
  ['basic-rider-age-last', 4], ['aia-basic-rider', 4], ['paired-sex-form-pages', 4],
  ['aia-pair', 2], ['paired-forms', 2],
]);

export function buildFormRates() {
  const schedules = read(reviewed);
  const plans = read('../public/data/vhis-plans.json').flexi_products;
  for (const plan of plans) {
    const proofs = read('../src/lib/generated/vhis-anchors/' + plan.cert_base + '.json');
    for (const level of plan.levels) {
      if (level.status === 'withdrawn') continue;
      const cert = level.cert_no;
      const proof = proofs[cert];
      const schedule = schedules[cert];
      assert.equal(proof.officialUrl, level.premium_doc_url, cert);
      assert.equal(schedule.source, proof.officialUrl, cert);
      assert.equal(schedule.document_sha256, proof.sha256, cert);
      assert.equal(schedule.currency, proof.currency, cert);
      delete schedule.rider_only;
      delete schedule.policy_rates;
      if (level.status === 'renewal-only') continue;
      const get = age => premiumAnchor(proofs, cert, level.premium_doc_url, age);
      const sample = get(30);
      assert.ok(sample, cert);
      if (sample.policyForm === 'rider' || sample.basicRenewalOnly) {
        // This is about new business. Existing basic policies may still renew.
        schedule.rider_only = true;
        continue;
      }
      const width = columns.get(proof.format);
      if (!width) continue;
      assert.equal(schedule.basis, 'attained', cert);
      assert.equal(schedule.start, 0, cert);
      assert.equal(proof.period, 'annual', cert);
      assert.ok(!schedule.form_bands && !schedule.entry_bands && !schedule.later_entry, cert);
      assert.equal(schedule.annual.length, proof.rows.length, cert);
      schedule.policy_rates = schedule.annual.map((range, age) => {
        const anchor = get(age);
        assert.ok(anchor, cert + ' / ' + age);
        const money = [...anchor.rates, ...(anchor.riderAnchor?.rates ?? [])];
        assert.equal(money.length, width, cert);
        const rates = money.map(value => {
          assert.ok(value.startsWith(proof.currency === 'HKD' ? 'HK$' : 'US$'), cert);
          const amount = Number(value.slice(3).replaceAll(',', ''));
          assert.ok(Number.isFinite(amount) && amount > 0, cert);
          return amount;
        });
        // Unisex: basic, rider. Sex-specific: basic male/female, rider male/female.
        assert.deepEqual([Math.min(...rates), Math.max(...rates)],
          Array.isArray(range) ? range : [range, range], cert + ' / ' + age);
        return rates;
      });
    }
  }
  return schedules;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const schedules = buildFormRates();
  writeFileSync(reviewed, JSON.stringify(schedules, null, 2) + '\n');
  const rows = Object.values(schedules);
  console.log('Basic/rider splits:', rows.filter(s => s.policy_rates).length,
    'New riders only:', rows.filter(s => s.rider_only).length);
}
