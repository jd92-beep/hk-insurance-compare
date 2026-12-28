import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { premiumExamples, sampleTimeContext } from '../src/lib/premium-sample.ts';
import { coverageSupplementLinks } from '../src/components/product/citation/clause-source.ts';

const data = JSON.parse(readFileSync('public/data/insurance-data.json')).products;
const get = id => data.find(p => p.id === id);
const asOf = new Date('2026-12-28T06:10:00Z');
const expired = new Date('2026-12-31T16:00:00Z');

test('iTravel Go: no-code and code observations stay separate from each other and the published tariff', () => {
  const p = get('travel-msig');
  const [tariff, single, annual] = premiumExamples(p, undefined, asOf);
  assert.deepEqual(tariff.rows.map(r => r.noAge), [411,308,237,2426,2092,1151,6065,5231,2877]);
  assert.doesNotMatch(sampleTimeContext(single), /首年/);
  assert.deepEqual(single.rows.map(r => r.noAge), [267.42,200.4,154.2,226.28,169.57,130.48]);
  assert.deepEqual(annual.rows.map(r => r.noAge), [1942.74,1675.27,921.72,1578.48,1361.16,748.9]);
  assert.deepEqual(premiumExamples(p, '計劃B', asOf).map(x => x.rows.map(r => r.noAge)),
    [[308,2092,5231],[200.4,169.57],[1675.27,1361.16]]);
  for (const [trial,code] of [[single,'MSIG10'],[annual,'MSIG15']]) {
    assert.equal(trial.method, 'official-calculator');
    assert.match(trial.conditions, /不問年齡.*徵費/);
    assert.ok(trial.rows.every((r,i) => r.plan.includes(i < 3 ? '未輸入優惠碼' : code)));
    assert.equal(trial.trialOffer.source, p.promo.source_url);
  }
  assert.deepEqual(premiumExamples(p, undefined, expired), [tariff]);
});

test('iTravel Go: require precise cash-allowance triggers, real cross-document links and matching periods', () => {
  const p = get('travel-msig');
  const supplements = coverageSupplementLinks(p);
  for (const offset of [0,39]) {
    assert.match(p.coverage[offset+7].limit, /30天內.*按金/);
    assert.match(p.coverage[offset+8].limit, /早於原定回程日返港.*未用.*按金/);
    assert.match(p.coverage[offset+18].limit, /去程.*暫時遺失.*6小時.*一次性.*延誤時數/);
    assert.ok(supplements.get(offset+18).some(x => x.page === 14 && x.summary.includes('第5.2條')));
    assert.ok(supplements.get(offset+23).some(x => x.page === 8 && x.summary.includes(offset ? '未滿65歲' : '未滿70歲')));
    assert.ok(supplements.get(offset+34).some(x => x.page === (offset ? 35 : 38) && x.summary.includes('24小時')));
  }
});

test('MSIG VHIS: attained-age tariffs are annual and monthly alternatives; SMM prices are totals', () => {
  const p = get('medical-msig');
  const schedules = [
    ['S00029-01-000-02',4104,380,9666,895],
    ['F00023-01-000-02',6966,645,15822,1465],
    ['F00023-01-001-02',9018,835,20304,1880],
    ['F00023-02-000-02',10800,1000,23652,2190],
    ['F00023-02-001-02',13932,1290,30294,2805],
    ['F00023-03-000-02',16740,1550,34938,3235],
    ['F00023-03-001-02',21654,2005,44820,4150],
  ];
  for (const [cert, a, m, a60, m60] of schedules) {
    for (const [field, age, annual, monthly] of [['premium_range',30,a,m], ['premium_notes',60,a60,m60]]) {
      const row = p[field].split('。').find(x => x.includes(cert));
      assert.ok(row.includes('已屆'+age+'歲年繳標準保費 HK$'+annual.toLocaleString('en-US')+'，月繳 HK$'+monthly.toLocaleString('en-US')));
    }
  }
  assert.match(p.key_terms[27], /已包|合計|總|包括/);
});

test('MSIG: coverage conditions preserve plan A surgery caps, version pairs and mixed admission triggers', () => {
  const p = get('medical-msig');
  const links = coverageSupplementLinks(p);
  assert.equal(p.key_terms.filter(x => x.includes('較有利保單持有人')).length, 2);
  assert.match(p.coverage[22].limit,/320,000.*160,000.*80,000.*32,000/);
  for (const j of [12,27,51,75]) {
    assert.match(p.coverage[j].limit, /無法明確分攤.*最初/);
    if (j === 12) continue;
    assert.match(p.coverage[j+2].limit, /原住院.*家庭狀況/);
    assert.match(p.coverage[j+4].limit, /書面轉介.*註冊中醫/);
    assert.match(p.coverage[j+11].limit, /1,000.*20%.*計共同保險/);
    assert.ok(links.get(j+4).some(x => x.page === 30 && x.summary.includes('賠償順序')));
    assert.ok(links.get(j-10).some(x => x.page === 31 && x.summary.includes('附加額外醫療保障')));
  }
});

test('motor: both languages and claims examples stay with their reviewed coverage rows, not PDF marks', () => {
  const links = coverageSupplementLinks(get('motor-msig'));
  for (const [row, indices] of [[0, [0,1]], [1, [2]], [2, [3]], [5, [4,5]], [9, [6]]]) {
    const ext = links.get(row).filter(e => e.external);
    assert.deepEqual(ext.map(e => Number(new URL(e.href, 'https://example.invalid').searchParams.get('entry'))), indices);
    assert.ok(ext.every(e => e.page === null));
  }
});
