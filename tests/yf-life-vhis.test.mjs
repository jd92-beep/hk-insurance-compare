import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { premiumAnchor } from '../src/lib/vhis-premium-anchors.ts';
import { wordingAnchor, wordingClauses, wordingSupplements } from '../src/lib/vhis-wording.ts';
import { vhisLevelRows, levelOf } from '../src/lib/vhis-levels.ts';

const read = path => JSON.parse(readFileSync(path));
const product = read('public/data/insurance-data.json').products.find(p => p.id === 'medical-yf-life');
const tariffs = read('public/data/vhis-premiums.json');
const bases = ['S00025','F00020','F00065','F00080'];
const proofs = Object.assign({}, ...bases.map(base => read('src/lib/generated/vhis-anchors/' + base + '.json')));
const amounts = rows => rows.map(t => Number(t.slice(3).replaceAll(',', '')));
// Certificate, basic annual aggregate, physical policy page, 30 and 60.
// Male then female, except for Prestige which has a single rate per age.
const expected = [
  ['S00025-01-000-02', 420000, 31, [2020,3360], [7567,9803]],
  ['F00020-01-000-03', 600000, 38, [4320,7184], [16180,20957]],
  ['F00020-01-001-03', 600000, 39, [4976,8275], [18633,24138]],
  ['F00020-02-000-03', 850000, 38, [6881,11309], [25321,33353]],
  ['F00020-02-001-03', 850000, 39, [8156,13410], [30032,39530]],
  ['F00020-03-000-03', 1350000, 38, [11545,17746], [42174,52897]],
  ['F00020-03-001-03', 1350000, 39, [13557,20839], [49517,62109]],
  ['F00020-04-000-03', 2000000, 38, [15183,22596], [57702,67435]],
  ['F00020-04-001-03', 2000000, 39, [20366,30304], [77387,90441]],
  ['F00020-05-000-01', 550000, 38, [3782,5964], [14160,17396]],
  ['F00020-05-001-01', 550000, 39, [4355,6869], [16308,20037]],
  ['F00065-01-000-02', 12000000, 51, [15307], [49737]],
  ['F00065-02-000-02', 12000000, 51, [8662], [27778]],
  ['F00065-03-000-02', 12000000, 51, [6711], [21596]],
  ['F00065-04-000-02', 12000000, 51, [4833], [15545]],
  ['F00080-01-000-01', 550000, 41, [2890,3688], [10250,9221]],
  ['F00080-01-001-01', 550000, 41, [4445,5673], [15769,14186]],
  ['F00080-02-000-01', 600000, 41, [3389,4325], [12024,10817]],
  ['F00080-02-001-01', 600000, 41, [5214,6654], [18497,16640]],
  ['F00080-03-000-01', 850000, 41, [4825,6158], [17118,15399]],
  ['F00080-03-001-01', 850000, 41, [7423,9473], [26335,23690]],
  ['F00080-04-000-01', 2000000, 41, [9419,12020], [33414,30059]],
  ['F00080-04-001-01', 2000000, 41, [14490,18492], [51405,46244]],
];
test('YF Life: 23 level/edition pairs, 4,200 annual rates, correct age panels and closed business', () => {
  assert.deepEqual(Object.keys(proofs), expected.map(([cert])=>cert));
  let count = 0;
  for (const [cert,,,thirty,sixty] of expected) {
    const proof = proofs[cert], closed = cert.startsWith('F00020'), single = cert.startsWith('F00065');
    const row = (age, entry=proof) => premiumAnchor({ [cert]:entry },cert,proof.officialUrl,age);
    for (let age=0; age<100; age++) {
      const marker = row(age), values = amounts(marker.rates);
      assert.equal(marker.page, 1);
      assert.equal(marker.attainedAge, true);
      assert.equal(marker.effectiveDate, '2026-01-01');
      assert.equal(marker.ageLabel, String(age));
      assert.equal(!!marker.renewalOnly, closed || age>80);
      assert.equal(!!marker.bySex, !single);
      count += values.length;
      if (single) {
        assert.deepEqual(marker.selection, { firstCell:age<50?0:2,cellCount:2 });
        assert.equal(marker.quote.split(' ')[marker.selection.firstCell+1], marker.rates[0].slice(3));
      } else assert.equal(marker.selection, undefined);
      if (cert.startsWith('S')) assert.deepEqual(values,[tariffs.standard.S00025.male[age],tariffs.standard.S00025.female[age]]);
      else assert.deepEqual(tariffs.flexi[cert].annual[age],Math.min(...values)===Math.max(...values)?values[0]:[Math.min(...values),Math.max(...values)]);
      if (age===30 || age===60) {
        assert.deepEqual(values, age===30 ? thirty : sixty);
        const source = product.citations.find(x=>x.claim_summary.includes(cert+'，') && x.claim_summary.includes(age+'歲年繳'));
        assert.equal(source.quote,marker.quote);
        assert.equal(source.url,marker.localUrl+'#page=1');
        assert.deepEqual(amounts(source.claim_summary.match(/HK\$[\d,]+/g)), values);
        assert.equal(source.claim_summary.includes('只供續保'), closed);
      }
    }
    assert.equal(row(100), null);
    assert.equal(row(30,{ ...proof,renewalOnly:!closed }),null);
    const replaced = structuredClone(proof);
    replaced.rows[30] = replaced.rows[60];
    assert.equal(row(30,replaced),null);
    if (single) assert.equal(row(80,replaced),null);
    else if (!closed) {
      const removed = structuredClone(proof);
      removed.rows[81][1]=removed.rows[81][1].replace('*','');
      assert.equal(row(81,removed),null);
    }
  }
  assert.equal(count,4200);
});

