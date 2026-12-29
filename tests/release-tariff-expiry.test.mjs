import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { historicalTrials, premiumExamples, premiumSample, validPremiumSample, sampleTimeContext } from '../src/lib/premium-sample.ts';
import { bankTravelRates, travelPreview } from '../src/lib/travel-plan-rows.ts';
import { comparableTiers } from '../src/lib/plan-scope.ts';
import { extractItemPrice, extractTravelAnnualPrice, extractTravelSinglePrice } from '../src/lib/price-sorting.ts';
import { trialOfferReferences } from '../src/lib/premium-source-links.ts';
import { comparisonBrief } from '../src/lib/comparison-export.ts';

const products = JSON.parse(readFileSync('public/data/insurance-data.json')).products;
const get = id => products.find(p => p.id === id);
const before = day => new Date(day + 'T15:59:59.999Z');
const after = day => new Date(day + 'T16:00:00.000Z');
const rows = (p, now) => premiumExamples(p, undefined, now).map(s => s.rows.length);
const brief = (p, now) => comparisonBrief([p, get('travel-blue-cross')], {
  exportedAt: now.toISOString(), origin: 'https://insurance.tommychu2025.dpdns.org',
  snapshotDate: '2026-12-29', version: '1.9.0',
}).content;

test('HK cutoff: all TravelWell channels age out, not just the first single trip', () => {
  const p = get('travel-chubb'), a = before('2026-12-29'), b = after('2026-12-29');
  assert.deepEqual(rows(p, a), [18, 3, 10, 3]);
  assert.ok(travelPreview(p, a));
  assert.match(brief(p, a), /HK\$211\.20/);
  assert.deepEqual(rows(p, b), []);
  assert.equal(travelPreview(p, b), null);
  assert.doesNotMatch(brief(p, b), /HK\$(211\.20|275\.20|4,540\.50)/);
  for (const t of comparableTiers(p)) {
    assert.equal(extractTravelSinglePrice(p, t).numericPrice, null);
    assert.equal(extractTravelAnnualPrice(p, t).numericPrice, null);
  }
});

test('HSBC: no-code observations stay separate from WINTER and from the printed rates', t => {
  const p = get('travel-hsbc'), a = before('2027-02-15'), b = after('2027-02-15');
  const past = before('2026-12-27');
  assert.deepEqual(rows(p, past), []);
  assert.deepEqual(historicalTrials(p, undefined, past), []);
  assert.deepEqual(rows(p, a), [7, 7]);
  assert.deepEqual(rows(p, b), [7]);
  const [history] = historicalTrials(p, undefined, b);
  assert.equal(history.rows.length, 7);
  assert.equal(history.rows[0].noAge, 980.98);
  assert.match(sampleTimeContext(history), /唔計入比較或排序/);
  assert.match(brief(p, a), /WINTERG：HK\$951\.55/);
  assert.doesNotMatch(brief(p, a), /980\.98/);
  assert.doesNotMatch(brief(p, b), /980\.98|951\.55|168\.13/);
  t.mock.timers.enable({ apis: ['Date'], now: b.getTime() });
  assert.deepEqual(comparableTiers(p).map(tier => [
    extractTravelSinglePrice(p, tier).numericPrice, extractTravelAnnualPrice(p, tier).numericPrice,
  ]), [[null,1400], [247,null], [338,null], [391,null], [534,null], [null,2382], [null,3065]]);
  assert.match(extractTravelSinglePrice(p, comparableTiers(p)[1]).priceDisplay, /7日.*另計徵費/);
});

test('Hang Seng: remove only the five conditional rows and six trials at midnight; order by 3-day original', t => {
  const p = get('travel-hang-seng'), a = before('2026-12-31'), b = after('2026-12-31');
  const saved = JSON.stringify(p);
  assert.deepEqual(rows(p, a), [10,6]);
  assert.deepEqual(rows(p, b), [5]);
  assert.match(brief(p, a), /75折表列：HK\$54.*優惠至 2026-12-31/);
  assert.doesNotMatch(brief(p, b), /75折表列|190\.50/);
  assert.match(brief(p, b), /亞洲7日 · 原價：HK\$254/);
  for (const time of [a,b]) {
    assert.deepEqual([...bankTravelRates(p,time).values()].map(x=>x.amount), [72,154]);
    assert.deepEqual(travelPreview(p,time), premiumSample(p,undefined,time));
  }
  t.mock.timers.enable({ apis: ['Date'], now: a.getTime() });
  for (const d of [a,b]) {
    t.mock.timers.setTime(d.getTime());
    assert.deepEqual(comparableTiers(p).map(tier=>extractTravelSinglePrice(p,tier).numericPrice), [72,154]);
    assert.match(extractTravelSinglePrice(p,comparableTiers(p)[0]).priceDisplay, /3日.*已含徵費/);
    assert.equal(extractTravelSinglePrice(p).numericPrice, null);
  }
  assert.equal(JSON.stringify(p),saved);
});

