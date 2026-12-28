import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evidenceEntries, findQuoteHighlights } from '../src/lib/pdf-evidence.ts';
import { premiumSourceLinks } from '../src/lib/premium-source-links.ts';
import { comparableTiers, scopePlanText } from '../src/lib/plan-scope.ts';

const {products} = JSON.parse(readFileSync('public/data/insurance-data.json'));
const travel = products.find(p => p.id === 'travel-generali');

test('Bravo: each individual tariff selects its actual cell, not family, cruise or N/A', () => {
  const rates = travel.premium_sample;
  const link = premiumSourceLinks(travel, rates);
  const refs = evidenceEntries(travel).filter(e => e.kind === 'citation');
  assert.deepEqual(rates.rows.map(r => r.noAge), [222, 266, 405, 1680, 2580, 3780]);
  const labels = ['標準計劃','優越計劃','尊貴計劃'];
  const days = ['7','405','625','963','266','416','641','222','338','516'];
  const annual = ['3,780','N/A','8,694','2,580','N/A','5,934','1,680','N/A','3,864'];
  for (const [i, row] of rates.rows.entries()) {
    assert.equal(row.tier, labels[i%3]);
    assert.equal(link(row,'noAge').page, 1);
    const ref = refs.find(e => e.reviewKey === row.evidence.noAge);
    const cells = i < 3 ? days : annual;
    const which = [7,4,1,6,3,0][i];
    const hit = findQuoteHighlights(cells, ref.quote, ref.review.premium_cells);
    assert.equal(hit.status, 'matched');
    assert.deepEqual(hit.spans.map(s => [s.start.run, s.end.run]), [[which, which]]);
    assert.equal(link({...row, noAge: rates.rows[(i+1)%6].noAge}, 'noAge'), undefined);
  }
  for (const pos of [1,4,7]) {
    assert.equal(findQuoteHighlights(annual, annual.join(' '), {firstCell:pos, cellCount:1}).status, 'not-found');
  }
});

test('BTJ/202505: accident exception, same-cause limitation and optional cruise cover survive tier projection', () => {
  assert.ok(!travel.source_urls.some(url => /novacare/i.test(url)));
  const tiers = comparableTiers(travel);
  for (const [i, tier] of tiers.entries()) {
    const clauses = travel.exclusions.map(t => scopePlanText(t, tier, tiers, 'term')?.text).join('');
    assert.match(clauses, /懷孕[^。]+意外事故引起者例外/);
    const rows = travel.coverage.map(c => [c.item,scopePlanText(c.limit,tier,tiers,'coverage')?.text]);
    assert.equal(rows.filter(([name, t]) => name.startsWith('郵輪附加') && t).length, i === 2 ? 9 : 0);
    assert.ok(rows.some(([name,t]) => name === '行李延誤現金津貼' && t.includes('同因行李損失')));
    assert.ok(rows.some(([name,t]) => name === '取消旅程' && t.includes('90天') && t.includes('7天') && t.includes('黑色')));
  }
});

test('DHIP: no assumption that all sections end at 60 or that theft is standard', () => {
  const p = products.find(x => x.id === 'domestic-helper-generali');
  assert.equal(p.plan_tiers.length, 1);
  const renew = p.key_terms.filter(t => t.includes('60歲生日'));
  assert.deepEqual(renew.map(t => t.match(/第(\d)節/)[1]), ['2','3','4']);
  assert.ok(p.key_terms.some(t => t.includes('18至60歲') && t.includes('不適用第1節')));
  assert.equal(p.exclusions.filter(t => t.includes('第15天') && t.includes('已開始的疾病')).length, 2);
  for (const needle of ['借貸','家傭盜竊','換鎖']) {
    const c = p.coverage.find(c => c.item.startsWith(needle));
    assert.equal(c.page, 9);
    assert.match(c.limit, /自選第4節列入承保表並另付保費/);
  }
  assert.match(p.coverage.find(c => c.item === '自選門診').limit, /每保險期合計HK\$5,000/);
  assert.match(p.coverage.find(c => c.item.includes('跌打')).limit, /每保單年度最多HK\$500/);
  assert.match(p.coverage.find(c => c.item.startsWith('借貸')).limit, /意外12個月內/);
  const prices = p.premium_sample;
  const link = premiumSourceLinks(p, prices);
  assert.deepEqual(prices.rows.map(r => r.noAge), [500,100]);
  assert.ok(prices.rows[1].plan.includes('另加'));
  for (const row of prices.rows) {
    assert.equal(row.age60, undefined);
    assert.equal(link(row,'noAge').page, 1);
  }
});

