import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { certificateOf, clauseSourceLinks } from '../src/components/product/citation/clause-source.ts';
import { levelOf, vhisLevelRows } from '../src/lib/vhis-levels.ts';
import { evidenceEntries, resolveEvidenceFromEntries } from '../src/lib/pdf-evidence.ts';
import { premiumAnchor } from '../src/lib/vhis-premium-anchors.ts';
import { premiumExamples, premiumSample, sampleTimeContext, validPremiumSample } from '../src/lib/premium-sample.ts';
import { comparableTiers, scopePlanText } from '../src/lib/plan-scope.ts';
import { flattenProductsForPriceSort } from '../src/lib/price-sorting.ts';
import { extractCertEntries } from '../src/components/product/vhis-utils.ts';
import { deriveCardPlanTiers } from '../src/lib/product-card-data.ts';

const read = file => JSON.parse(readFileSync(file, 'utf8'));
const axa = read('public/data/insurance-data.json').products.find(p => p.id === 'medical-axa');
const entries = evidenceEntries(axa);
const blueCross = read('public/data/insurance-data.json').products.find(p => p.id === 'medical-blue-cross');

test('Blue Cross: isolate 28 certified levels, the two F00014 limits and all renewal-only prices', () => {
  const rows = vhisLevelRows(blueCross);
  assert.equal(rows.length, 28);
  const old = rows.find(r => r.cert.startsWith('F00014'));
  assert.match(old.limit, /680,000.*75歲或以下/);
  assert.equal(old.additionalLimits.length, 1);
  assert.match(old.additionalLimits[0].limit, /420,000.*76歲或以上/);
  assert.notEqual(old.additionalLimits[0].href, old.benefitHref);
  assert.equal(rows.filter(r => r.premium.includes('只供現有保單續保')).length, 4);
  assert.deepEqual(extractCertEntries(blueCross).filter(c => c.renewalOnly).map(c => c.code), ['F00014']);
  assert.deepEqual(flattenProductsForPriceSort([blueCross]).map(x => x.numericPrice), [3469, null, 4919, 4502, 2883]);
  const tiers = comparableTiers(blueCross);
  assert.deepEqual(tiers.map(t => premiumSample(blueCross,t.name,new Date('2026-12-27T23:00:00+08:00'))?.rows.length ?? 0), [2,0,14,8,8]);
  assert.ok(blueCross.key_terms.find(t => t.includes('F00059') && t.includes('已有病症')).includes('首30日沒有保障，第31日起'));
  assert.match(blueCross.key_terms.find(t => t.includes('F00073') && t.includes('已有病症')), /不適用其他產品/);
  assert.match(blueCross.key_terms.find(t => t.includes('F00073') && t.includes('HK$1,500')), /不屬自願醫保認可產品/);
});

test('Blue Cross: every 30-year annual price marks its own amount and age, not the adjacent half-year payment', () => {
  const entries = evidenceEntries(blueCross);
  const cells = entries.filter(e => e.review?.premium_cells);
  assert.equal(cells.length, 16);
  for (const e of cells) {
    const [a,b] = e.quote.trim().split(/\s+/).slice(0,2);
    const amount = a === '30' ? b : a;
    assert.equal(e.review.premium_cells.firstCell, 0);
    assert.equal(e.review.premium_cells.cellCount, 2);
    assert.ok([a,b].includes('30') && e.item.includes('HK$' + amount.replace(/\.00$/, '')));
  }
  const sample = blueCross.premium_sample;
  assert.equal(sample.method,'official-calculator');
  assert.equal(sample.rows.length,32);
  // The anonymous first-year previews were captured without a promotional code.
  assert.deepEqual([sample.rows[0].age30,sample.rows[0].age60],[2777.98,10886.88]);
  assert.equal(sample.rows.find(r => r.plan.includes('愛自己') && r.plan.includes('20,000') && r.plan.includes('亞洲')).age30,3748.54);
});

