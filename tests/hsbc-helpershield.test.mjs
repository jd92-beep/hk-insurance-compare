import { clauseSourceLinks } from '../src/components/product/citation/clause-source.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { comparableTiers, scopePlanText } from '../src/lib/plan-scope.ts';
import { promoDisplay } from '../src/lib/premium-display.ts';
const p = JSON.parse(readFileSync('public/data/insurance-data.json')).products.find(p => p.id === 'domestic-helper-hsbc');
const tiers = comparableTiers(p);
const byTier = name => tiers.map(t=>scopePlanText(p.coverage.find(c=>c.item===name).limit,t,tiers,'coverage').text.split('；')[0]);

test('HelperShield: AXA schedule changes by employment and level; no clinical bills on local or basic plans',()=>{
  assert.deepEqual(tiers.map(t=>t.name),['外傭基本','外傭全面','本地兼職','陪月員']);
  assert.equal(p.coverage.length,17);
  for (const tier of tiers) {
    const sub = i => scopePlanText(p.coverage[i].limit, tier, tiers, 'coverage').text;
    assert.match(sub(0), /恐怖活動.*政府批准及款項/);
    if (tier.name.startsWith('外傭')) assert.match(sub(12), /流動電話.*電腦不保/);
    if (tier.name === '外傭全面') assert.match(sub(5), /累計獲賠達最高賠償額/);
  }
  for (const c of p.coverage) for(const t of tiers) assert.ok(scopePlanText(c.limit,t,tiers,'coverage'));
  assert.deepEqual(byTier('醫院費用及手術'),['每年HK$25,000','每年HK$35,000','不保','不保']);
  assert.deepEqual(byTier('診所非手術門診').map(v=>v==='不保'),[true,false,true,true]);
  assert.deepEqual(byTier('牙科急診').map(v=>v==='不保'),[true,false,true,true]);
  assert.deepEqual(byTier('自選附加醫療（嚴重疾病）').map(v=>v.startsWith('另選')),[true,true,false,false]);
  assert.ok(p.citations.some(c=>c.page===20&&c.quote.replace(/\s/g,'').includes('35,000peryear')));
  const monthly=p.key_terms.find(s=>s.includes('HK$50,000'));
  assert.deepEqual(tiers.map(t=>Boolean(scopePlanText(monthly,t,tiers,'term'))),[false,false,false,true]);
});

test('HelperShield: levy-inclusive totals keep optional rider and wage band separate; no synthetic 60-year-old foreign helper',()=>{
  const {method,conditions,checked}=p.premium_sample;
  assert.deepEqual(p.premium_sample.rows.map(r=>r.noAge), [759,1453,1221,2341,431,887,1219,1650,2069]);
  const [short, two] = p.premium_trials;
  assert.equal(short.rows.length, 9);
  assert.equal(two.rows.length, 4);
  assert.ok(two.rows.every(r=>r.plan.includes('2年')));
  const rows = [...short.rows.slice(0,2), ...two.rows.slice(0,2), ...short.rows.slice(2,4), ...two.rows.slice(2), ...short.rows.slice(4)];
  assert.equal(method,'official-calculator');
  assert.equal(checked,'2026-12-28');
  assert.match(conditions,/60歲不適用/);
  assert.deepEqual(rows.map(row=>row.noAge),[610.60,1068.65,1099.07,1957.92,980.96,1439.02,1765.73,2624.59,350.32,720.67,990.92,1341.24,1681.56]);
  assert.ok(rows.every(r=>!r.age30&&!r.age60));
  assert.deepEqual(tiers.map(t=>rows.filter(r=>r.tier===t.name&&r.plan.includes('加選')).length),[2,2,0,0]);
  assert.match(p.promo.tag,/外傭兩年期/);
  assert.equal(promoDisplay(p,new Date('2026-12-28T15:59Z')).present,true);
  assert.equal(promoDisplay(p,new Date('2027-01-29T12:00Z')).present,false); // needs rechecking after 31 days
  const refreshed={...p,promo:{...p.promo,reviewed_at:'2027-02-01'}};
  assert.equal(promoDisplay(refreshed,new Date('2027-02-15T15:59Z')).present,true);
  assert.equal(promoDisplay(refreshed,new Date('2027-02-15T16:00Z')).present,false);
});

test('HelperShield: direct comparison includes conflict, replacement and reporting limits with the supporting language',()=>{
  const links=clauseSourceLinks(p);
  const index = item=>p.coverage.findIndex(c=>c.item===item);
  const supports=(name,page)=>assert.ok(links.supplements.get(index(name))?.some(s=>s.page===page),name);
  supports('醫院費用及手術',20);
  supports('外傭身故僱主支援',22);
  const replacement = p.coverage[index('補聘家傭費用')];
  assert.match(replacement.limit,/逾2年.*剛滿2年.*首3個月.*較長者/);
  assert.match(p.coverage[index('欺詐及不誠實保障')].limit,/30日.*較早者.*24小時/);
  const rider = p.coverage[index('自選附加醫療（嚴重疾病）')];
  assert.equal(rider.quote.match(/50,000/g)?.length,2);
  assert.match(rider.limit,/心瓣置換.*排除心臟病/);
  supports(rider.item,8);
  assert.match(p.promo.conditions,/限2026年內申請及2027年1月31日或之前簽發/);
});