test('OCT26 LionGuardian PlusOne: closed disease lists, age cutoffs, conversion and second-year rebate', () => {
  const p = products.find(x => x.id === 'critical-illness-generali');
  for (const [i,name] of ['嚴重','早期或非嚴重'].entries()) {
    const groups = p.citations.filter(x => x.claim_field === 'coverage['+i+']' && x.claim_summary.startsWith(name+'疾病 '));
    const items = groups.flatMap(x => x.claim_summary.split('：')[1].slice(0,-1).split('、'));
    assert.equal(new Set(items).size, 69);
    for (const [k,n] of Object.entries(i ? {'*':16,'~':12,'@':1,'^':1} : {'#':2,'@':2})) {
      assert.equal(items.filter(x => x.includes(k)).length,n);
    }
    for(const g of groups) assert.ok([8,9].includes(g.page));
  }
  const limit = name => p.coverage.find(c => c.item === name).limit;
  assert.match(limit('身故保障'),/100%.*20%.*債項/);
  assert.match(limit('保證轉換權益'),/未滿70歲.*已付或應付賠償.*不適用/);
  assert.match(limit('癌症再次索償'),/至少1年.*復發、擴散或持續.*3年/);
  assert.match(limit('早期疾病年齡限制（～）'), /22歲.*自閉症/);
  assert.match(limit('早期保障的總上限及終止'), /已付或應付.*100%.*首宗嚴重疾病/);
  assert.match(p.premium_notes, /0歲嬰兒.+32歲/);
  assert.equal(p.premium_available,false);
  const e = evidenceEntries(p).find(e => e.kind==='citation' && p.citations[e.index].claim_field === 'promo');
  assert.equal(e.review.source.split('#')[0],p.promo.source_url);
  assert.equal(p.citations[e.index].page,2);
  assert.match(p.promo.conditions,/第2年.*25%.*50%.*不可提取/);
});


test('OCT26 LionMaster: guaranteed rates do not end the premium term, private-font cells have individual regions', () => {
  const p = products.find(x => x.id === 'life-generali');
  const tiers = comparableTiers(p);
  const projection = i => tiers.map(t => scopePlanText(p.coverage[i].limit,t,tiers,'coverage')?.text);
  assert.deepEqual(projection(2),['18至80歲','18至70歲','18至60歲']);
  assert.ok(projection(4).every(t => t.includes('供款至100歲')));
  assert.deepEqual(projection(5),['首10年保費不變','首20年保費不變','保費保證不變至受保人90歲']);
  assert.match(p.coverage[1].limit,/US\$1,000,000/);
  assert.match(p.coverage[7].limit,/未滿80歲.*額外保費.*不適用/);
  for (const [i,n] of [[0,2],[1,2],[2,4],[4,2],[5,4]]) {
    const e = evidenceEntries(p).find(v => v.kind==='coverage' && v.index===i);
    assert.equal(e.page,4);
    assert.equal(e.review.scan_regions.length,n);
  }
  assert.ok(p.key_terms.some(t => t.includes('翌日起計21個曆日')));
  assert.equal(p.promo,undefined);
});


