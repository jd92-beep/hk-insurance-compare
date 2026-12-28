import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evidenceEntries, findQuoteHighlights } from '../src/lib/pdf-evidence.ts';
import { premiumSourceLinks } from '../src/lib/premium-source-links.ts';
import { comparableTiers, scopePlanText } from '../src/lib/plan-scope.ts';
import { promoDisplay } from '../src/lib/premium-display.ts';

const p = JSON.parse(readFileSync('public/data/insurance-data.json')).products.find(x => x.id === 'travel-hang-seng');

test('Travelsure: individual price is not the identical final pair for friends', () => {
  const rates = p.premium_sample;
  const links = premiumSourceLinks(p, rates);
  const refs = evidenceEntries(p).filter(e => e.kind === 'citation');
  assert.deepEqual(rates.rows.map(r => r.noAge), [72,54,154,116,254,191,405,304,519,389]);
  for (const [i,row] of rates.rows.entries()) {
    assert.equal(links(row, 'noAge').page, [1,1,1,2,3][Math.floor(i/2)]);
    const ref = refs.find(r => r.reviewKey === row.evidence.noAge);
    const runs = ref.quote.split(' ');
    const k = i%2 + 1;
    assert.equal(runs[k], runs[k+8]);
    assert.equal(Number(runs[k]), row.noAge);
    const hit = findQuoteHighlights(runs, ref.quote, ref.review.premium_cells);
    assert.deepEqual(hit.spans.map(s => [s.start.run, s.end.run]), [[k,k]]);
    assert.equal(links({...row,noAge:row.noAge+1},'noAge'), undefined);
  }
});
test('Travelsure: quote, printed rounding and promotion dates remain distinct', () => {
  const [trial] = p.premium_trials;
  assert.equal(trial.method, 'official-calculator');
  assert.deepEqual(trial.rows.map(r => r.noAge), [190.50,190.50,303.75,389.25,54,115.50]);
  for (const r of trial.rows) assert.ok(!('age30' in r || 'age60' in r));
  assert.equal(trial.rows.find(r => /澳門.*7日/.test(r.plan)).tier, '標準計劃');
  assert.equal(trial.rows.find(r => /澳門.*3日/.test(r.plan)).tier, '基本計劃');
  assert.equal(promoDisplay(p, new Date('2026-12-31T15:59:00Z')).present,true);
  assert.equal(promoDisplay(p, new Date('2026-12-31T16:00:00Z')).present,false);
});
test('Travelsure: agent, age limits, threshold and policy wording take priority', () => {
  assert.equal(p.insurer_zh, '恒生銀行');
  assert.match(p.product_name_zh,/安達承保/);
  const tiers = comparableTiers(p);
  for (const tier of tiers) {
    const v = scopePlanText(p.coverage[0].limit, tier, tiers).text;
    assert.match(v, /^單次旅程：.*須立刻通知.*首筆費用產生起12個月.*B節總額/);
    assert.deepEqual(v.match(/HK\$[\d,]+/g), [tier.name === '基本計劃' ? 'HK$600,000' : 'HK$1,000,000']);
  }
  for (const name of ['行李延誤','租車自負額']) {
    const entry = p.coverage.find(r => r.item === name);
    const scoped = tiers.map(t => scopePlanText(entry.limit, t, tiers, 'coverage').text);
    assert.match(scoped[0], /不適用/);
    assert.doesNotMatch(scoped[0], /HK\$/);
    assert.match(scoped[1], /HK\$/);
  }
  assert.match(p.coverage.find(r => r.item === '行李延誤').limit,/超過連續10小時/);
  assert.match(p.coverage.find(r => r.item === '安恤金').limit,/疾病除外/);
  assert.match(p.exclusions.join(' '), /PHEIC/);
});

test('Travelsure: show both alert conditions on each tier; do not confuse cancellation and curtailment', () => {
  const tiers = comparableTiers(p);
  for (const tier of tiers) {
    const benefits = name => scopePlanText(p.coverage.find(c => c.item === name).limit, tier, tiers, 'coverage')?.text;
    assert.match(benefits('取消旅程'),/投保後發生.*7日內仍持續.*購保至少1日後.*出發前7日內任何時間生效.*50%.*黑轉紅不保/);
    assert.match(benefits('縮短旅程'),/境外途中.*提早直接返港.*50%/);
    assert.doesNotMatch(benefits('縮短旅程'), /出發前7日/);
  }
  assert.ok(p.citations.some(c => c.page === 15 && c.quote.includes('BlackAlert') &&
    c.quote.includes('RedAlert') && c.quote.includes('atleastone(1)dayafter')));
});

test('Travelsure: shared time limits and cancellation evidence stay on both tiers', () => {
  const tiers = comparableTiers(p);
  assert.equal(tiers.length, 2);
  for (const tier of tiers) {
    for (const [index, expected] of [[0, /須立刻通知.*B\(a\)不保自首筆費用產生起12個月後的開支.*B節總額/], [1, /結束後/], [3, /24個月/], [18, /須危及生命/]]) {
      assert.match(scopePlanText(p.coverage[index].limit, tier, tiers).text, expected);
    }
  }
});
