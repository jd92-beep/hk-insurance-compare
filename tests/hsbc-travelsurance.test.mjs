import { clauseSourceLinks } from '../src/components/product/citation/clause-source.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evidenceEntries, findQuoteHighlights } from '../src/lib/pdf-evidence.ts';
import { premiumSourceLinks } from '../src/lib/premium-source-links.ts';
import { comparableTiers, scopePlanText } from '../src/lib/plan-scope.ts';
import { promoDisplay } from '../src/lib/premium-display.ts';

const p = JSON.parse(readFileSync('public/data/insurance-data.json')).products.find(p => p.id === 'travel-hsbc');
const tiers = comparableTiers(p);

test('TravelSurance: annual and seven-day tariffs highlight the selected column, not a neighbour',()=>{
  const sample=p.premium_sample, link=premiumSourceLinks(p,sample);
  assert.deepEqual(sample.rows.map(r=>r.noAge),[1400,247,338,391,534,2382,3065]);
  const entries=evidenceEntries(p);
  for(const [j,row] of sample.rows.entries()) {
    assert.equal(link(row,'noAge').page,9);
    assert.equal(row.tier,tiers[j].name);
    const e=entries.find(e=>e.reviewKey===row.evidence.noAge);
    const cells=e.quote.split(' ');
    const hit=findQuoteHighlights(cells,e.quote,e.review.premium_cells);
    const k=[0,1,2,3,4,1,2][j];
    assert.deepEqual(hit.spans.map(span=>[span.start.run,span.end.run]),[[k,k]]);
    assert.equal(Number(cells[k].replaceAll(',','')),row.noAge);
    assert.equal(link({...row,noAge:sample.rows[(j+1)%7].noAge},'noAge'),undefined);
  }
});
test('TravelSurance: region, trip type and conditions match the named plan',()=>{
  assert.match(p.product_name_zh,/安盛承保/);
  assert.deepEqual(tiers.map(t=>t.name),['大灣區多程','亞洲基本單次','亞洲標準單次','環球基本單次','環球標準單次','環球基本多程','環球標準多程']);
  const byTier=name=>tiers.map(t=>scopePlanText(p.coverage.find(c=>c.item===name).limit,t,tiers,'coverage').text);
  for(const c of p.coverage) for(const t of tiers) assert.ok(scopePlanText(c.limit,t,tiers,'coverage'),c.item+' '+t.name);
  assert.deepEqual(byTier('中國醫療卡').map(x=>x.split('；')[0]),['已包括(免費)','不保','不保','不保','不保','自選每人全年表列HK$300','自選每人全年表列HK$300']);
  assert.deepEqual(byTier('行程縮短').map(x=>x.split('；')[0]),['不保','HK$25,000','HK$50,000','HK$25,000','HK$50,000','HK$25,000','HK$50,000']);
  assert.match(byTier('手提電話遺失或損毀')[0],/5B每部HK\$2,000.*20%/);
  assert.match(byTier('行李及個人財物')[0],/^HK\$1,000/);
  assert.equal(byTier('意外身故信用卡欠款')[0], '不保');
  for (const row of byTier('意外身故信用卡欠款').slice(1)) assert.match(row, /排除應計利息及財務費用.*不假定手續費受保/);
  assert.ok(p.citations.some(c => c.claim_field === 'coverage[12]' && c.page === 12 && /financial charges/i.test(c.quote)));
  for (const i of [0, 2, 4, 6]) assert.match(byTier('旅程延誤更改行程費用')[i], /9A及9B.*均不能再領9C/);
  assert.match(p.exclusions[4], /目的地.*香港政府.*第2項.*海外緊急援助.*海外住院現金/);
  assert.match(byTier('行李延誤應急開支')[2],/超過6小時.*至少6小時.*安盛/);
  const quotes=p.citations.map(c=>c.quote.replaceAll(' ','')).join('');
  assert.ok(quotes.includes('fordelayover6hours')&&quotes.includes('foratleast6hoursfromthescheduledarrivaltime'));
  assert.match(p.key_terms.join(''),/31天.*60天/);
});
test('TravelSurance: observed first-year adult pricing distinct from rate sheet and public winter code',()=>{
  const [noCode,winter]=p.premium_trials;
  assert.equal(noCode.observationOnly,true);
  assert.equal(noCode.trialOffer,undefined);
  assert.equal(winter.trialOffer.validUntil,'2027-02-15');
  assert.deepEqual(noCode.rows.map(r=>r.noAge),[980.98,210.16,287.59,332.68,454.35,1669.07,2147.65]);
  assert.deepEqual(winter.rows.map(r=>r.noAge),[951.55,168.13,230.07,266.15,363.48,1619,2083.21]);
  for(const trial of [noCode,winter]) {
    assert.equal(trial.source,'https://insurance.hsbc.com.hk/travel-pws');
    for (const [j,row] of trial.rows.entries()) {
      assert.equal(row.tier,tiers[j].name);
      assert.match(row.plan,trial===winter?/WINTER/:/無碼/);
      assert.equal(row.age30??row.age60,undefined);
    }
  }
  assert.equal(promoDisplay(p,new Date('2026-12-27T15:59Z')).present,false); // The new check wasn't available then.
  assert.equal(promoDisplay(p,new Date('2026-12-28T14:00Z')).present,true);
  assert.equal(promoDisplay(p,new Date('2027-02-15T16:00Z')).present,false);
});


test('TravelSurance: special definitions, adjacent schedule cells and notice periods stay with the correct loss',()=>{
  const links=clauseSourceLinks(p);
  const companions=match => links.key_terms[p.key_terms.findIndex(s=>s.includes(match))].related ?? [];
  assert.match(companions('行李須合理看管')[0].summary,/看管責任/);
  assert.match(companions('書面通知安盛')[0].summary,/31天.*60天/);
  assert.equal(companions('須依時辦理登機').length,0);
  for (const tier of tiers) {
    const row=p.coverage.find(c=>c.item==='個人意外身故及永久傷殘');
    assert.match(scopePlanText(row.limit,tier,tiers,'coverage').text,/第2項永久及完全殘廢.*30日內開始.*連續12個月/);
    const docs=links.supplements.get(p.coverage.indexOf(row)).filter(e=>e.page===7);
    assert.equal(new Set(docs.map(x=>x.href)).size,2);
  }
  for (const name of ['行程縮短','外遊警示取消或縮短']) {
    const e=evidenceEntries(p).find(e=>e.item===name);
    const selected=e.review.highlight_segments?.join('') ?? e.quote;
    assert.match(selected,/25,00050,000/);
    assert.doesNotMatch(selected,/10A|^5,000/);
  }
});