test('IPZ/202407: the same tariff appears twice but class 1 and child links select separate cells', () => {
  const p = products.find(x => x.id === 'accident-generali');
  const s = p.premium_sample;
  const prices = [[765,1133,1585],[1090,1605,2235],[1675,2475,3450],[765,1133,1585]];
  const labels = ['Class 1','Class 2','Class 3','Child'];
  const cells = prices.flatMap((r,i) => [labels[i],...r.map(x => x.toLocaleString('en-US'))]);
  const refs = evidenceEntries(p).filter(e => e.kind === 'citation');
  const link = premiumSourceLinks(p,s);
  assert.deepEqual(s.rows.map(r => r.noAge),prices.flat());
  for (const [i,row] of s.rows.entries()) {
    const ref = refs.find(e => e.reviewKey === row.evidence.noAge);
    assert.equal(link(row,'noAge').page,6);
    assert.equal(row.tier,p.plan_tiers[i%3]);
    const band = Math.floor(i/3);
    const pos = 4*band + 1 + (i%3);
    const hit = findQuoteHighlights(cells,ref.quote,ref.review.premium_cells);
    assert.equal(hit.status,'matched');
    assert.deepEqual(hit.spans.map(s => [s.start.run,s.end.run]),[[pos,pos]]);
    assert.equal(findQuoteHighlights(cells,ref.quote,{firstCell:0,cellCount:1}).status,'not-found');
    assert.equal(link({...row,noAge:s.rows[(i+1)%12].noAge},'noAge'),undefined);
  }
  assert.equal(findQuoteHighlights(cells,'765 1,133 1,585',{firstCell:2,cellCount:1}).status,'ambiguous');
});

test('IPZ/202407: eligibility, medical timing, table percentages, limits and termination survive comparison', () => {
  const p = products.find(x => x.id === 'accident-generali');
  const tiers = comparableTiers(p);
  for (const [i,tier] of tiers.entries()) {
    const amount = name => scopePlanText(p.coverage.find(c=>c.item === name).limit,tier,tiers,'coverage')?.text;
    assert.match(amount('意外身故及永久傷殘'),/累計已賠達100%保額後個人保障終止/);
    assert.match(amount('意外醫療費用'),/A2原文列傷後12個月.*並非直接引用A3.*90日定義是否適用.*損失證明另須於損失後90日/);
    assert.match(amount('緊急醫療運送'),/A3使用.*限傷後90日並排除緊急運送及遺體運返.*核對/);
    assert.match(amount('A1賠償表第16項'),/投保時特別申報左撇子.*對調左右/);
    assert.ok(amount('家居意外額外保障').includes(['250,000','375,000','500,000'][i]));
    assert.match(amount('二級或三級燒傷'),/4\.5%.*45%.*A1須扣除/);
    assert.match(amount('意外住院每週入息'),/最少5日.*26週.*子女不適用/);
    assert.match(amount('A1賠償表第16項'),/15%、10%、7\.5%.*10%、7\.5%、5%/);
  }
  assert.ok(p.key_terms.some(t => /較高風險.*已繳保費/.test(t)));
  assert.equal(p.exclusions.length,21);
  assert.ok(p.exclusions.some(t => /賽|競速/.test(t) && t.includes('徒步除外')));
});


test('BTJ: keep age at renewal, refund conflicts and benefit conditions with the relevant clause', () => {
  const tiers = comparableTiers(travel);
  for (const tier of tiers) {
    const terms = travel.key_terms.map(t => scopePlanText(t, tier, tiers, 'term')?.text).join(' ');
    assert.match(terms, /年滿72歲.*期滿失效/);
    assert.match(terms, /單次出單後不退費.*保障生效後即不退/);
    assert.match(terms, /60%.*25%.*6個月不退.*仲裁/);
  }
  for (const name of ['指定交通或持械搶劫意外','其他意外身故或永久傷殘']) {
    const index = travel.coverage.findIndex(c => c.item === name);
    const refs = travel.citations.filter(c => c.claim_field === 'coverage[' + index + ']');
    for (const [page, word] of [[19,'左手50%'],[20,'慣用左手'],[20,'未滿18歲'],[20,'連續十二']]) {
      assert.ok(refs.some(c => c.page === page && c.quote.includes(word)), name + ' ' + word);
    }
  }
  for (const name of ['相機及攝錄機','個人行李']) {
    const index = travel.coverage.findIndex(c => c.item === name);
    assert.ok(travel.citations.some(c => c.claim_field === 'coverage[' + index + ']' &&
      c.page === 23 && /折舊.*按比例.*減去/.test(c.quote)));
  }
});