test('AXA level table has one policy and price link for the same certificate and revision', () => {
  const rows = vhisLevelRows(axa);
  assert.equal(rows.length, 51);
  assert.equal(new Set(rows.map(row => row.cert)).size, 51);
  const card = deriveCardPlanTiers(axa);
  assert.equal(card.totalTierCount, 6);
  assert.equal(card.vhisSummary, '標準 3 個 · 靈活 3 個 · 共 51 個級別');
  for (const row of rows) {
    const links = [row.benefitHref, row.priceHref].map(href => {
      const params = new URL(href, 'https://example.invalid').searchParams;
      const result = resolveEvidenceFromEntries(entries, params);
      assert.equal(result.status, 'matched');
      assert.ok(result.entry.review);
      assert.ok(result.entry.url.includes(row.cert.toLowerCase()));
      return result.entry;
    });
    assert.equal(links[0].kind, 'coverage');
    assert.equal(links[1].kind, 'citation');
    assert.equal(links[0].limit, row.name + '：' + row.cert + '，' + row.limit);
    assert.equal(links[1].item, row.name + '：' + row.premium);
  }
  assert.match(rows.find(r => r.cert === 'F00034-01-000-05').limit, /HK\$5,000,000/);
  assert.match(rows.find(r => r.cert === 'F00017-04-000-04').premium, /只供附加契約/);
  assert.equal(axa.coverage.find(c => levelOf(c)?.startsWith('S00038') && c.item.includes('恩恤身故')), undefined);
});

test('a mismatched policy or price must not get an adjacent certificate’s evidence', () => {
  const altered = structuredClone(axa);
  altered.coverage[0].limit = altered.coverage[0].limit.replace('S00014-01-000-03', 'S00033-01-000-02');
  assert.equal(levelOf(altered.coverage[0]), undefined);
  assert.deepEqual(vhisLevelRows(altered), []);
  const changed = structuredClone(axa);
  changed.citations.find(c => c.claim_field === 'premium_range').url = changed.citations.find(c =>
    c.claim_field === 'premium_range' && c.claim_summary.includes('S00033')).url;
  assert.deepEqual(vhisLevelRows(changed), []);
});

test('four anonymous AXA preview scenarios agree with the actual age, sex and excess rows, not rider rates', () => {
  const s = axa.premium_sample;
  assert.equal(s.method, 'official-calculator');
  assert.match(s.conditions, /20,000/);
  assert.match(s.conditions, /未標明承保法人或認可編號/);
  for (const [i, prefix, col] of [[0,'S00014-01',0], [1,'S00014-01',1], [2,'F00017-01-000',0],
    [3,'F00017-01-000',1], [4,'F00034-02',0], [5,'F00034-05',0]]) {
    const proofs = read('src/lib/generated/vhis-anchors/' + prefix.slice(0,6) + '.json');
    const cert = Object.keys(proofs).find(k => k.startsWith(prefix));
    for (const age of [30, 60]) {
      const quoted = premiumAnchor(proofs, cert, proofs[cert].officialUrl, age);
      assert.equal(Number(quoted.rates[col].slice(3).replaceAll(',', '')), s.rows[i]['age' + age]);
    }
  }
});

test('the AXA underwriting statements highlight age, policy currency and underwriting, not unrelated rows', () => {
  const c = entries.filter(e => /HPPM(801|892)-RDC/.test(e.document));
  assert.equal(c.length, 3);
  for (const e of c) {
    const parts = e.review.highlight_segments;
    assert.equal(parts.length, 3);
    assert.match(parts[0], /繕發年齡14天.*80歲/);
    assert.match(parts[1], /保單貨幣/);
    assert.equal(parts[2], '保單申請須進行核保');
  }
});

test('Bowtie Pink comparison entry is a second view of F00060, not a different annual plan', () => {
  const catalog = read('public/data/insurance-data.json').products;
  const medical = catalog.find(p => p.id === 'medical-bowtie');
  const pink = catalog.find(p => p.id === 'high-end-bowtie-pink');
  assert.deepEqual(pink.coverage, medical.coverage.filter(c => levelOf(c)?.startsWith('F00060-')));
  const levels = vhisLevelRows(pink);
  assert.equal(levels.length, 12);
  assert.equal(new Set(levels.map(row => row.cert)).size, 12);
  for (const row of levels) {
    assert.match(row.premium, /30歲月繳標準保費/);
    assert.match(row.benefitHref, /product=high-end-bowtie-pink/);
    assert.match(row.priceHref, /product=high-end-bowtie-pink/);
  }
  assert.ok(flattenProductsForPriceSort([pink]).every(card => card.numericPrice === null));
});