test('YF Life: the aggregate for each level uses the actual schedule, never a fallback or a top-up sum', () => {
  const compact = vhisLevelRows(product);
  assert.equal(compact.length,23);
  for (const [cert,amount,page] of expected) {
    const row = compact.find(r=>r.cert===cert);
    const group = product.coverage.filter(x=>levelOf(x)===cert);
    const doc = proofs[cert].officialUrl.replace('StandardPremium-Bilingual','PlanDoc-c');
    const cap = wordingAnchor(cert,doc);
    assert.equal(cap.page,page);
    assert.equal(cap.quote,group[0].quote);
    assert.ok(row.limit.includes('HK$'+amount.toLocaleString('en-US')));
    assert.ok(row.priceHref && row.benefitHref && row.priceHref !== row.benefitHref);
    const base = cert.slice(0,6), optional = cert.includes('-001-');
    assert.deepEqual(wordingSupplements(cert,doc).map(s=>s.effectiveDate),[
      ['S00025','F00020'].includes(base)?'2022-03-01':'保單生效日',base==='S00025'?'2023-01-01':'保單生效日']);
    assert.equal(group.some(x=>x.item.startsWith('自選額外醫療分項')),optional);
    if (base==='F00020') {
      assert.ok(row.limit.includes('只供續保'));
      assert.match(cap.quote,/其他保障項目\(a\)–\(d\)/);
      if (optional) assert.ok(group.some(x=>x.quote.startsWith('(g)自選額外醫療保障')&&x.limit.includes('意外額外津貼')));
    } else if (base==='F00080') {
      assert.match(cap.quote,/額外保障項目\(a\)–\(c\)/);
      if (optional) assert.ok(group.some(x=>x.quote.startsWith('(d)自選額外醫療保')&&x.limit.includes('升房')));
    } else if (base==='F00065') {
      assert.equal(amount,12000000);
      assert.match(group[1].quote,/60,000,000港元/);
      assert.equal(group[2].quote,wordingClauses(cert,doc).find(s=>s.label==='每年自付費').quote);
      assert.ok(group.some(x=>x.limit.includes('逗留')&&x.limit.includes('365')));
      assert.ok(group.some(x=>x.limit.includes('300天後確診')));
    }
    assert.equal(group.some(x=>x.limit.includes('14.500')),cert.startsWith('F00020-05-'));
  }
});