test('DHIP: pin the hospital limit, not the second HK$25,000 for repatriation', () => {
  const p = products.find(x => x.id === 'domestic-helper-generali');
  const index = p.coverage.findIndex(c => c.item === '住院及手術');
  const e = evidenceEntries(p).find(e => e.kind === 'citation' &&
    p.citations[e.index].claim_field === 'coverage[' + index + ']' &&
    e.review?.highlight_segments?.includes('HK$25,000'));
  const cells = ['As required by the Ordinance', 'HK$100,000','HK$2,500','HK$25,000','HK$25,000','HK$5,000','HK$5,000'];
  assert.equal(e.page, 1);
  const result = findQuoteHighlights(cells, e.quote, e.review.highlight_segments);
  assert.equal(result.status, 'matched');
  assert.deepEqual(result.spans.map(s => [s.start.run, s.end.run]), [[3,3]]);
  assert.match(p.premium_range, /舊單張.*待確認/);
});

test('LionGuardian: bilingual definition of conditions and the actual symbol rows stay attached', () => {
  const p = products.find(x => x.id === 'critical-illness-generali');
  assert.ok(p.citations.some(c => c.claim_field === 'exclusions[0]' &&
    c.page === 9 && c.quote.includes('Pre-existingCondition')));
  const entries = evidenceEntries(p);
  for (const [item, mark, expected] of [['個別上限','*',16],['年齡限制','~',12],
    ['索償後終止','#',2],['70歲終止','@',3],['受保良性腫瘤','^',1]]) {
    const index = p.coverage.findIndex(c => c.item.includes(item));
    const selected = entries.filter(e => e.kind === 'citation' &&
      p.citations[e.index].claim_field === 'coverage[' + index + ']' && [8,9].includes(e.page))
      .flatMap(e => e.review?.highlight_segments ?? []);
    assert.equal(new Set(selected).size,expected,item);
    assert.ok(selected.every(text => text.includes(mark)));
  }
});

test('IPZ: official page links need an exact reviewed selection and are not original-file matches', async () => {
  const {issuerPageMatch, archiveLandingPage} = await import('../src/lib/issuer-page.ts');
  const {officialPdfSource, comparisonPdfCopy} = await import('../src/lib/pdf-sources.ts');
  const {mirroredPdfHash} = await import('../src/lib/pdf-integrity.ts');
  const {publicSourceLink} = await import('../src/lib/public-source-link.ts');
  const p = products.find(x => x.id === 'accident-generali');
  const entries = evidenceEntries(p).filter(e => e.review);
  assert.equal(entries.length, 153);
  for (const e of entries) {
    const path = e.url.split('#')[0], hash = mirroredPdfHash(path);
    const page = officialPdfSource(e.url);
    assert.deepEqual(page, { url: p.source_urls[0], sourcePageOnly: true });
    assert.equal(archiveLandingPage(e.review.source), p.source_urls[0]);
    assert.deepEqual(publicSourceLink(e.review.source, null, true), page);
    assert.equal(comparisonPdfCopy(path, e.page, hash), null);
    const match = issuerPageMatch(path, e.page, hash, e.fingerprint);
    const expected = path.endsWith('-ipa-ipz-202407.pdf') ? p.source_urls[3] : p.source_urls[2];
    assert.equal(match?.url, expected + '#page=' + e.page);
    assert.equal(issuerPageMatch(path, e.page + 1, hash, e.fingerprint), null);
    assert.equal(issuerPageMatch(path, e.page, 'a'.repeat(64), e.fingerprint), null);
    assert.equal(issuerPageMatch(path, e.page, hash, 'changed'), null);
    assert.equal(issuerPageMatch(path + '#page=' + e.page, e.page, hash, e.fingerprint), null);
  }
  assert.match(p.coverage[6].limit, /未列住所地址則不適用/);
  for (const tier of comparableTiers(p)) {
    assert.match(scopePlanText(p.premium_notes, tier, comparableTiers(p), 'premium-note').text, /職業分級表.*九折.*徵費.*即時價/);
  }
});
