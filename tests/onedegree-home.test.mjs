import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { premiumExamples } from '../src/lib/premium-sample.ts';
import { comparableTiers, scopePlanText } from '../src/lib/plan-scope.ts';
import { rankHomeProducts } from '../src/lib/homeRanking.ts';
import { extractItemPrice } from '../src/lib/price-sorting.ts';

const home = JSON.parse(readFileSync('public/data/insurance-data.json')).products.find(p => p.id === 'home-onedegree');
const tiers = comparableTiers(home);
const limit = (label, i) => scopePlanText(home.coverage.find(c => c.item.startsWith(label)).limit, tiers[i], tiers, 'coverage').text;

test('OneDegree Home: verified owner calculator values, not a sortable tariff or a per-age quote', () => {
  assert.equal(extractItemPrice(home).numericPrice, null);
  const base = [[1086,760],[1458,1020],[1872,1310]];
  const preselected = [[1706,1194],[2078,1454],[2492,1744]];
  for (const [i, tier] of home.plan_tiers.entries()) {
    const visible = premiumExamples(home, tier, new Date('2026-12-31T15:59:59Z'));
    assert.equal(visible.length, 8);
    const regular = visible.slice(0, 4);
    const discounts = visible.slice(4);
    const [owner, rents, extras, pets] = regular;
    assert.deepEqual(premiumExamples(home, tier, new Date('2026-12-31T16:00:00Z')), regular);
    const values = (table, prefix) => [...table.rows, ...discounts[regular.indexOf(table)].rows].filter(row => row.plan.startsWith(prefix + ' · ')).map(row => {
      assert.equal(row.tier, tier);
      assert.equal(row.age30, undefined);
      assert.equal(row.age60, undefined);
      return row.noAge;
    });
    assert.deepEqual(values(owner, '500呎'), base[i]);
    assert.deepEqual(values(rents, '租戶基本'), base[i]);
    assert.deepEqual(values(rents, '出租基本'), base[i]);
    assert.deepEqual(values(extras, '結構＋停課及住院'), preselected[i]);
    assert.deepEqual(values(extras, '家電維修'), i === 2 ? [3202,2241] : []);
    assert.notDeepEqual(values(pets, '租戶＋責任及損毀'), values(pets, '租戶＋責任'));
  }
});

test('OneDegree Home: keep exclusions and tier-specific amounts after filtering', () => {
  for (let i = 0; i < tiers.length; i++) {
    assert.ok(limit('臨時住宿', i).includes(['50,000','75,000','100,000'][i]));
    assert.match(limit('家居財物', i), /不足額投保/);
    assert.match(limit('室內裝修', i), i === 0 ? /^不適用$/ : /60日.*爆喉/);
    assert.match(limit('家電維修', i), i === 2 ? /40,000.*電視屏幕.*不保/ : /^不適用$/);
    assert.match(limit('租客蓄意', i), /20,000.*200,000.*定罪/);
  }
  for (const page of [56,59,60]) {
    assert.ok(home.citations.some(x => x.page === page && x.url.endsWith('odhk-homev8.pdf#page=' + page)));
  }
});

test('OneDegree Home: retain both spoilage causes and the optional warranty exclusion only on eligible tiers', () => {
  assert.equal(tiers.length, 3);
  for (const [i, tier] of tiers.entries()) {
    const food = limit('冷凍食品', i);
    assert.match(food, /佔用者.*未滿5年.*剛好5年須核實.*供電意外故障.*蓄意.*溫度變化.*重置成本/);
    assert.deepEqual(food.match(/HK\$[\d,]+/g), [['HK$3,000', 'HK$4,500', 'HK$6,000'][i]]);
    const warranty = scopePlanText(home.exclusions[8], tier, tiers, 'term');
    if (tier.name === '尊尚計劃') assert.match(warranty.text, /家電自選.*保養.*製造商.*保修優先.*保修期內不納入此項/);
    else assert.equal(warranty, null);
  }
  for (const foreign of ['另一原因為尊尚計劃保障', '另一原因為HK$4,500', '另一計劃提供其他保障']) {
    const sample = '標準計劃：HK$100；適用條件：受保住所。' + foreign;
    assert.doesNotMatch(scopePlanText(sample, tiers[0], tiers).text, /另一/);
  }
  assert.equal(scopePlanText('標準計劃：不替代現有保養；尊尚計劃：保修優先，保修期內不納入此項',
    tiers[0], tiers, 'term').text, '不替代現有保養');
});

test('OneDegree Home: tie home ranking to evidence and never use pet daily lodging for a person', () => {
  for (const scenario of ['tenant','owner','landlord','leaks','pet','helper']) {
    const [result] = rankHomeProducts([home], scenario);
    const row = id => result.rows.find(e => e.evidence?.id === id)?.evidence;
    for (const r of result.rows) if (r.evidence) assert.match(r.evidence.evidenceHref, /[?&]ref=[a-f0-9]+/);
    if (scenario === 'leaks') assert.equal(row('excess').value, 1500);
    if (scenario === 'tenant' || scenario === 'owner') assert.equal(row('lodging').value, undefined);
    if (scenario === 'helper') assert.ok(result.rows.every(r => !r.evidence));
  }
});
