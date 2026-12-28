import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evidenceEntries, reviewedFragments } from '../src/lib/pdf-evidence.ts';
import { premiumSourceLinks } from '../src/lib/premium-source-links.ts';
import { travelPreview } from '../src/lib/travel-plan-rows.ts';
import { comparableTiers, scopePlanText } from '../src/lib/plan-scope.ts';
import { flattenProductsForPriceSort } from '../src/lib/price-sorting.ts';

const p = JSON.parse(readFileSync('public/data/insurance-data.json')).products.find(p => p.id === 'travel-prudential');
const levels = comparableTiers(p);
const s = p.premium_sample;
const limit = item => p.coverage.find(c => c.item === item).limit;

test('PRUChoice Travel: name, family column, day and page must all match a single highlighted tariff cell', () => {
  assert.equal(travelPreview(p).rows.length, 266);
  assert.equal(s.rows.filter(r => !r.tariffOnly).length, 3);
  const link = premiumSourceLinks(p, s);
  const entries = new Map(evidenceEntries(p).map(e => [e.reviewKey, e]));
  assert.equal(new Set(s.rows.map(r => r.evidence.noAge)).size, 266);
  for (const r of s.rows) {
    const e = entries.get(r.evidence.noAge);
    assert.equal(link(r,'noAge').page, r.tier === levels[0].name ? 1 : 2);
    const period = r.plan.split(' · ')[1];
    const index = period.startsWith('全年') ? Number(period.endsWith('家庭'))
      : period.startsWith('額外每週') ? 32 : Number(period.match(/\d+/)[0]) - 1;
    assert.deepEqual(e.review.premium_cells, { firstCell: index, cellCount: 1 });
    assert.deepEqual(reviewedFragments(e.quote, e.review), [r.noAge.toLocaleString('en-HK')]);
    assert.equal(link({...r, plan: r.plan + '（其他）'},'noAge'), undefined);
    assert.equal(link({...r, noAge: r.noAge + 1},'noAge'), undefined);
  }
  const copy = structuredClone(p);
  copy.premium_sample.rows.at(-1).noAge = 2130;
  assert.equal(travelPreview(copy), null);
});
test('PRUChoice Travel: price sorting keeps the two seven-day prices apart from the annual individual rate', () => {
  const prices = trip => flattenProductsForPriceSort([p], {categoryId: 'travel', trip}).map(r => r.numericPrice);
  assert.deepEqual(prices('single'), [260,450]);
  assert.deepEqual(prices('annual'), [2130]);
  assert.deepEqual(s.rows.filter(r => r.plan.includes('全年')).map(r => r.noAge), [2130,4260]);
  assert.equal(s.rows.find(r => r.plan.startsWith('全球單次保障 · 單次4日個人')).noAge, 379);
});
test('PRUChoice Travel: governing wording and extensions override ambiguous summary boundaries', () => {
  assert.match(limit('醫療支援保障'), /71歲.*600,000/);
  assert.match(limit('租車自負額'), /9座或以上不保/);
  assert.match(limit('人身意外保障'), /總限額 HK\$1,200,000.*1,240,000/);
  assert.match(limit('惡劣天氣、天災等取消條件'), /至少一半/);
  assert.match(limit('更改行程'), /超過8小時/);
  assert.match(limit('行李延誤'), /至少8小時/);
  assert.match(limit('新冠取消旅程'), /憑證發出後3天內/);
  const china = levels.map(l => scopePlanText(limit('中國醫療卡服務'),l,levels,'coverage').text);
  assert.deepEqual(china.slice(0,2), ['不適用','不適用']);
  assert.match(china[2], /MedPass/);
  assert.ok(p.citations.some(c => c.page === 6 && c.quote.replaceAll(' ','').includes('9seatsorabove')));
});

test('PRUChoice: applicant and journey rules survive every tier; annual is not one-way', () => {
  for (const [i, level] of levels.entries()) {
    const [age, duration, end] = p.key_terms.slice(0, 3).map(value =>
      scopePlanText(value, level, levels, 'term')?.text ?? '');
    assert.match(age, /18歲.*71歲/);
    assert.match(age, i === 2 ? /最高80歲/ : /不設年齡上限/);
    assert.doesNotMatch(age, i === 2 ? /不設年齡上限/ : /最高80歲/);
    assert.match(duration, /離開香港入境櫃台前/);
    assert.match(duration, i === 2 ? /90日.*保險期內/ : /6個月.*180天/);
    assert.doesNotMatch(duration, i === 2 ? /180天/ : /90日/);
    assert.match(end, i === 2 ? /不限旅程數目/ : /首次回港.*單段保障.*7天/);
  }
});

test('PRUChoice: pet certificate dates and English cancellation threshold have their own links', () => {
  for (const i of [7, 24]) {
    assert.match(p.coverage[i].limit, /申請人.*同列.*出發日前生效.*索償事件發生時仍然有效/);
    assert.ok(p.citations.some(c => c.claim_field === 'coverage[' + i + ']' && c.page === 8 &&
      /effectivebeforethedeparturedate.*stillinforceatthetime/.test(c.quote.replace(/\s+/g, ''))));
  }
  assert.ok(p.citations.some(c => c.claim_field === 'coverage[20]' && c.page === 3 &&
    c.quote.includes('atleasthalf')));
});
