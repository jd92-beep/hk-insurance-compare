import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { premiumExamples, sampleColumns, validPremiumSample } from '../src/lib/premium-sample.ts';
import { premiumSourceLinks } from '../src/lib/premium-source-links.ts';
import { flattenProductsForPriceSort } from '../src/lib/price-sorting.ts';
import { evidenceEntries } from '../src/lib/pdf-evidence.ts';

const p = JSON.parse(readFileSync('public/data/insurance-data.json')).products.find(x => x.id === 'accident-msig');

test('iSafe keeps single, couple, and child-count quotes separate from the three H1049 tariffs', () => {
  const asOf = new Date('2026-12-31T15:59:59Z');
  const [base, single, couple, family] = premiumExamples(p, undefined, asOf);
  assert.deepEqual(premiumExamples(p, undefined, new Date('2026-12-31T16:00:00Z')), [base]);
  assert.deepEqual(flattenProductsForPriceSort([p]).map(r => r.numericPrice), [1185,2310,3440]);
  const link = premiumSourceLinks(p, base);
  assert.deepEqual(base.rows.map(r => r.noAge), [1185,2310,3440]);
  for (const row of base.rows) {
    const target = link(row, 'noAge');
    assert.equal(target.page, 5);
    assert.ok(target.summary.startsWith(row.tier));
    assert.ok(!link({...row, noAge: row.noAge + 1}, 'noAge'));
  }
  assert.deepEqual(sampleColumns(single), ['age30','age59']);
  assert.deepEqual(single.rows.map(r => [r.age30, r.age59, r.age60]), [[948.95,948.95,undefined],[1849.85,1849.85,undefined]]);
  assert.ok(!validPremiumSample({...single, rows:[{ plan: 'bad', age59: -1 }]}, p.source_urls));
  assert.ok(!validPremiumSample({...single, rows:[{ plan: 'bad', age59: 5, noAge: 5 }]}, p.source_urls));
  assert.deepEqual(couple.rows.map(r => r.age30), [1779.28,3468.47]);
  assert.deepEqual(family.rows.map(r => r.age30), [2582.58,2582.58,...Array(6).fill(2754.75)]);
  assert.ok(family.rows.every((r,i) => r.plan.endsWith((i+1) + '名子女') && r.tier === p.plan_tiers[2]));
  assert.deepEqual(premiumExamples(p, p.plan_tiers[2], asOf).map(s => s.rows.length), [1,8]);
});

test('iSafe highlights benefit schedule rather than prices; corrections retain controlling English wording', () => {
  assert.match(p.coverage[5].limit, /應付賠款扣減.*中文意譯稱扣減上限/);
  assert.match(p.coverage[13].limit, /傷勢須住院治療，其後進行/);
  const entries = evidenceEntries(p);
  const coverage = entries.filter(e => e.kind === 'coverage');
  assert.equal(coverage.length, 18);
  assert.ok(coverage.every(e => e.review && e.url.endsWith('msig-isafe-paiad0b.pdf#page=9')));
  for (const [page, phrase] of [[2,'notspecifiedabove'],[4,'convalescenttreatment'],[4,'ourwrittenapproval'],[7,'whenhe/sheattainstheageofsixty']]) {
    assert.ok(entries.some(e => e.review && e.page === page && e.quote?.replace(/\s/g,'').includes(phrase)));
  }
});