test('AXA: room upgrades use only the insured class, preserving the floor and exceptions after tier selection', () => {
  const tiers = comparableTiers(axa);
  const rooms = axa.coverage.filter(c => c.item.startsWith('可享病房級別（F00034-'));
  assert.equal(rooms.length, 24);
  for (const row of rooms) {
    const cert = levelOf(row);
    const level = Number(cert.split('-')[1]);
    const standard = [1, 2, 3, 10, 11, 12].includes(level);
    const semi = [4, 5, 6, 13, 14, 15].includes(level);
    const room = standard ? '普通房' : semi ? '半私家房' : '標準私家房';
    assert.equal(row.quote.replace(/\s/g, ''), '可享病房級別' + room);
    const values = tiers.map(t => scopePlanText(row.limit, t, tiers)?.text).filter(Boolean);
    assert.equal(values.length, 1);
    assert.ok(values[0].includes('可享' + room));
    assert.deepEqual(values[0].match(/\d+%/g), standard ? ['50%', '25%', '0%'] : semi ? ['50%', '0%'] : ['0%']);
    assert.match(values[0], /餘下自付費.*不代表全部不賠.*標準計劃保底.*非可調保障另計.*急症缺房、隔離/);
    const related = entries.filter(e => e.kind === 'citation' &&
      axa.citations[e.index].claim_field === 'coverage[' + axa.coverage.indexOf(row) + ']');
    assert.deepEqual(related.map(e => e.page), [31, 31, 32, 33]);
    assert.ok(related.every(e => e.review && e.url.split('#')[0] === row.source_url.split('#')[0]));
    assert.equal(related[0].review.highlight_segments.length, standard ? 3 : semi ? 2 : 1);
    assert.match(related[2].quote, /標準計劃.*非可調保障/);
    assert.match(related[3].quote, /供應不足.*隔離.*個人偏好/);
  }
  const other = axa.coverage.filter(c => /^病房及膳食（F0001[78]-/.test(c.item));
  assert.equal(other.length, 24);
  for (const row of other) {
    assert.match(row.limit, /每日.*選擇病房級別不受限制.*限額/);
    const source = entries.find(e => e.kind === 'citation' && e.page === 16 &&
      axa.citations[e.index].claim_field === 'coverage[' + axa.coverage.indexOf(row) + ']');
    assert.ok(source?.review && source.url.startsWith(row.source_url.split('#')[0] + '#'));
    assert.match(source.quote, /不設醫院病房級別選擇的限制/);
  }
});

test('S00038: annual brochure is not a ban on conditional instalments, nor is a web multiplier a quote', () => {
  const tiers = comparableTiers(axa);
  const terms = axa.key_terms.filter(term => term.includes('S00038') && term.includes('分期'));
  assert.equal(terms.length, 3);
  for (const term of terms) {
    const matches = tiers.map(t => scopePlanText(term, t, tiers, 'term')?.text).filter(Boolean);
    assert.equal(matches.length, 1);
    assert.match(matches[0], /經公司同意|不代表每份保單均可選分期/);
  }
  assert.ok(entries.some(e => e.review && e.url.includes('s00038-01-000-02-zh.pdf#page=12') &&
    e.quote.includes('經本公司同意下以分期')));
  assert.ok(entries.some(e => e.url.endsWith('/axa-gi-wiseguard-medical-insurance-plan') && e.quote.includes('0.52')));
});

test('Blue Cross: region limits, ward adjustments and the minimum before the deductible stay with each certificate', () => {
  const tiers = comparableTiers(blueCross);
  const links = evidenceEntries(blueCross).filter(e => e.kind === 'citation' && e.review);
  const scoped = row => {
    const lines = tiers.map(t => scopePlanText(row.limit, t, tiers)?.text).filter(Boolean);
    assert.equal(lines.length, 1, row.item);
    return lines[0];
  };
  let count = 0;
  for (const [i,row] of blueCross.coverage.entries()) {
    const cert = row.item.match(/^保障地域（(F000(59|73)-0([1-8])-000-01)）$/);
    if (!cert) continue;
    count++;
    const love = cert[2] === '73', global = Number(cert[3]) > 4;
    const region = scoped(row), room = scoped(blueCross.coverage[i+1]);
    const cited = links.filter(e => e.item.includes(cert[1]) && e.url.includes(cert[1].toLowerCase()));
    assert.match(room, /隔離.*扣除適用自付費餘額前.*不得低於/);
    assert.equal(room.includes('12.5%'), love);
    assert.ok(cited.some(e => e.page === (love ? 61 : 63) && e.quote.includes('不應少於按標準計劃')));
    if (global) {
      const sections = love ? '1至2、5至10及12至13' : '1至3、6至11及13至15';
      assert.match(region, /加拿大或英國非急症.*達6個月或以上.*60%.*並乘病房系數.*扣除適用自付費餘額前/);
      assert.ok(region.includes(sections));
      assert.ok(cited.some(e => e.page === (love ? 60 : 62) && e.quote.includes(sections)));
    } else {
      assert.match(region, /區外非急症.*標準計劃.*不套用病房調整.*實付額計入/);
      assert.doesNotMatch(region, /60%/);
    }
  }
  assert.equal(count, 16);
  for (const cert of ['S00032', 'F00043', 'F00059']) {
    const term = blueCross.key_terms.find(t => t.includes(cert) && t.includes('新投保年齡'));
    assert.equal(term.includes('只供續保的級別除外'), cert === 'F00043');
  }
});