test('YF Plus X/XM: disclose both printed readings; do not turn a punctuation conflict into a price', () => {
  for (const cert of ['F00020-05-000-01','F00020-05-001-01']) {
    const index = product.coverage.findIndex(x=>levelOf(x)===cert && x.item.startsWith('雜項開支'));
    const zh = product.coverage[index];
    assert.equal(zh.page,38);
    assert.match(zh.quote,/\$14\.500/);
    assert.match(zh.limit,/\$14\.500.*\$14,500.*書面確認/);
    const links = product.citations.filter(x=>x.claim_field==='coverage['+index+']');
    assert.ok(links.some(l=>l.page===46 && l.url.endsWith(cert.toLowerCase()+'-en.pdf#page=46') && l.quote.includes('$14,500perPolicyYear')));
    assert.ok(links.some(l=>l.page===4 && l.quote.includes('較有利保單持有人')));
  }
  for (const base of bases) {
    assert.equal(product.exclusions.filter(t=>t.includes(base+'：')).length,14);
    assert.equal(product.exclusions.some(t=>t.includes(base+'：')&&t.includes('性病及經性接觸')),base==='S00025');
    assert.equal(product.key_terms.some(t=>t.includes(base+'：')&&t.includes('25%及50%')),base==='S00025');
  }
});

test('Prestige separates 60 days from more than 60 and identifies the overseas fallback', () => {
  const geography = product.coverage.filter(row => row.item.includes('保障地域範圍') && row.limit.includes('F00065'));
  assert.equal(geography.length, 4);
  for (const row of geography) {
    assert.match(row.limit, /365天.*不超過60天/);
    assert.match(row.limit, /亞洲外非急症.*基本\(a\)至\(k\)按標準表.*額外\(l\)至\(m\)按本表/);
    assert.doesNotMatch(row.limit, /非急症限亞洲/);
    const sources = product.citations.filter(c => c.claim_field === 'coverage[' + product.coverage.indexOf(row) + ']' && c.page === 40);
    assert.ok(sources.some(c => c.quote.includes('逗留超過六十')));
    assert.ok(sources.some(c => c.quote.includes('逗留不超過六十')));
  }
});

test('medical accident: review both onset deadline and disability duration for each applicable level', () => {
  const accidents = product.coverage.filter(c => c.item.includes('醫療意外事故保障'));
  assert.equal(accidents.length, 19);
  for (const row of accidents) {
    assert.match(row.limit, /30天.*至少3種.*連續6個月.*書面鑑定/);
    assert.ok(product.citations.some(c => c.claim_field === 'coverage[' + product.coverage.indexOf(row) + ']' &&
      c.quote.includes('無間斷地持續六') && c.url.split('#')[0] === row.source_url.split('#')[0]));
  }
});

test('YF Life: all 23 levels retain their own day-service room and cancer consultation clauses', () => {
  for (const [prefix, part] of [['病房及膳食（', '合資格住宿及膳食費'], ['訂明非手術癌症治療（', '合資格專科門診費']]) {
    const sources = new Set();
    product.coverage.forEach((c, i) => {
      if (!c.item.startsWith(prefix)) return;
      const source = c.source_url.split('#')[0];
      sources.add(source);
      assert(c.limit.includes(part), c.item);
      const fee = part.includes('專科');
      assert(product.citations.some(x => x.claim_field === 'coverage[' + i + ']' && x.url.split('#')[0] === source &&
        x.page === (fee ? (c.item.includes('S00025') ? 18 : 19) : 17) &&
        x.quote.includes(fee ? '專科醫生門診收費' : '醫院就其住宿及膳食')), c.item);
    });
    assert.equal(sources.size, 23);
  }
  for (const i of [27,44,66]) assert.match(product.key_terms[i], /重算.*即時.*退回差額/);
  for (const i of [7,22,39,60]) assert.match(product.key_terms[i], /無權單憑.*重新核保/);
});

test('YF Life: 2026 Q4 offer percentages do not cross tiers or apply to renewal-only plans', async () => {
  const { comparableTiers, scopePlanText } = await import('../src/lib/plan-scope.ts');
  const tiers = comparableTiers(product);
  assert.equal(tiers.length, 4);
  for (const [i, tier] of tiers.entries()) {
    const terms = product.key_terms.map(s => scopePlanText(s,tier,tiers,'term')?.text)
      .filter(s => s?.includes('2026年第四季')).join(' ');
    if (i === 1) assert.equal(terms, '');
    else {
      const rate = i === 2 ? 10 : 20;
      assert(terms.includes('各減' + rate + '%') && !terms.includes('各減' + (30-rate) + '%'));
      assert.match(terms, /2027年1月4日下午5時30分.*2027年3月31日.*繳首期保費及徵費/);
      assert.match(terms, /轉換.*移後生效日期.*同類計劃/);
    }
  }
});