test('No substitute bank rate if a row, tariff condition, expiry or citation no longer matches', t => {
  const now = before('2026-12-29');
  t.mock.timers.enable({ apis: ['Date'], now: now.getTime() });
  for (const id of ['travel-hang-seng', 'travel-hsbc']) {
    for (const change of [
      p => p.premium_sample.rows.splice(id === 'travel-hang-seng' ? 4 : 0, 1),
      p => {p.premium_range = p.premium_range.replace('徵費', '其他費用');},
      p => {p.premium_sample.rows[0].noAge++;},
      p => {p.premium_sample.rows[0].evidence.noAge = 'bad';},
    ]) {
      const p = structuredClone(get(id));
      change(p);
      assert.equal(bankTravelRates(p,now), null);
      assert.equal(travelPreview(p,now), null);
      for (const tier of comparableTiers(p)) {
        assert.equal(extractTravelSinglePrice(p,tier).numericPrice, null);
        assert.equal(extractTravelAnnualPrice(p,tier).numericPrice, null);
      }
    }
  }
  const p = get('travel-hang-seng');
  for (const values of [{validUntil:'2026-12-27'},{validUntil:'2026-02-30'},{source:'https://example.invalid/disc'}]) {
    const sample = structuredClone(p.premium_sample);
    Object.assign(sample.rows[1].tableOffer, values);
    assert.equal(validPremiumSample(sample,p.source_urls),false);
  }
});

test('Every expiring sample uses its stated HK deadline, not a default issue condition', () => {
  let reviewed = 0;
  for (const p of products) {
    for (const example of [p.premium_sample, ...p.premium_trials ?? []]) {
      const until = example?.trialOffer?.validUntil ?? example?.groupOfferUntil;
      if (!until) continue;
      const visible = now => premiumExamples(p, undefined, now).some(s =>
        s.source === example.source && s.scenario === example.scenario && s.conditions === example.conditions);
      assert.ok(visible(before(until)), p.id);
      assert.ok(!visible(after(until)), p.id);
      if (example.trialOffer?.deadlineType === 'promotion') {
        assert.doesNotMatch(sampleTimeContext(example), /或之前成功投保及生效/);
      }
      reviewed++;
    }
  }
  assert.ok(reviewed >= 20);
  for (const id of ['pet-fwd','pet-bolttech']) {
    assert.deepEqual(rows(get(id),before('2026-12-31')), [24,9,3]);
    assert.deepEqual(rows(get(id),after('2026-12-31')), [24,3]);
  }
  assert.deepEqual(rows(get('pet-onedegree'),after('2026-12-31')), [8,88,72]);
});

test('building-only example does not occupy the contents insurance price band', () => {
  const p = get('home-boc-group-insurance');
  const tier = comparableTiers(p).find(t=>t.name==='獨立樓宇');
  const price = extractItemPrice(p,tier);
  assert.equal(price.numericPrice,342);
  assert.match(price.priceBasis,/^獨立樓宇/);
  assert.match(price.priceSortNote,/唔係家居財物/);
});

test('HSBC: the application date belongs to the actual cover term, not the last date in the PDF', () => {
  const helper = get('domestic-helper-hsbc'), home = get('home-hsbc');
  const a = before('2026-12-31'), b = after('2026-12-31'), c = before('2027-02-15'), d = after('2027-02-15');
  assert.deepEqual(rows(helper, a), [9,9,4]);
  assert.deepEqual(rows(helper, b), [9,4]);
  assert.deepEqual(rows(helper, c), [9,4]);
  assert.deepEqual(rows(helper, d), [9]);
  assert.match(brief(helper, a), /610\.60/);
  assert.doesNotMatch(brief(helper, b), /610\.60|980\.96|1,439\.02|350\.32|1,681\.56/);
  assert.match(brief(helper, b), /1,765\.73/);
  assert.doesNotMatch(brief(helper, d), /1,765\.73|2,624\.59/);
  assert.deepEqual(premiumExamples(helper,'本地兼職',b).map(s=>s.rows[0].noAge), [431]);
  assert.deepEqual(premiumExamples(helper,'外傭基本',b)[1].rows.map(r=>r.noAge), [1099.07,1957.92]);
  assert.deepEqual(rows(home, c), [86,14,10]);
  assert.deepEqual(rows(home, d), [86,10]);
  assert.match(brief(home, c), /504\.50/);
  assert.doesNotMatch(brief(home, d), /504\.50|1,947\.95|882\.88/);
  assert.match(brief(home, d), /232\.23/);
});

