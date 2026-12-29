import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evidenceEntries, findQuoteHighlights } from '../src/lib/pdf-evidence.ts';
import { premiumSourceLinks } from '../src/lib/premium-source-links.ts';
import { comparableTiers, scopePlanText } from '../src/lib/plan-scope.ts';

const p=JSON.parse(readFileSync('public/data/insurance-data.json')).products.find(x=>x.id==='home-hsbc');
const tiers=comparableTiers(p);
const line = label => tiers.map(t=>scopePlanText(p.coverage.find(c=>c.item===label).limit,t,tiers,'coverage').text.split('；')[0]);

test('HSBC ResidenceSurance: separate tenant fixtures, temporary accommodation, landlord rent and liability excess',()=>{
  assert.deepEqual(tiers.map(t=>t.name),['住用計劃1','住用計劃2','住用計劃3','住用計劃4','出租計劃A','出租計劃B']);
  assert.equal(p.coverage.length,31);
  assert.match(p.coverage[5].limit,/額外費用不超過HK\$5,000.*不代表/);
  assert.match(p.exclusions[8],/傳染病.*均不適用於家庭傭工/);
  for (const t of tiers.slice(4)) {
    assert.match(scopePlanText(p.coverage[0].limit,t,tiers,'coverage').text,/盜竊.*勿假定整租獲保/);
    assert.match(scopePlanText(p.coverage[23].limit,t,tiers,'coverage').text,/不是每月限額/);
  }
  for(const c of p.coverage) for(const t of tiers) assert.ok(scopePlanText(c.limit,t,tiers,'coverage'));
  assert.equal(line('發展商或前業主裝置')[0],'不保');
  assert.match(line('租客須負責的現任業主裝置')[0],/^HK\$300,000.*30,000/);
  assert.equal(line('租客須負責的現任業主裝置')[4],'不保');
  assert.match(line('另覓臨時住所｜財物損毀')[3],/60,000.*2,000/);
  assert.match(line('另覓臨時住所｜停水電或不能進入')[3],/10,000.*2,000/);
  assert.deepEqual(line('出租住宅拖欠租金'),['不保','不保','不保','不保','HK$25,000','HK$25,000']);
  assert.match(p.coverage.find(c=>c.item==='出租住宅不宜居住的租金損失').limit,/首兩星期.*不足一整月/);
  assert.match(p.coverage.find(c=>c.item==='個人法律責任').limit,/超過40年.*7,500/);
  assert.match(p.coverage.find(c=>c.item==='家居財物水損與非水損自負額').limit,/41至60年.*10,000/);
  assert.deepEqual(line('自選全球全險升級｜選項3'),['不保','不保','升級至HK$520,000','升級至HK$530,000','不保','不保']);
});