test('AXA: no transfer of cooling-off periods, negligence triggers or USD rider caps across certificates', () => {
  for (const [id, days] of [['S00014', 21], ['S00033', 21], ['S00038', 30]]) {
    const cooling = axa.key_terms.filter(value => value.includes(id) && value.includes('冷靜期'));
    assert.equal(cooling.length, 1);
    assert.ok(cooling[0].includes('翌日起計' + days + '日'));
    assert.ok(cooling[0].includes('續保不適用'));
  }
  const rows = axa.coverage.filter(row => row.item.includes('醫療疏忽事故'));
  assert.equal(rows.length, 24);
  for (const row of rows) {
    assert.match(row.limit, /病房及膳食或深切治療須獲賠.*香港或澳門.*30日內身故.*政府、法庭或死因研訊確認/);
  }
  const rider = entries.find(e => e.kind === 'coverage' && e.item === '額外醫療附加保障（F00018-06-001-03）');
  assert.equal(rider.page, 53);
  assert.match(rider.limit, /每保單年度 US\$52,500/);
  assert.doesNotMatch(rider.limit, /412,125/);
});

test('AXA: shared claims retain the exact set of each level’s supporting passages', () => {
  const clauses = clauseSourceLinks(axa);
  const byTopic = [...clauses.key_terms, ...clauses.exclusions];
  assert.equal(byTopic.filter(x => !x.exact).length, 0);
  assert.equal(certificateOf('not a plan (F00034)'), undefined);
  const relocation = clauses.key_terms[axa.key_terms.findIndex(t => t.includes('搬到原非急症保障地域以外'))];
  assert.equal(relocation.related.length, 53);
  const docs = new Set([relocation.mainCertificate, ...relocation.related.map(x => certificateOf(x.document))]);
  assert.equal(docs.size, 18);
  for (const cert of docs) assert.match(cert, /^F00034-(?:0[1-9]|1[0-8])-000-05$/);
  const grouped = byTopic.filter(x => x.mainCertificate);
  assert.ok(grouped.length >= 29);
  for (const x of grouped) {
    const base = x.mainCertificate.slice(0, 6);
    assert.equal(new Set([x.href, ...x.related.map(r => r.href)]).size, x.related.length + 1);
    assert.ok(x.related.every(r => !r.external && r.page > 0 && certificateOf(r.document).startsWith(base + '-')));
  }
  // A missing certificate cannot silently degrade into an apparently complete group.
  const changed = structuredClone(axa);
  const i = changed.key_terms.findIndex(t => t.includes('搬到原非急症保障地域以外'));
  const j = changed.citations.findLastIndex(c => c.claim_field === 'key_terms[' + i + ']');
  changed.citations.splice(j, 1);
  assert.equal(clauseSourceLinks(changed).key_terms[i].exact, false);
});

test('AXA scoped terms keep the once-only deductible change window, not an unrelated amount or another plan', () => {
  const tiers = comparableTiers(axa);
  const ours = tiers.find(t => t.code === 'F00034');
  const terms = axa.key_terms.filter(t => t.includes('55歲及其後每隔5歲'));
  assert.equal(terms.length, 16);
  for (const term of terms) {
    const text = term + 'HK$123,456。真智安心醫療保障 F00018：另一級別。';
    const selected = scopePlanText(text, ours, tiers, 'term');
    assert.match(selected.text, /55歲及其後每隔5歲.*續保日前30日內.*一生只限一次/);
    assert.doesNotMatch(selected.text, /123,456|F00018|另一級別/);
    const other = tiers.find(t => t.code === 'F00017');
    assert.equal(scopePlanText(term, other, tiers, 'term'), null);
  }
});

test('Blue Cross: a time-limited example disappears at HK midnight, not the standard rates', () => {
  const lastMoment = new Date('2026-12-31T15:59:59.999Z');
  const after = new Date('2026-12-31T16:00:00Z');
  const trial = premiumSample(blueCross, undefined, lastMoment);
  assert.equal(trial.trialOffer.validUntil, '2026-12-31');
  assert.match(sampleTimeContext(trial), /2026-12-31.*投保及生效/);
  assert.match(trial.conditions, /6個月.*取消/);
  assert.equal(premiumSample(blueCross, undefined, after), null);
  assert.deepEqual(premiumExamples(blueCross, undefined, after), []);
  assert.equal(vhisLevelRows(blueCross).length, 28);
  for (const change of [{source: 'https://example.org/outside'}, {validUntil: '2026-12-26'},
    {validUntil: '2026-12-32'}]) {
    assert.equal(validPremiumSample({...trial, trialOffer: {...trial.trialOffer, ...change}}, blueCross.source_urls), false);
  }
  assert.equal(validPremiumSample({...trial, method: 'published-table'}, blueCross.source_urls), false);
  const terms = evidenceEntries(blueCross).filter(e => e.kind === 'citation' && e.review?.source === trial.trialOffer.source);
  assert.ok(terms.some(e => e.page === 1 && e.quote.includes('20%')));
  assert.ok(terms.some(e => e.quote.includes('轉移')));
  assert.ok(terms.some(e => e.page === 2 && e.quote.includes('其他推廣')));
});

