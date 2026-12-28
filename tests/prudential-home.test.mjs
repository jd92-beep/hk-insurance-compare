import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { comparableTiers, scopePlanText } from '../src/lib/plan-scope.ts';
import { flattenProductsForPriceSort } from '../src/lib/price-sorting.ts';

const p = JSON.parse(readFileSync('public/data/insurance-data.json')).products.find(p => p.id === 'home-prudential');
const tiers = comparableTiers(p);
const row = name => tiers.map(t => scopePlanText(p.coverage.find(c => c.item === name).limit, t, tiers).text);
test('PRUChoice Home: do not transpose neighbouring rows or borrow Deluxe and Landlord cover', () => {
  assert.deepEqual(tiers.map(t => t.name), ['小康之家', '卓爾之家']);
  assert.match(row('家居財物保障')[1], /1,500,000.*每件HK\$150,000/);
  assert.match(row('貴重財物')[1], /每件HK\$20,000.*每年HK\$300,000/);
  assert.match(row('第三者法律責任保障')[1], /每年HK\$15,000,000/);
  assert.match(row('鄰居單位水濕保障')[0], /每年HK\$5,000.*不論過失/);
  assert.match(row('鄰居單位水濕保障')[1], /每年HK\$8,000.*不論過失/);
  assert.match(row('個人身份被盜用')[1], /每宗HK\$30,000.*每年HK\$60,000/);
  const renovation = row('室內裝修或翻新工程')[1];
  assert.match(renovation, /少於連續60天/);
  assert.match(renovation, /英文保單工程總值不超過HK\$300,000/);
  assert.match(renovation, /英文冊寫低於此額.*剛好30萬元請核對/);
  assert.ok(!p.coverage.some(c => /追租|查漏|鋁窗/.test(c.item)));
});
test('PRUChoice Home: distinguish 500 sq ft saleable from 500 sq ft gross, keep extras separate', () => {
  assert.deepEqual(flattenProductsForPriceSort([p]).map(x => x.numericPrice), [880, 1240]);
  for (const [i,t] of tiers.entries()) {
    const note = scopePlanText(p.premium_notes, t, tiers, 'premium-note').text;
    assert.ok(note.includes('建築500呎') && note.includes(i ? 'HK$860' : 'HK$680') && note.includes('電器保養需HK$589'));
  }
  const rates = p.citations.filter(c => c.url.includes('home-premium-0322.pdf') && c.claim_summary.includes('基本年費'));
  assert.equal(rates.length, 13);
  assert.equal(rates.filter(c => c.claim_summary.includes('小康無表列費率')).length, 5);
  assert.equal(p.citations.filter(c => c.claim_summary.includes('電器保養每年另加')).length, 13);
});

test('PRUChoice Home HK: vacancy wording and loss excess rules stay bound to their sections', () => {
  const ix = p.exclusions.findIndex(e => e.includes('連續空置超過45日'));
  assert.match(p.exclusions[ix], /樓宇結構.*書面同意.*水管爆裂及水浸.*仍須符合其他條件.*英文為準/);
  const cites = p.citations.filter(c => c.claim_field === 'exclusions[' + ix + ']');
  assert.ok(cites.some(c => c.page === 5 && c.quote.replaceAll(/\s/g, '').includes('inexcessofForty-five')));
  assert.ok(cites.some(c => c.page === 20 && c.quote.includes('均以英文內容為準')));
  assert.ok(row('家居財物水濕自負額').every(s => /類似物品.*1,000.*10%.*不適用於第三者法律責任/.test(s)));
  assert.ok(row('樓宇結構保障（自選）').every(s => /自負額每宗HK\$3,000.*火災或爆炸/.test(s)));
  assert.ok(p.key_terms.some(s => s.includes('PRUeShop') && s.includes('同時遞交兩份申請表')));
});