test('ResidenceSurance: all 86 tariff links isolate one matching monthly or annual cell and omit plan 1 above 750 ft²',()=>{
  const s=p.premium_sample, entries=evidenceEntries(p),link=premiumSourceLinks(p,s);
  assert.equal(s.method,'published-table');
  assert.equal(s.rows.length,86);
  assert.equal(new Set(s.rows.map(r=>r.evidence.noAge)).size,86);
  for(const r of s.rows){
    assert.equal(link(r,'noAge').page,4);
    const e=entries.find(x=>x.reviewKey===r.evidence.noAge);
    const {firstCell,cellCount}=e.review.premium_cells;
    const cells=e.quote.split(' '), tier=tiers.findIndex(t=>t.name===r.tier);
    assert.equal(cellCount,1);
    assert.equal(firstCell,(tier-(cells.length===10?1:0))*2+Number(r.plan.endsWith('年繳')));
    assert.equal(Number(cells[firstCell].replaceAll(',','')),r.noAge);
    const match=findQuoteHighlights(cells,e.quote,e.review.premium_cells);
    assert.equal(match.status,'matched');
    const [hit]=match.spans;
    assert.deepEqual([hit.start.run,hit.end.run],[firstCell,firstCell]);
    assert.equal(link({...r,noAge:r.noAge+1},'noAge'),undefined);
  }
  assert.equal(s.rows.filter(r=>r.tier===tiers[0].name).length,6);
  assert.equal(s.rows.find(r=>r.plan.includes('526–750')&&r.plan.includes('年繳')&&r.tier===tiers[3].name).noAge,2780);
});
test('AXA quote UI versus old HSBC reference: actual first year and levy are not a mortgage discount or voucher',()=>{
  const [annual, monthly] = p.premium_trials;
  assert.ok([annual, monthly].every(s => s.method === 'official-calculator'));
  assert.equal(annual.rows.length, 14);
  assert.equal(monthly.rows.length, 10);
  assert.ok(monthly.rows.every(r => r.plan.includes('每月')));
  assert.ok(annual.rows.every(r => r.plan.includes('首年年繳')));
  const trial = { rows: [...annual.rows, ...monthly.rows] };
  assert.equal(trial.rows.length,24);
  const subset=(role,duration)=>trial.rows.filter(r=>r.plan.startsWith(role)&&r.plan.includes(duration)).map(r=>r.noAge);
  assert.deepEqual(subset('自住','≤375'),[504.5,665.67,1065.06,1527.53]);
  assert.deepEqual(subset('住戶','首年年繳'),[1093.09,1177.18,1695.69,1947.95]);
  assert.deepEqual(subset('住戶','每月'),[130.13,140.14,202.20,232.23]);
  assert.deepEqual(subset('自住','每月'),subset('住戶','每月'));
  assert.deepEqual(subset('出租','首年年繳'),[686.69,882.88]);
  assert.deepEqual(subset('出租','每月'),[82.08,105.11]);
  assert.match(p.promo.conditions,/住用計劃2至4.*HK\$200/);
  assert.ok(trial.rows.every(r=>!r.age30&&!r.age60));
});

test('ResidenceSurance: the medical waiting period differs; keep both issued texts and the calculator warning',()=>{
  const medical = p.coverage[28];
  assert.match(medical.limit,/14天.*4星期/);
  const refs = p.citations.filter(c=>c.claim_field==='coverage[28]');
  assert.ok(refs.some(c=>c.quote.includes('十四天') && c.page===12));
  assert.ok(refs.some(c=>c.quote.includes('within14days') && c.page===13));
  assert.ok(refs.some(c=>c.quote.includes('四星期') && c.url.startsWith('https://www.axa.com.hk/')));
  assert.match(p.coverage[21].limit,/多份.*最高一份.*相加/);
  assert.match(p.premium_notes,/中文註腳.*折後參考價有出入/);
  assert.match(p.premium_trials[0].conditions,/連徵費HK\$504\.50.*576.*540.*英文例子為HK\$504/);
  assert.doesNotMatch(p.premium_trials[1].conditions,/504\.50/);
});

test('ResidenceSurance: match each identical 5,000 cell to its own row, never the 100m employee liability or another medical row',()=>{
  const entries = evidenceEntries(p);
  for (const [index, ordinals] of [[41,[1]],[43,[2,3]]]) {
    const e=entries.find(x=>x.kind==='citation' && x.index===index);
    const parts=e.review.highlight_segments;
    const split=e.quote.split(/(5,000)/u);
    const hits=findQuoteHighlights(split,e.quote,parts);
    assert.equal(hits.status,'matched');
    assert.deepEqual(hits.spans.filter((_,i)=>i%2).map(x=>x.start.run),ordinals.map(n=>2*n-1));
    assert.equal(findQuoteHighlights(split,e.quote,[parts[1]]).status,'no-quote');
    assert.equal(findQuoteHighlights(split,e.quote,[parts[0],{...parts[1],total:2}]).status,'ambiguous');
    assert.notEqual(findQuoteHighlights(split,e.quote,parts,split.map(str=>({str,transform:[1,0,0,1,1,1],width:10,height:10}))).status,'matched');
    assert.notEqual(findQuoteHighlights([...split,...split],e.quote,parts).status,'matched');
  }
  const primary=entries.find(x=>x.kind==='coverage' && x.index===27).review.highlight_segments.join('');
  assert.match(primary,/法例規定下的責任.*100,000,000/);
  assert.doesNotMatch(primary,/醫療費用|送返原居地/);
});