test('Blue Cross: qualifiers survive plan selection, including the age 85 exception and exact ward factors', () => {
  const tiers = comparableTiers(blueCross);
  const compact = s => s.normalize('NFKC').replace(/[\s;。]/gu, '');
  for (const tier of tiers) {
    for (const field of ['coverage','key_terms','exclusions']) for (const row of blueCross[field]) {
      const line = row.limit ?? row;
      if (!line.split('：')[0].endsWith(' ' + tier.code)) continue;
      const scoped = scopePlanText(line, tier, tiers, field === 'coverage' ? 'coverage' : 'term');
      assert.ok(scoped && compact(scoped.text).includes(compact(line.slice(line.indexOf('：')+1))), line);
    }
  }
  const n = text => blueCross.coverage.filter(x => x.limit.includes(text)).length;
  assert.equal(n('本級不附額外醫療保障'), 3);
  assert.equal(n('系數取代原賠償百分比'), 7);
  assert.equal(n('兩者總和的30%'), 16);
  assert.equal(blueCross.key_terms.filter(t => t.includes('90日內提交')).length, 5);
  assert.equal(blueCross.key_terms.filter(t => t.includes('可作受保人')).length, 4);
  assert.equal(blueCross.key_terms.filter(t => t.includes('85歲時行使')).length, 2);
});

test('Bowtie: only discounted trial quotes expire at HK midnight, not the ordinary monthly prices', () => {
  const p = read('public/data/insurance-data.json').products.find(p => p.id === 'medical-bowtie');
  const before = premiumExamples(p, undefined, new Date('2026-12-30T15:59:59.999Z'));
  const after = premiumExamples(p, undefined, new Date('2026-12-30T16:00:00Z'));
  assert.equal(before.length, 4);
  assert.equal(after.length, 2);
  assert.deepEqual(before.filter(s => !s.trialOffer), after);
  for (const s of before.filter(s => s.trialOffer)) {
    assert.match(s.scenario, /END2026/);
    assert.match(sampleTimeContext(s), /優惠期至 2026-12-30/);
    assert.doesNotMatch(sampleTimeContext(s), /須於.*生效/);
    assert.equal(validPremiumSample({...s, trialOffer: {...s.trialOffer, deadlineType: 'invalid'}}, p.source_urls), false);
  }
  for (const i of [4, 18, 32]) assert.match(p.exclusions[i], /90日例外不適用/);
  for (const start of [0,15,40,...Array.from({length:12}, (_,k) => 65 + 25*k)]) {
    for (const offset of [8,9]) assert.match(p.coverage[start+offset].limit, /須相關外科醫生費可獲賠償/);
  }
});

test('Bowtie Pink: same main-policy prices and coverage, separate clocks for the optional riders', () => {
  const products = read('public/data/insurance-data.json').products;
  const series = products.find(p => p.id === 'medical-bowtie');
  const pink = products.find(p => p.id === 'high-end-bowtie-pink');
  for (const now of [new Date('2026-12-30T15:59:59Z'), new Date('2026-12-30T16:00:00Z')]) {
    assert.deepEqual(premiumExamples(pink, undefined, now),
      premiumExamples(series, undefined, now).filter(s => s.scenario.startsWith('Pink')));
  }
  assert.ok(pink.key_terms.some(s => /出院.*90日內提交索償/.test(s)));
  for (const rider of ['港怡醫院', '香港中文大學醫院']) {
    const idx = pink.key_terms.findIndex(s => s.includes(rider) && /受保事件發生後90日/.test(s));
    assert.notEqual(idx, -1);
    const proof = pink.citations.find(c => c.claim_field === 'key_terms[' + idx + ']');
    assert.equal(proof.page, 13);
    assert.match(proof.quote, /合理可能/);
    assert.match(proof.url, rider === '港怡醫院' ? /ghk-rider/ : /cuhkmc-rider/);
  }
});
