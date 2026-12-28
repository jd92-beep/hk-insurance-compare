import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkProductMatch } from '../src/lib/feature-filters.ts';
import { resolveCoverage } from '../src/components/compare/canonical-benefits.ts';
const p = (category,item,limit) => ({id:'synthetic',record_status:'active',category,coverage:[{item,limit,source_url:'https://example.test/source',quote:'synthetic evidence fixture'}],key_terms:[],exclusions:[]});
const match = (tag,item,limit='HK$1,000') => checkProductMatch(p('travel',item,limit),[tag],'travel').matchedCount;
const row = (category,item,limit) => resolveCoverage([p(category,item,limit)]).matched[0];

test('canonical labels do not assert fixed rates, geographical scope or NCD protection', () => {
  for (const [cat,item,limit,expected,original] of [
    ['top-up-medical','超額醫療','合資格超額的50%','超額醫療／差額賠償','超額醫療'],
    ['high-end-medical','無索償保費折扣','續保保費折扣5%','無索償折扣相關條款','無索償保費折扣'],
    ['motor','無索償折扣','續保保費折扣20%','無索償折扣相關條款','無索償折扣'],
    ['motor','無索償折扣保護','按條款','無索償折扣保護','無索償折扣保護'],
    ['travel','本地門診','每年 HK$1,000','醫療相關摘要','本地門診'],
  ]) { const r=row(cat,item,limit); assert.equal(r.label,expected); assert.deepEqual(r.items,[[original]]); assert.equal(r.limits[0],limit); }
});

test('travel filtering distinguishes named event, object and benefit from generic neighbours', () => {
  for (const [tag,item] of [['overbooked-flight','取消旅程'],['loss-travel-docs','額外住宿費用'],['sports-equipment-extra','一桿進洞'],['rental-car','租車'],['baggage-delay','應急用品'],['pet-care-cover','寵物'],['home-burglary-while-away','香港住所'],['delay-cash-allowance','現金津貼'],['overseas-car-rental-breakdown','租車損壞']]) assert.equal(match(tag,item),0,`${tag}: ${item}`);
  for (const [tag,item] of [['overbooked-flight','機位超賣'],['loss-travel-docs','遺失護照'],['sports-equipment-extra','滑雪裝備'],['rental-car','租車自負額'],['baggage-delay','行李延誤'],['pet-care-cover','寵物寄養'],['home-burglary-while-away','家居爆竊'],['delay-cash-allowance','航班延誤現金'],['overseas-car-rental-breakdown','公路救援']]) assert.equal(match(tag,item),1,`${tag}: ${item}`);
});

test('an otherwise matching travel summary without source evidence does not qualify', () => {
  const product=p('travel','機位超賣','HK$1,000');
  assert.equal(checkProductMatch(product,['overbooked-flight'],'travel').matchedCount,1);
  delete product.coverage[0].quote;
  assert.equal(checkProductMatch(product,['overbooked-flight'],'travel').matchedCount,0);
});

test('catalogue-backed mixed headings regain matches only with specific context and documented source', async () => {
  const {readFileSync} = await import('node:fs');
  const products=JSON.parse(readFileSync('public/data/insurance-data.json','utf8')).products;
  for(const [id,tag,item,url,page] of [
    ['travel-avo','pet-care-cover','額外寵物住宿','avo-trs01-benefits-202608-en.pdf',2],
    ['travel-boc-group-insurance','pet-care-cover','寵物照顧服務','bochk-utravelins_tc-v06.pdf',82],
    ['travel-generali','overbooked-flight','超額預訂','generali-hk-bravo-travel-protector-btj-202505.pdf',22],
    ['travel-dah-sing','home-burglary-while-away','家居物品保障','dahsing-wmd_gi_journeysure.pdf',3],
    ['travel-axa','credit-card-theft','直銷｜個人金錢及旅遊證件','axa-smarttraveller-plus-direct-n-h901-stv0324d-v1.pdf',50],
  ]) {
    const product=products.find(p=>p.id===id), source=product.coverage.find(c=>c.item===item);
    assert.ok(source.source_url.includes(url),id);assert.equal(source.page,page,id);assert.ok(source.quote,id);
    assert.equal(checkProductMatch(product,[tag],'travel').matchedCount,1,`${id} ${item}`);
  }
});

test('unexplained loss does not suppress a separately cited card sublimit, but direct exclusions do', async () => {
  const {readFileSync} = await import('node:fs');
  const product = JSON.parse(readFileSync('public/data/insurance-data.json','utf8')).products.find(p=>p.id==='travel-axa');
  const check = p => checkProductMatch(p, ['credit-card-theft'], 'travel').matchedCount;
  assert.equal(check(product), 1);
  const mixed = product.coverage.find(c=>c.item==='直銷｜個人金錢及旅遊證件');
  assert.match(mixed.limit, /原因不明的損失不保/);
  const card = product.coverage.find(c=>c.item==='直銷｜信用卡盜用保障');
  const only = coverage => ({...product, coverage});
  assert.equal(check(only([mixed])), 0);
  assert.equal(check(only([mixed, {...card, source_url:'https://another.invalid/other.pdf'}])), 0);
  assert.equal(check(only([mixed, {...card, limit:'信用卡盜用不保'}])), 0);
  assert.equal(check({...product,exclusions:[...product.exclusions,'信用卡盜用不保']}), 0);
  assert.match(mixed.limit, /原因不明的損失不保/);
});

test('mixed headings need same-row context and exclusions remain blocking', () => {
  const positive=[['pet-care-cover','寵物保障','延遲回港後寵物酒店住宿'],['overbooked-flight','超額預訂','未能登上公共交通'],['home-burglary-while-away','家居物品保障','香港住所遭爆竊']];
  for(const [tag,item,limit] of positive){assert.equal(match(tag,item,limit),1,tag);const product=p('travel',item,limit); product.exclusions=[tag==='pet-care-cover'?'不保障寵物寄養':tag==='overbooked-flight'?'不保障超額預訂':'家居爆竊不受保'];assert.equal(checkProductMatch(product,[tag],'travel').matchedCount,0,tag);}
  for(const [tag,item,limit] of [['pet-care-cover','寵物保障','意外身故一次金'],['overbooked-flight','超額預訂','酒店超額預訂'],['home-burglary-while-away','家居物品保障','火災損毀']]) assert.equal(match(tag,item,limit),0,tag);
  const cross=p('travel','寵物保障','意外身故');cross.coverage.push({item:'酒店住宿',limit:'受保延誤'});assert.equal(checkProductMatch(cross,['pet-care-cover'],'travel').matchedCount,0);
});

test('a travel burglary vacancy threshold is not a blanket exclusion and does not hide one', () => {
  const limit = 'HK$5,000。旅程期間無人居住的香港主要住所遭爆竊，須報警。由出發時或之前起空置超過30日不保。';
  const check = value => match('home-burglary-while-away','家居物品保障',value);
  assert.equal(check(limit), 1);
  assert.equal(check(limit + '不保爆竊。'), 0);
  assert.equal(check(limit + '爆竊未核實。'), 0);
  assert.equal(check('家居爆竊不保。由出發時或之前起空置超過30日不保。'), 0);
  assert.equal(check(limit.replace('超過30日','')), 0);
});
