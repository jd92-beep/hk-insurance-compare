import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evidenceEntries } from '../src/lib/pdf-evidence.ts';

const db = JSON.parse(readFileSync('public/data/insurance-data.json')).products;
const get = id => db.find(x => x.id === id);
function supporting(product, index) {
  const row = 'coverage[' + index + ']';
  return product.citations.filter(x => x.claim_field === row);
}

test('Manulife: the 180-day threshold, nominal amounts and contradictory rider definitions remain separate', () => {
  const p = get('accident-manulife-thankful-care');
  assert.match(p.coverage[0].limit, /180日內.*100%.*扣除/);
  assert.deepEqual(p.premium_sample.rows.map(x => [x.age30, x.age60]),
    [[1388,1888],[1665.6,2265.6],[1943.2,2643.2],[2220.8,3020.8],[2498.4,3398.4],[2776,3776],[5552,7552],[8328,11328]]);
  const rider = get('accident-manulife-take-care');
  assert.match(rider.coverage[27].limit, /365日.*2星期.*超過.*不超過.*矛盾/);
  const quotes = supporting(rider, 27).filter(c => c.page === 8);
  assert.ok(quotes.some(x => x.quote.includes('有關費用超過')));
  assert.ok(quotes.some(x => x.quote.includes('does not exceed')));
});

test('iTravel Go: assistance is documented for both durations, and follow-up is within 90 days', () => {
  const p = get('travel-msig');
  const added = p.coverage.slice(76, 88);
  for (const period of ['單次','全年']) {
    const rows = added.filter(x => x.item.endsWith('（' + period + '）'));
    assert.equal(rows.length, 6);
    assert.ok(rows.every(x => x.source_url.endsWith('#page=' + x.page) && x.quote));
    assert.ok(rows.some(x => x.item.includes('子女送返')));
    assert.ok(rows.some(x => x.item.includes('傳譯')));
  }
  assert.equal(p.coverage.filter(x => x.limit.includes('回港後90天內延續海外治療')).length, 2);
});

test('MSIG: C overseas emergency annual limit is conditional, both versions linked', () => {
  const p = get('medical-msig');
  const i = p.coverage.findIndex(x => x.item.includes('海外緊急醫療額外保障（優健保C）'));
  assert.match(p.coverage[i].limit, /居住地以外.*每程最多90日.*急症.*6,000,000.*不另加/);
  assert.equal(new Set(supporting(p,i).filter(x => x.page === 28).map(c => c.url)).size, 2);
});

test('iHome helper B is optional, and surgery/day/anaesthesia limits are not annual limits', () => {
  const p = get('home-msig');
  assert.match(p.coverage[7].item, /自選 B/);
  assert.match(p.coverage[7].limit, /14日.*每人每年 HK\$30,000.*每日 HK\$300.*每次外科手術 HK\$10,000.*25%及12.5%/);
  assert.ok(supporting(p,7).some(x => x.page === 31 && x.quote.includes('12.5%')));
});

test('iSafe totals link to original death benefit; insurer and insured termination dates are distinct', () => {
  const p = get('accident-msig');
  for (const i of [3,4]) {
    const links = supporting(p,i);
    assert.ok(links.some(c => c.page === 9 && c.quote === p.coverage[0].quote));
    assert.ok(links.some(c => c.page === 3 && c.quote.includes('fare-payingpassenger')));
  }
  assert.match(p.key_terms[1], /第5條.*第8條/);
  assert.match(p.key_terms[2], /當日終止.*下一個繳費到期日/);
  assert.ok(p.citations.slice(54,58).every(c => c.page === 12 && c.quote.includes('a)')));
});

test('motor: online quote selector is not the proposal form; bank endorsements are not Direct', () => {
  const p = get('motor-msig');
  assert.match(p.premium_notes, /H56.*第三者及綜合.*只見綜合/);
  assert.match(p.key_terms[0], /紙本 H56.*網上索價表只見綜合保障/);
  assert.ok(p.citations.some(c => c.claim_field === 'key_terms[0]' && c.page === 1));
  assert.ok(p.citations.some(c => c.claim_field === 'key_terms[0]' && c.url.endsWith('/getquote')));
  assert.match(p.exclusions[0], /^所有計劃均適用：跨境前.*綜合車保為例.*並非直銷第三者主約/);
  assert.ok(p.citations.some(x => x.url.endsWith('getquote') && x.quote.includes('綜合保障')));
  for (const i of [72,73]) {
    assert.doesNotMatch(p.citations[i].quote, /FreeTowingService/);
    assert.match(p.citations[i+2].quote, /^2\.24-HourFreeTowingService/);
  }
});

test('iHelper: eligibility, dental terms, waiting periods and personal accident exclusions have separate sources', () => {
  const p = get('domestic-helper-msig');
  assert.equal(p.premium_sample.rows.length, 18);
  for (const i of [1,2,3,4,16]) assert.ok(supporting(p,i).some(c => c.page === 7 && c.quote.includes('14天')));
  assert.match(p.coverage[15].limit, /未滿45歲.*90天.*出現徵狀.*不賠/);
  assert.ok(supporting(p,15).some(c => c.page === 20 && c.quote.includes('commencedormanifested')));
  assert.match(p.exclusions[6], /牙齒拋光/);
  assert.match(p.exclusions[7], /駕駛或乘坐.*競賽/);
  assert.ok(p.citations.some(c => c.page === 18 && c.quote.includes('drivingorridinginanykindofrace')));
});

test('Happy Tails: general anaesthesia, shared limits, hip option and age co-insurance', () => {
  const p = get('pet-msig');
  assert.match(p.coverage[1].limit, /全身麻醉/);
  for (const i of [1,2,3,9]) assert.ok(supporting(p,i).some(c => c.page === 2 && c.quote.includes('generalanaesthetic')));
  assert.match(p.coverage[3].limit, /手術日起計最多90天/);
  assert.match(p.coverage[8].limit, /未滿6歲.*12個月.*貓計劃：不適用/);
  const e = evidenceEntries(p);
  for (const i of [14,32]) assert.ok(e.find(x => x.kind === 'citation' && x.index === i)?.review?.scan_regions.length);
});
