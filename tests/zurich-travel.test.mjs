import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {evidenceEntries, findQuoteHighlights, reviewedFragments} from '../src/lib/pdf-evidence.ts';
import {premiumSourceLinks} from '../src/lib/premium-source-links.ts';
import {travelPreview, travelTariffPeriods, matchesTravelPeriod} from '../src/lib/travel-plan-rows.ts';
import {comparableTiers, scopePlanText} from '../src/lib/plan-scope.ts';
import {flattenProductsForPriceSort} from '../src/lib/price-sorting.ts';

const p = JSON.parse(readFileSync('public/data/insurance-data.json')).products.find(v => v.id === 'travel-zurich');
const sample = p.premium_sample;
const levels = comparableTiers(p);

test('Get “Z” Go+ keeps all tariff cells attached to the right band, tier and fee type', () => {
  assert.equal(travelPreview(p).rows.length, 187);
  const shown = sample.rows.filter(r => !r.tariffOnly).map(r => r.noAge);
  assert.deepEqual(shown, [280,470,588,2580,3180]);
  const prices = trip => flattenProductsForPriceSort([p], {categoryId:'travel',trip}).map(r => r.numericPrice);
  assert.deepEqual(prices('single'), shown.slice(0,3));
  assert.deepEqual(prices('annual'), shown.slice(3));
  const link = premiumSourceLinks(p, sample);
  const refs = new Map(evidenceEntries(p).map(e => [e.reviewKey,e]));
  const cells = new Set();
  for (const r of sample.rows) {
    const entry = refs.get(r.evidence.noAge);
    assert.equal(link(r,'noAge').page, r.plan.includes('全年') ? 6 : 5);
    assert.deepEqual(reviewedFragments(entry.quote,entry.review), [r.noAge.toLocaleString('en-HK')]);
    assert.equal(link({...r,noAge:r.noAge+1},'noAge'), undefined);
    cells.add([entry.page,entry.quote,entry.review.premium_cells.firstCell].join(':'));
    if (r.plan.includes('郵輪')) assert.equal(r.tier, levels[2].name);
    if (r.plan.includes('全年')) assert.notEqual(r.tier, levels[0].name);
  }
  assert.equal(cells.size, 169);
  const copy = structuredClone(p);
  copy.premium_sample.rows.at(-1).noAge++;
  assert.equal(travelPreview(copy), null);
});

test('day selector shows the applicable add-ons but not a five-day fee as a day rate', () => {
  const periods = travelTariffPeriods(sample.rows.map(r => r.plan));
  assert.deepEqual(periods, [...Array.from({length:15},(_,i) => '單次'+(i+1)+'日'),
    '單次16–20日','單次21–25日','單次26–30日','額外每日','額外每5日','全年']);
  const rates = (name,column) => sample.rows.filter(r => matchesTravelPeriod(r.plan,name) && r.plan.endsWith(column)).map(r=>r.noAge);
  assert.deepEqual(rates('單次4日','成人'), [160,320,423]);
  assert.deepEqual(rates('單次5日','郵輪加費'), [140]);
  assert.deepEqual(rates('單次6日','郵輪加費'), [280]);
  assert.deepEqual(rates('單次16–20日','長者'), [1180,1413]);
  assert.deepEqual(rates('額外每日','成人'), [35,48]);
  assert.deepEqual(rates('額外每5日','運動及單車加費'), [120,120]);
  assert.deepEqual(rates('全年','兒童加費'), [730,900]);
  assert.deepEqual(rates('全年','郵輪加費'), []);
});

test('a split, printed band anchors the whole row, but the actual fee must be one exact cell', () => {
  const quote = '1-5 120 140 60';
  const select = {firstCell:2,cellCount:1};
  const good = ['1','-','5','120','140','60'];
  assert.deepEqual(findQuoteHighlights(good, quote,select),{status:'matched',spans:[
    {start:{run:4,offset:0},end:{run:4,offset:3}}]});
  assert.equal(findQuoteHighlights(good,quote,{...select,firstCell:0}).status,'not-found');
  assert.equal(findQuoteHighlights(['1-5','120','14','0','60'],quote,select).status,'not-found');
  assert.equal(findQuoteHighlights(['11-5','120','140','60'],quote,select).status,'not-found');
  assert.equal(findQuoteHighlights([...good,...good],quote,select).status,'ambiguous');
});

test('the policy narrows the cruise extension and does not promise cancellation for any reason', () => {
  const limit = item => p.coverage.find(c=>c.item===item).limit;
  const cruise = levels.map(t => scopePlanText(limit('郵輪旅遊保障（單次自選）'),t,levels,'coverage').text);
  assert.deepEqual(cruise.slice(0,2),['不適用','不適用']);
  assert.match(cruise[2], /另付費.*各加 HK\$20,000/);
  assert.match(limit('取消旅程'),/並非任意取消/);
  assert.match(limit('旅程延誤津貼'),/首10小時後再滿12小時/);
  assert.match(limit('海外醫療費用'),/400,000.*1,000,000.*1,500,000/);
  assert.ok(p.exclusions.some(s=>/中國合法居民.*身份證/.test(s)));
  assert.ok(p.key_terms.some(s=>/只有長者陪同/.test(s)));
});
