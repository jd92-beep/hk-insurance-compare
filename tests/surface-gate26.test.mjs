import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseInsuranceData } from '../src/lib/data-integrity.ts';
import { eligibleForRanking } from '../src/lib/product-availability.ts';
import { productLifecycle } from '../src/lib/product-lifecycle.ts';
import { eligibleClaimIndices } from '../src/lib/claim-source-eligibility.ts';
import { checkProductMatch, getCategoryFeatureTags } from '../src/lib/feature-filters.ts';
import { limitGroups, limitRows } from '../src/lib/evidence-chart.ts';
import { rankCategoryMatches } from '../src/lib/category-ranking.ts';
import { compareBenefits } from '../src/components/compare/benefit-sources.ts';

const snapshot=JSON.parse(readFileSync('public/data/insurance-data.json','utf8'));
const byId=id=>structuredClone(snapshot.products.find(p=>p.id===id));
const tag='loss-of-independent-existence';
const check=p=>checkProductMatch(p,[tag],'critical-illness').matchedCount;
const sourced=(item,limit)=>({item,limit,source_url:'https://example.org/official',quote:'官方文件內的保障摘要'});

test('unknown lifecycle is never ranking eligible, even when schema accepts optional status',()=>{
 const p=byId('medical-aia'); delete p.record_status;
 const normalized=parseInsuranceData({...snapshot,products:[p]}).products[0];
 assert.equal(productLifecycle(normalized).status,'unverified'); assert.equal(eligibleForRanking(normalized),false);
 for(const status of ['unverified','archived','discontinued','unexpected']) assert.equal(eligibleForRanking({...p,record_status:status}),false,status);
 assert.equal(eligibleForRanking({...p,record_status:'active'}),true);
});

test('ADL mention alone does not assert a continuing income, even for actual AXA #23',()=>{
 const p=byId('critical-illness-axa');assert.ok(p.key_terms[35].includes('日常生活活動'));
 assert.equal(check(p),0);
 const [noEvidence,reference]=rankCategoryMatches([p,{...p,record_status:'archived'}],'critical-illness',[tag]);
 assert.equal(noEvidence.position,null); assert.equal(noEvidence.referenceOnly,false);
 assert.equal(reference.position,null); assert.equal(reference.referenceOnly,true);
 const template={...p,coverage:[],key_terms:[],exclusions:[]};
 for(const text of ['日常生活活動準則用於危疾評估','喪失獨立生活能力一次性賠償','日常生活活動準則；其他保障每月津貼'])
   assert.equal(check({...template,coverage:[sourced('危疾定義',text)]}),0,text);
 assert.equal(check({...template,coverage:[sourced('日常生活活動', '達指定喪失自理能力時每月生活津貼')]}),1);
 assert.equal(check({...template,coverage:[sourced('ADL', '符合條件可領取終身年金')],exclusions:['ADL不受保']}),0);
});

test('unknown or stale sources cannot establish a positive match or numeric chart',()=>{
 const a=byId('medical-aia'),b=byId('medical-axa');
 const item='人工測試保障';
 a.coverage=[{item,limit:'每保單年度 HK$999,999'}];b.coverage=[{item,limit:'每保單年度 HK$111,111'}];
 const rows=limitRows([a,b],item);assert.ok(rows.every(r=>r.status==='unsupported'&&!r.amount));assert.equal(limitGroups(rows).length,0);
 assert.match(compareBenefits([a,b])[0].limits[0],/來源待核/);
 const original=byId('medical-aia');let i=original.coverage.findIndex(c=>c.source_url?.startsWith('/docs/')&&c.quote);
 assert.ok(eligibleClaimIndices(original).coverage.has(i));
 original.coverage[i].quote+='已修改';assert.equal(eligibleClaimIndices(original).coverage.has(i),false);
});

test('external official citations with quotations remain eligible; missing quote and missing PDF page do not',()=>{
 const p=byId('medical-aia');p.coverage=[sourced('測試','每年 HK$500'),{item:'缺摘錄',limit:'每年 HK$400',source_url:'https://example.org/a'}, {item:'PDF缺頁',limit:'每年 HK$300',source_url:'https://example.org/a.pdf',quote:'公開保障摘要'}, {item:'PDF有頁',limit:'每年 HK$200',source_url:'https://example.org/a.pdf',quote:'公開保障摘要',page:2}];
 const ok=eligibleClaimIndices(p).coverage;assert.deepEqual([...ok],[0,3]);
});

test('production match gates missing evidence but retains eligible benefit matches',()=>{
 const p=byId('medical-aia');const tagInfo=getCategoryFeatureTags('medical').find(t=>t.id==='corporate-gap-deductible');
 assert.equal(checkProductMatch(p,[tagInfo.id],'medical').matchedCount,1);
 const noEvidence={...p,coverage:[{item:'20,000港元自付費',limit:'有自付費'}],key_terms:[],exclusions:[],citations:[]};
 assert.equal(checkProductMatch(noEvidence,[tagInfo.id],'medical').matchedCount,0);
 const official={...noEvidence,coverage:[sourced('20,000港元自付費','有自付費')]};
 assert.equal(checkProductMatch(official,[tagInfo.id],'medical').matchedCount,1);
 for(const status of ['unverified','archived','discontinued']) assert.equal(checkProductMatch({...official,record_status:status},[tagInfo.id],'medical').matchedCount,0);
 assert.equal(checkProductMatch({...official,service_only:true},[tagInfo.id],'medical').matchedCount,0);
});

test('positive key terms need a matching indexed citation while restrictions always apply',()=>{
 const p=byId('medical-aia'); const t=getCategoryFeatureTags('medical').find(t=>t.id==='zero-deductible-plan');
 p.coverage=[];p.key_terms=['所有計劃均適用：零自付費'];p.exclusions=[];p.citations=[];
 assert.equal(checkProductMatch(p,[t.id],'medical').matchedCount,0);
 p.citations=[{claim_field:'key_terms[0]',claim_summary:p.key_terms[0],url:'https://example.org/terms',document:'官方摘要',quote:'此計劃零自付費',page:null}];
 assert.equal(checkProductMatch(p,[t.id],'medical').matchedCount,1);
 p.citations[0].claim_summary='不同條款';assert.equal(checkProductMatch(p,[t.id],'medical').matchedCount,0);
 p.citations[0].claim_summary=p.key_terms[0];p.exclusions=['零自付費不適用'];
 assert.equal(checkProductMatch(p,[t.id],'medical').matchedCount,0);
});
