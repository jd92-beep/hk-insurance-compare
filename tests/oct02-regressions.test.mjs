import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { deriveCardSellingPoints, deriveCompactPremium } from '../src/lib/product-card-data.ts';
import { getInsurerColor } from '../src/lib/insurer-colors.ts';
import { purchaseUrl } from '../src/lib/product-availability.ts';
import { ACTIVITIES, HERO_SLIDES } from '../src/lib/landing-photos.ts';
const data=JSON.parse(readFileSync('public/data/insurance-data.json','utf8'));
const get=id=>data.products.find(p=>p.id===id);
test('unknown and excluded claims never become positive card selling points',()=>{
 const p={...get('pet-msig'),coverage:[{item:'第三者責任',limit:'不涵蓋'},{item:'醫療費用',limit:'未核實：不能當作保障'}],key_terms:['不保先天病，即使其他疾病全數賠償']};
 assert.deepEqual(deriveCardSellingPoints(p),[]);
});
test('compact premium never invents an annual unit for a trip or a bare amount',()=>{
 for(const [category,premium_range] of [['travel','單次旅程HK$95起'],['pet','HK$500']]){
  const result=deriveCompactPremium({...get('pet-msig'),category,premium_range,premium_available:true});
  assert.doesNotMatch(result.text,/每年/);
 }
 assert.match(deriveCompactPremium({...get('pet-msig'),premium_range:'年費HK$500起',premium_available:true}).text,/每年.*500/);
});
test('insurer colors are stable and distinct identities do not substring-match',()=>{
 assert.equal(getInsurerColor('AXA'),getInsurerColor('安盛'));
 assert.equal(getInsurerColor('BOC Life'),getInsurerColor('中銀人壽'));
 assert.notEqual(getInsurerColor('BOC Life'),getInsurerColor('BOC Group Insurance'));
 assert.notEqual(getInsurerColor('Blue'),getInsurerColor('Blue Cross'));
 assert.equal(getInsurerColor('New Insurer'),getInsurerColor(' New Insurer '));
});
test('all category carousel scenes and hero links use their matching local artwork',()=>{
 assert.deepEqual(new Set(ACTIVITIES.map(a=>a.category)),new Set(data.categories.map(c=>c.id)));
 for(const a of [...ACTIVITIES,...HERO_SLIDES]){
  assert.equal(a.photo,`/illustrations/${a.category}.webp`);
  assert.ok(readFileSync(`public${a.photo}`).byteLength>10000);
 }
});
import {isUnidentifiedArchive} from '../scripts/product_identity.mjs';
test('wrong-identity records retain IDs but cannot be purchased or priced',()=>{
 for(const id of ['pet-bowtie','motor-bowtie']){
  const p=get(id);assert.equal(p.record_status,'archived');assert.equal(purchaseUrl(p),undefined);assert.equal(p.premium_available,false);
  assert.equal(p.identity_unconfirmed,true);
  assert.equal(isUnidentifiedArchive(p),true);
  for(const edit of [{record_status:'active'},{identity_unconfirmed:false},{official_buy_url:'https://example.org'},
   {premium_sample:{}},{premium_trials:[{}]},{plan_tiers:['A']},{coverage:[{}]},{citations:[]},{note:''}]){
   assert.equal(isUnidentifiedArchive({...p,...edit}),false);
  }
  assert.equal(p.coverage.length,0);
  assert.equal(p.exclusions.length,0);
  assert.equal(p.premium_sample,undefined);
  assert.equal(p.citations.length,1);
  assert.equal(p.citations[0].claim_field,'key_terms[0]');
  assert.match(p.citations[0].url,/ia-register-bowtie-2613802\.pdf#page=1$/);
  assert.match(p.citations[0].claim_summary,/不能確認本產品/);
 }
});
test('former Bowtie top-up classification cannot restart sales or invent a second policy',()=>{
 const p=get('topup-bowtie-combat');
 assert.equal(p.record_status,'archived');assert.equal(purchaseUrl(p),undefined);
 assert.equal(p.premium_available,false);
 assert.equal(p.canonical_product_id,'accident-bowtie');
 assert.equal(get(p.canonical_product_id).category,'accident');
 assert.equal(p.coverage.length,1);
 assert.match(p.coverage[0].limit,/並非一般住院醫療差額保險/);
 assert.match(p.coverage[0].source_url,/bowtie-touchwood-03-zh.pdf#page=1$/);
 assert.doesNotMatch(JSON.stringify(p),/保證續保至 80|最喜愛|Combat Touchwood|HK\$/);
});
test('reviewed changes retain age/tier qualifications and source versions',()=>{
 for(const id of ['travel-fwd','travel-bolttech']){
  const p=get(id);assert.equal(p.source_document_version,'TMT.B.2026.003');assert.match(p.coverage[0].limit,/71至80歲.*750,000/);
  const cancel=p.coverage.find(c=>/任何原因/.test(c.item))??p.coverage[10];
  assert.match(cancel.limit,/頭等.*25,000.*50%自負額/);
  assert.ok(p.key_terms.some(term=>/任何原因取消／更改.*30天/.test(term)));
  assert.ok(p.coverage.every(r=>/fwd-mytravel-tmt-b-2026-003-(?:current-brochure|single)\.pdf#page=\d+$/.test(r.source_url)));
  {
   assert.ok(p.coverage.some(r=>r.limit.includes('最少6小時') && r.limit.includes('超過6小時')));
   assert.ok(p.coverage.some(r=>r.limit.includes('3個月') && r.limit.includes('90天')));
   assert.ok(p.exclusions.some(e=>e.includes('1.27') && e.includes('遺體運返')));
   assert.ok(p.citations.some(c=>c.page===18 && c.quote.includes('12.4Exclusions')));
  }
 }
 const p=get('pet-dah-sing');assert.equal(p.source_document_version,'PET042026');assert.match(p.coverage[0].limit,/40,000.*90,000/);assert.match(p.coverage[8].limit,/3,000,000.*自負額/);
});
test('selling-point summaries retain all tier and age qualifications',()=>{
 const p=get('travel-fwd');const points=deriveCardSellingPoints(p);
 const medical=points.find(p=>p.label==='醫療保障');assert.ok(medical);
 assert.equal(medical.text,p.coverage[0].limit);
});
test('confirmed dead purchase links remain disabled unless a reviewed replacement exists',()=>{
 const changes=JSON.parse(readFileSync('docs/review/2026-10-02-purchase-links.json','utf8'));
 const reviewedReplacements={
  'domestic-helper-zurich':['https://www.zurich.com.hk/zh-hk/products/home/helpersafe-insurance-plan','2026-12-26'],
  'medical-zurich':['https://www.zurich.com.hk/zh-hk/products/accident-and-health/zurich-vhis-series','2026-12-26'],
  'pet-prudential':['https://www.prudential.com.hk/tc/products/home-and-pet/pruchoice-furkid-care-insurance/','2026-12-26'],
  'home-prudential':['https://www.prudential.com.hk/tc/products/home-and-pet/pruchoice-home-series/','2026-12-26'],
  'domestic-helper-msig':['https://insure.msig.hk/Direct/zh/domestichelper-insurance','2026-12-25'],
  'accident-msig':['https://insure.msig.hk/Direct/zh/accident','2026-12-25'],
  'home-msig':['https://insure.msig.hk/Direct/zh/home-insurance','2026-12-25'],
  'medical-msig':['https://www.msig.com.hk/zh-hant/personal-insurance/voluntary-health-insurance-scheme-vhis-standard-care','2026-12-25'],
  'home-liberty':['https://www.libertyinternational.com/hk-zh/home-protector-plus','2026-12-24'],
  'medical-liberty-international':['https://www.libertyinternational.com/hk-zh/vhis-standard','2026-12-24'],
  'critical-illness-hsbc-life':['https://www.hsbc.com.hk/zh-hk/insurance/products/medical-and-critical-illness/swift-guard/','2026-12-24'],
  'life-hsbc-life':['https://www.hsbc.com.hk/zh-hk/insurance/products/life/','2026-12-24'],
  'medical-hsbc-life':['https://insurance.hsbc.com.hk/evhis/flexi','2026-12-24'],
  'home-hsbc':['https://www.axa.com.hk/zh/residencesurance','2026-12-24'],
  'travel-hsbc':['https://insurance.hsbc.com.hk/travel-pws','2026-12-24'],
  'home-fwd':['https://www.fwd.com.hk/online-insurance/easy-home-insurance/','2026-12-24'],
  'life-fwd':['https://www.fwd.com.hk/online-insurance/term-life/','2026-12-24'],
  'home-dah-sing':['https://www.dahsinginsurance.com/product/3/household','2026-12-24'],
  'medical-chubb-life':['https://www.chubb.com/hk-zh/personal/vhis-series.html','2026-12-24'],
  'accident-chubb':['https://www.chubb.com/hk-zh/personal/personal-accident-benefit.html','2026-12-24'],
  'medical-china-life-overseas':['https://www.chinalife.com.hk/zh-hk/products/insurance/voluntary-health-insurance-scheme-flexi-plan-healthy-life-medical-insurance-plan','2026-12-24'],
  'medical-chow-tai-fook-life':['https://www.ctflife.com.hk/tc/product/health/vhis','2026-12-24'],
  'critical-illness-boc-life':['https://www.bochk.com/tc/insurance/life/illness/CI188.html','2026-12-20'],
  'domestic-helper-axa':['https://www.axa.com.hk/zh/domestic-helper','2026-12-20'],
  'medical-asia-insurance':['https://www.asiainsurance.hk/vhis-cn','2026-12-20'],
  'travel-hang-seng':['https://www.hangseng.com/zh-hk/personal/insurance-mpf/travel-ins/travelsure/','2026-12-24'],
  'travel-prudential':['https://www.prudential.com.hk/tc/products/travel-and-leisure/pruchoice-travel-insurance-series/','2026-12-25'],
  'motor-fwd':['https://www.fwd.com.hk/online-insurance/motor-smart-plus/','2026-12-24'],
  'motor-blue-cross':['https://www.bluecross.com.hk/ch/SmartProDrive-Insurance/Application','2026-12-20'],
  'domestic-helper-fwd':['https://www.fwd.com.hk/online-insurance/helper-care-insurance/','2026-12-24'],
  'domestic-helper-hsbc':['https://www.axa.com.hk/zh/helpershield','2026-12-24'],
  'life-chubb-life':['https://apac.studio.chubb.com/v2-life/hk/aeon/wise-choice/pweb-wc/zh-Hant-HK?localeId=zh-Hant-HK?utm_source=referral&utm_medium=chubb_website','2026-12-24'],
  'critical-illness-chubb-life':['https://www.chubb.com/hk-zh/personal/cie.html','2026-12-24'],
  'accident-sun-life':['https://www.sunlife.com.hk/zh-hant/insurance/health/accident-and-disability/stand-by-you/','2026-12-26'],
  'high-end-aia-ceo':['https://www.aia.com.hk/zh-hk/products/health/ceo-medical-plan-5-series','2026-12-19'],
  'topup-aia-extra-medic':['https://www.aia.com.hk/zh-hk/products/group-insurance/stepup-2-medical-protection-plan','2026-12-19'],
  'life-generali':['https://www.generali.com.hk/ZH_HK/life-protection/lion-master-term-life-plan','2026-12-24'],
 };
 for(const row of changes){
  const product=get(row.id);const [replacement, reviewedOn]=reviewedReplacements[row.id] ?? [];
  assert.equal(purchaseUrl(product),replacement || row.new || undefined);
  if(replacement){
   assert.notEqual(replacement,row.old);
   assert.ok(product.source_urls.includes(replacement));
   assert.ok(product.review_notes.some(note=>note.includes(reviewedOn)));
  }
 }
});
