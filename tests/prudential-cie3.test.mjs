import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { comparableTiers, scopePlanText } from '../src/lib/plan-scope.ts';

const p = JSON.parse(readFileSync('public/data/insurance-data.json')).products.find(p => p.id === 'critical-illness-prudential');
const terms = comparableTiers(p);
const row = item => p.coverage.find(c => c.item === item).limit;

test('CIE3 HK: four payment terms, not unrelated products or an add-on', () => {
  assert.equal(p.product_name_zh, '危疾加護保險計劃 III');
  assert.deepEqual(terms.map(t => t.name), ['供款10年','供款15年','供款20年','供款25年']);
  assert.deepEqual(terms.map(t => scopePlanText(row('投保年齡'), t, terms).text.split('；')[0]), ['1至65歲','1至60歲','1至55歲','1至50歲']);
  assert.match(row('保障年期'), /可獨立投保的基本計劃/);
  assert.equal(p.quote_method, 'adviser');
  assert.equal(p.premium_available, false);
  for (const t of terms) {
    const note = scopePlanText(p.premium_notes, t, terms, 'premium-note').text;
    assert.equal(note.includes('3,540'), t.name === '供款20年');
    assert.equal(note.includes('3,867'), t.name === '供款20年');
  }
  const offer = p.key_terms.find(s => s.includes('指定危疾推廣選項一'));
  assert.deepEqual(terms.map(t => scopePlanText(offer,t,terms,'term').text.split('；')[0]), ['10%','20%','20%','20%']);
  assert.ok(!p.promo);
});

test('CIE3 claims: net, not cumulative; limits and survival apply separately', () => {
  assert.match(row('早期嚴重疾病保障'), /合共最多3次.*25%.*57種.*20%.*扣減/);
  assert.match(row('深切治療保障'), /連續入住至少3日.*20%.*三級護理醫院.*10%.*400,000/);
  assert.match(row('嚴重疾病保障'), /扣已賠早期及深切治療/);
  assert.match(row('癌症治療額外保障'), /60%.*2次.*6次/);
  assert.match(row('延伸保障等候及生存期'), /1年.*3年.*14日/);
  assert.match(row('多次索償合計示例'), /660%.*合計最高860%.*不是一次/);
  assert.ok(p.key_terms.some(s => s.includes('同一事件') && s.includes('只賠較高者')));
  assert.ok(p.key_terms.some(s => s.includes('親子豁免') && s.includes('至少2年後') && s.includes('意外身故')));
  assert.ok(p.key_terms.some(s => s.includes('兩份保單') && s.includes('不超過90日')));
});

test('CIE3: ICU necessity, loan repayment and extended claims are distinct conditions', () => {
  assert.match(row('深切治療保障'), /醫療需要.*港澳以外限三級護理醫院.*退保價值扣減/);
  assert.ok(p.citations.some(c => c.claim_field === 'coverage[3]' && c.page === 20 && c.quote.includes('醫療需要')));
  assert.match(row('嚴重疾病延伸保障'), /新發、復發、轉移或持續/);
  assert.ok(p.citations.some(c => c.claim_field === 'coverage[4]' && c.claim_summary.startsWith('條款對照：') && c.quote.includes('持續癌症')));
  assert.ok(p.key_terms.some(s => /寬限期.*保費貸款.*徵費.*貸款連息.*90%減/.test(s)));
  assert.ok(p.key_terms.some(s => /HK\$1,000，非自願醫保的10%/.test(s)));
});

test('CIE3: all three employee schedules link the separate VHIS column for comparison only', () => {
  const nonCi = p.citations.filter(c => c.claim_field === 'key_terms[23]' && c.quote.includes('指定自願醫保計劃') && c.quote.includes('10%'));
  assert.deepEqual(nonCi.map(c => c.page), [1, 4, 7]);
  assert.ok(nonCi.every(c => c.claim_summary.includes('並非本危疾計劃')));
});
