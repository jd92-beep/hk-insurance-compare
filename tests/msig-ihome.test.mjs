import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evidenceEntries } from '../src/lib/pdf-evidence.ts';
import { premiumExamples } from '../src/lib/premium-sample.ts';
import { premiumSourceLinks } from '../src/lib/premium-source-links.ts';
import { flattenProductsForPriceSort } from '../src/lib/price-sorting.ts';
import { comparableTiers, scopePlanText } from '../src/lib/plan-scope.ts';

const p = JSON.parse(readFileSync('public/data/insurance-data.json')).products.find(x => x.id === 'home-msig');

test('MSIG iHome: 5 floor areas per tier, separate published, direct and helper-inclusive rates', () => {
  const prices = flattenProductsForPriceSort([p]);
  assert.deepEqual(prices.map(row => row.numericPrice), [1340, 1100]);
  assert.ok(prices.every(row => row.priceBasis.includes('500呎') && !row.isQuoteOnly));
  const refs = new Set();
  for (const [i, tier] of p.plan_tiers.entries()) {
    const examples = premiumExamples(p, tier, new Date('2026-12-31T15:59:59Z'));
    assert.deepEqual(premiumExamples(p, tier, new Date('2026-12-31T16:00:00Z')), [examples[0]]);
    assert.deepEqual(examples.map(s => s.method), ['published-table', 'official-calculator', 'official-calculator']);
    const [table, basic, helper] = examples;
    const byAmount = premiumSourceLinks(p, table);
    assert.deepEqual(table.rows.map(r => r.noAge), i ? [1100,1400,1740,2210,2580] : [1340,1740,2170,2780,3250]);
    for (const row of table.rows) {
      const link = byAmount(row, 'noAge');
      assert.equal(link.page, 8);
      assert.match(link.summary, new RegExp('計劃' + (i ? 'B' : 'A')));
      assert.ok(!byAmount({ ...row, noAge: row.noAge + 1 }, 'noAge'));
      refs.add(link.href);
    }
    assert.ok([basic, helper].every(s => s.checked === '2026-12-28' && s.source.endsWith('/quote')));
    assert.deepEqual(basic.rows.map(r => r.noAge), i ? [605.61,770.77,957.96,1216.72,1420.42] : [737.74,957.96,1194.69,1530.53,1789.29]);
    // Do not round the advertised discount back into the quote: the rider changes the levy arithmetic.
    assert.deepEqual(helper.rows.map(r => r.noAge), i ? [1018.51,1183.67,1370.86,1629.62,1833.32] : [1150.64,1370.86,1607.59,1943.43,2202.19]);
    assert.match(helper.conditions, /少一至兩仙/);
  }
  assert.equal(refs.size, 10);
});

test('MSIG iHome: both plans retain sublimit conflicts and link both printed disability percentages', () => {
  const tiers = comparableTiers(p);
  const benefit = name => p.coverage.find(row => row.item.startsWith(name));
  for (const [i, tier] of tiers.entries()) {
    const scope = name => scopePlanText(benefit(name).limit, tier, tiers, 'coverage').text;
    assert.match(scope('家居財物'), i ? /750,000/ : /1,000,000/);
    assert.match(scope('租客法律責任'), i ? /75,000/ : /100,000/);
    assert.match(scope('戶外財物'), /50,000.*10,000.*差異/);
    assert.match(scope('環保生活保障'), /每期.*1,000.*每件/);
    assert.match(scope('個人意外身故及永久傷殘'), /17%.*2%.*英文原文為準/);
  }
  const reviewed = evidenceEntries(p).filter(e => e.review && e.url.includes('ihmad04'));
  assert.ok(reviewed.some(e => e.page === 9 && /alltoesofonefoot.*17%/.test(e.quote)));
  assert.ok(reviewed.some(e => e.page === 27 && /單足所有腳趾2%/.test(e.quote)));
  assert.ok(reviewed.some(e => e.page === 18 && e.quote.includes('意譯本')));
});

test('iHome: general and water excesses differ and the disability exception is a separate PDF target', () => {
  const entries = evidenceEntries(p);
  const heading = i => entries.find(e => e.kind === 'coverage' && e.index === i)?.review?.coverage_heading;
  assert.match(p.coverage[0].limit, /一般每宗自負 HK\$500.*水損/);
  assert.match(p.coverage[11].limit, /證明.*10,000.*20%較高/);
  assert.equal(heading(3),'租客法律責任');
  assert.equal(heading(31),'網上購物保障');
  assert.equal(heading(34),'山泥傾瀉及地陷');
  assert.equal(heading(40),'DEATH');
  assert.ok(entries.some(e => e.kind === 'citation' && e.review && e.item.includes('單足全部腳趾') && e.quote.endsWith('17%')));
});
