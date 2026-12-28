import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { comparableTiers, scopePlanText } from '../src/lib/plan-scope.ts';
import { premiumExamples } from '../src/lib/premium-sample.ts';
import { evidenceEntries } from '../src/lib/pdf-evidence.ts';

const p = JSON.parse(readFileSync('public/data/insurance-data.json')).products.find(x => x.id === 'pet-msig');
const tiers = comparableTiers(p);
const scope = (row) => tiers.map(t => scopePlanText(row.limit,t,tiers,'coverage')?.text);

test('Happy Tails: the section I cap is not the I–III aggregate or the liability limit', () => {
  assert.deepEqual(tiers.map(t => t.name), ['基本計劃（狗）','優越計劃（狗）','超卓計劃（狗）','貓計劃']);
  const table = [
    [19250,41250,68750,27500],
    [13750,33000,55000,20900],
    [1375,3300,5500,2090],
    [825,1650,2750,1100],
    [5500,8250,13750,6600],
    [null,1375,1375,1375],
    [550000,1375000,2750000,1375000],
  ];
  for (const [i, expected] of table.entries()) {
    const row=p.coverage[i];
    assert.equal(row.page,12);
    assert.match(row.source_url,/petbr0a.pdf#page=12$/);
    assert.deepEqual(scope(row).map(s=>s==='不適用'?null:Number(s.split('；')[0].replace(/[^\d]/g,''))),expected);
    assert.ok(row.quote.endsWith(expected.map(v=>v?.toLocaleString('en-US')??'不適用').join('')));
  }
  assert.ok(scope(p.coverage[0]).every(x=>x.includes('第4節第三者責任另計')));
  assert.ok(scope(p.coverage[2]).every(x=>x.includes('連續留院至少12小時')));
  assert.equal(scope(p.coverage[8])[3],'不適用');
});

test('Happy Tails: retain both public PETBR0A variants and quote-specific L132', () => {
  const entries = evidenceEntries(p);
  const extra = entries.filter(e => e.url.includes('aon-l132-20201230'));
  assert.ok(extra.some(e=>e.page===17 && e.quote.includes('CommunicableDiseaseExclusion')));
  assert.ok(extra.some(e=>e.page===4 && e.quote.includes('Cap.341')));
  assert.ok(entries.some(e=>e.page===4 && e.quote?.includes('Cap.609')));
  assert.ok(!JSON.stringify(p).includes('/getmedia/'));
  assert.equal(p.promo,undefined);
});

test('Happy Tails: 63 anonymous quotes, age means pet not owner; hip option is dog only', () => {
  const [base,hip,lab,labHip,poodle,poodleHip] = premiumExamples(p);
  assert.deepEqual([base,hip,lab,labHip,poodle,poodleHip].map(s=>s.rows.length),[27,12,3,3,9,9]);
  for (const s of [base,hip,lab,labHip,poodle,poodleHip]) {
    assert.equal(s.method,'official-calculator');
    assert.equal(s.source,'https://insure.msig.hk/AON/zh/pet-insurance');
    assert.ok(s.rows.every(r=>!!r.noAge&&!r.age30&&!r.age60));
  }
  assert.deepEqual(base.rows.map(r=>r.noAge),[1786.94,2169.86,2552.77,1886.21,2290.4,2694.59,2496.81,3031.84,3566.87,2826.76,3432.49,4038.22,3223.09,3913.75,4604.42,3662.39,4447.18,5231.99,4170.05,5063.63,5957.21,1212.61,1279.98,1694.33,2187.19,2485.29,2829.79]);
  assert.deepEqual(hip.rows.map(r=>r.noAge),[2054.98,2495.33,2935.68,2169.15,2633.96,3098.78,2871.33,3486.61,4101.9,3250.78,3947.36,4643.96]);
  assert.deepEqual(lab.rows.map(r=>r.noAge),[2229.16,2706.84,3184.52]);
  assert.deepEqual(labHip.rows.map(r=>r.noAge),[2897.92,3518.9,4139.88]);
  assert.deepEqual(poodle.rows.map(r=>r.noAge),[1687.67,2049.31,2410.95,1534.24,1863.01,2191.77,1534.24,1863.01,2191.77]);
  assert.deepEqual(poodleHip.rows.map(r=>r.noAge),[1940.82,2356.7,2772.59,1610.95,1956.15,2301.36,1610.95,1956.15,2301.36]);
  assert.ok([hip,labHip,poodleHip].every(s=>s.rows.every(r=>/[1245]歲|6個月/.test(r.plan)&&r.tier.includes('狗'))));
  assert.equal(premiumExamples(p,'貓計劃').length,1);
});

test('Happy Tails: separate the veterinary bill calculation and the two limits, with both languages', () => {
  const refs = i => p.citations.filter(c => c.claim_field === 'key_terms[' + i + ']');
  assert.match(p.key_terms[12], /先按計劃限額.*再扣.*1,200.*20%.*240.*960.*第3節.*不扣/);
  assert.ok(refs(12).some(c => c.quote.includes('Co-insurance rate will be applied on this amount')));
  assert.ok(refs(12).some(c => c.quote.includes('所符合項目合計按照計劃限額確定')));
  assert.ok(refs(13).some(c => c.page === 2 && c.quote.includes('OVERALL COMPENSATION LIMIT')));
  assert.match(p.key_terms[13], /第1至3節另有合計上限.*公司網頁/);
  const dogOnly = p.citations.find(c => c.claim_field === 'coverage[8]' && c.page === 1);
  assert.ok(dogOnly.quote.includes('狗計劃之自選保障'));
  assert.ok([p.premium_sample,...p.premium_trials].every(s => s.checked === '2026-12-28'
    && s.conditions.includes('2026-12-29 生效') && s.conditions.includes('非飼主年齡')));
});