test('The exact trial promotion, not an unrelated offer in the same document, is linked in print and on screen', () => {
  const time = before('2026-12-29');
  const records = [
    ['domestic-helper-hsbc', 3, 'db7412b48a6bbafe'],
    ['domestic-helper-hsbc', 1, '81d492086eb63d9d'],
    ['home-hsbc', 3, '724821d0b9061b18'],
    ['travel-hsbc', 3, '5a8b78a412e45342'],
  ];
  for (const [id,page,key] of records) {
    const p = get(id);
    const s = premiumExamples(p, undefined, time).find(s=>s.trialOffer?.evidence === key);
    assert.ok(s);
    const refs = trialOfferReferences(p,s);
    assert.deepEqual(refs.map(r=>[r.reviewKey,r.page,r.review.source]), [[key,page,s.trialOffer.source]]);
    assert.ok(brief(p,time).includes('ref='+refs[0].fingerprint));
    for (const update of [{ evidence:'0000000000000000' }, {source:s.source}]) {
      assert.deepEqual(trialOfferReferences(p,{...s,trialOffer:{...s.trialOffer,...update}}), []);
    }
    assert.equal(validPremiumSample({...s,trialOffer:{...s.trialOffer,evidence:123}}, p.source_urls), false);
  }
});

test('AXA: keep the non-discounted totals, not the promotional ones after the actual online cutoff', () => {
  const home = get('home-axa'), accident = get('accident-axa');
  const a = before('2027-02-09'), b = after('2027-02-09');
  assert.deepEqual(rows(home,a),[4,4]);
  assert.deepEqual(rows(home,b),[4]);
  assert.deepEqual(premiumExamples(home,undefined,b)[0].rows.map(r=>r.noAge),[941,1827,941,1633]);
  assert.match(brief(home,a), /659\.36/);
  assert.doesNotMatch(brief(home,b), /659\.36|1,280\.18|1,144\.24/);
  assert.deepEqual(rows(accident,a), [1,2,1]);
  assert.deepEqual(rows(accident,b), [1]);
  assert.match(brief(accident,b), /365\.37/);
  assert.doesNotMatch(brief(accident,b), /1,097\.30|1,740\.54|91\.44/);
});

test('Undated direct discounts never inherit a bank, partner or member expiry', () => {
  const day = before('2026-12-29');
  for (const [id, count, active] of [
    ['home-dah-sing',3,[3]],['travel-dah-sing',8,[2,2,2,2]],
    ['home-boc-group-insurance',3,[30]],['domestic-helper-boc-group-insurance',10,[10]],
    ['domestic-helper-blue-cross',14,[]],['domestic-helper-axa',2,[]],['travel-hsbc',7,[7,7]],
  ]) {
    const p=get(id);
    assert.deepEqual(rows(p,day),active,id);
    const samples=historicalTrials(p,undefined,day);
    assert.equal(samples.reduce((a,s)=>a+s.rows.length,0),count,id);
    assert.ok(samples.every(s=>s.observationOnly&&!s.trialOffer&&!s.groupOfferUntil));
    assert.deepEqual(historicalTrials({...p,record_status:'archived'},undefined,day),[]);
    assert.deepEqual(historicalTrials(p,undefined,before('2026-12-01')),[]);
  }
  const helper = get('domestic-helper-axa');
  assert.doesNotMatch(brief(helper,day),/642\.81|1,149\.62/);
  assert.match(sampleTimeContext(historicalTrials(helper,undefined,day)[0]), /唔係個人報價/);
  const travel = get('travel-dah-sing');
  assert.equal(travelPreview(travel,day).rows[0].noAge,237);
  assert.doesNotMatch(brief(travel,day),/165\.90|270\.20|331\.80/);
  assert.equal(validPremiumSample({...helper.premium_sample,groupOfferUntil:'2026-12-31'},helper.source_urls),false);
});
