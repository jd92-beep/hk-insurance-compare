import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { premiumAnchor } from '../src/lib/vhis-premium-anchors.ts';
import { wordingAnchor, wordingClauses, wordingSupplements } from '../src/lib/vhis-wording.ts';
import { standardPremiumAgeNote } from '../src/components/product/vhis-utils.ts';
import { comparableTiers, scopePlanText } from '../src/lib/plan-scope.ts';
import { lowerFlexiPremium } from '../src/components/vhis/vhis-listing-sort.ts';
import { standardAt, flexiAt } from '../src/lib/vhis-premium.ts';

const read = f => JSON.parse(readFileSync(f));
const registry = read('public/data/vhis-plans.json');
const grid = read('public/data/vhis-premiums.json');
const proofs = base => read('src/lib/generated/vhis-anchors/' + base + '.json');

const plan = read('public/data/insurance-data.json').products.find(p => p.id === 'medical-zurich');
const base = 'S00024';

test('Zurich: the rightmost government provider spans both entry cohorts', () => {
  const { cert_no: c, premium_doc_url: url } = registry.standard_plans.find(x => x.cert_base === base);
  assert.match(standardPremiumAgeNote(base, 0), /15日/);
  assert.equal(standardPremiumAgeNote(base, 1), undefined);
  assert.deepEqual(standardAt(grid, base, 65).formPrices.map(x => [x.amounts, x.renewal]),
    [[[10116, 9456], true], [[16848, 15768], false]]);
  for (let age = 65; age <= 80; age++) {
    const { male, female, formPrices, renewalOnly } = standardAt(grid, base, age);
    assert.equal(renewalOnly, false);
    assert.deepEqual([male, female], formPrices[1].amounts);
  }
  assert.equal(standardAt(grid, base, 81).renewalOnly, true);
  const proof = proofs(base);
  const get = group => premiumAnchor(proof, c, url, 65, undefined, group);
  assert.deepEqual(get(0).monthlyRates, ['HK$843','HK$788']);
  assert.deepEqual(get(1).monthlyRates, ['HK$1,404','HK$1,314']);
  assert.equal(get(0).page, 2);
  assert.equal(get(1).page, 3);
  assert.equal(get(2), null);
  proof[c].laterEntry.rows[0] = proof[c].rows[65];
  assert.equal(get(1), null);
});

test('Zurich: thirteen government schedules, supplements, limits and optional SMM', () => {
  const rows = [...registry.standard_plans.filter(r => r.cert_base === base),
    ...registry.flexi_products.filter(r => ['F00036','F00044'].includes(r.cert_base)).flatMap(r => r.levels)];
  assert.equal(rows.length, 13);
  const tiers = comparableTiers(plan);
  assert.match(tiers.find(t => t.id === 'f00036').name, /智選無憂\+/);
  assert.match(tiers.find(t => t.id === 'f00044').name, /智選無憂」/);
  assert.match(plan.product_name, /HealthSure/);
  assert.match(plan.product_name, /HealthFlexi/);
  assert.doesNotMatch(plan.product_name, /SmartChoice/);
  for (const { cert_no: c, plan_doc_url: url } of rows) {
    const annual = wordingAnchor(c, url);
    const limits = plan.coverage.filter(x => x.item.endsWith('（' + c + '）'));
    const lookup = name => limits.find(x => x.item.startsWith(name + '（'));
    assert.equal(lookup('每年保障限額').quote, annual.quote);
    assert.ok(limits.every(x => x.source_url.startsWith(annual.localUrl + '#page=')));
    assert.deepEqual(wordingSupplements(c, url).map(v => v.effectiveDate), ['2022-01-01','2023-01-01']);
    const clauses = wordingClauses(c, url);
    assert.ok(clauses.length);
    assert.match(lookup('訂明診斷成像檢測').limit, /30%共同保險/);
    if (c.startsWith('S')) {
      assert.equal(limits.length, 14);
      assert.match(annual.quote, /420,000$/);
    } else if (c.startsWith('F00036')) {
      assert.match(annual.quote, /附加保障1.-8.的每年保障限額每保單年度\$6,000,000$/);
      assert.match(lookup('終身保障限額').quote, /25,000,000$/);
      assert.match(lookup('保障地域及自付費').limit, /標準半私家房/);
      assert.equal(lookup('附加醫療保障'), undefined);
    } else {
      const smm = c.endsWith('001-02'), advanced = c.startsWith('F00044-02-');
      assert.equal(annual.page, smm ? 43 : 42);
      assert.match(annual.quote, /附加保障1.-7.的每年保障限額/);
      assert.ok(annual.quote.endsWith(advanced ? '750,000' : '550,000'));
      assert.equal(!!lookup('附加醫療保障'), smm);
      assert.equal(clauses.some(v => v.label === '附加醫療保障'), smm);
      if (smm) {
        const extra = lookup('附加醫療保障');
        assert.match(extra.limit, /181日.*26日.*80%.*20%/);
        assert.ok(extra.quote.endsWith(advanced ? '240,000' : '120,000'));
      }
    }
    if (c.startsWith('F')) {
      for (let age = 65; age <= 80; age++) {
        const rate = flexiAt(grid, c, age);
        assert.equal(rate.laterEntryMinimum, Math.min(...rate.formPrices[1].amounts));
      }
    }
  }
});

test('Zurich: keep the two similarly named Flexi plans separate in every scoped benefit', () => {
  const tiers = comparableTiers(plan);
  assert.equal(tiers.length, 3);
  const expected = { S00024: 14, F00036: 208, F00044: 98 };
  for (const tier of tiers) {
    const code = tier.id.toUpperCase();
    const scoped = plan.coverage.filter(c => scopePlanText(c.limit, tier, tiers, 'coverage'));
    assert.equal(scoped.length, expected[code]);
    assert.ok(scoped.every(c => c.item.includes(code + '-')));
    const exclusions = plan.exclusions.filter(t => scopePlanText(t, tier, tiers, 'term'));
    assert.equal(exclusions.length, 14);
    assert.ok(exclusions.every(t => t.includes(code)));
    assert.equal(scoped.some(c => c.item.startsWith('附加醫療保障')), code === 'F00044');
    assert.equal(scoped.some(c => c.item.startsWith('善終服務保障')), code === 'F00036');
  }
});

test('Zurich Flexi: show and rank a new applicant by the correct male/female pair, never a lower renewal price', () => {
  const levels = registry.flexi_products.filter(r => ['F00036','F00044'].includes(r.cert_base)).flatMap(r => r.levels);
  assert.equal(levels.length, 12);
  for (const { cert_no: cert } of levels) {
    for (let age = 0; age <= 99; age++) {
      const rate = flexiAt(grid, cert, age);
      const eligible = rate.formPrices.filter(row => !row.renewal);
      assert.equal(rate.policyRates, undefined);
      assert.equal(eligible.length, age <= 80 ? 1 : 0);
      if (age > 80) {
        assert.equal(lowerFlexiPremium(rate), null);
        continue;
      }
      const band = grid.flexi[cert].form_bands[age < 65 ? 0 : 1];
      const pair = band.rates[age - band.start];
      assert.equal(pair.length, 2);
      assert.deepEqual(eligible[0].amounts, pair);
      assert.equal(lowerFlexiPremium(rate).value, Math.min(...pair));
      if (age >= 65) assert.equal(rate.formPrices[0].renewal, true);
    }
  }
});
