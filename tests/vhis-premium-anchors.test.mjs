import { PDF_DOCUMENT_HASHES } from '../src/lib/generated/pdf-manifest.ts';
import { publicPdfScope, requiresPrivatePdf } from './helpers/pdf-test-scope.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { entryGroupAt, entryGroups, premiumAnchor } from '../src/lib/vhis-premium-anchors.ts';
import { wordingAnchor, wordingClauses, wordingSupplements } from '../src/lib/vhis-wording.ts';
import { visiblePdfText } from '../src/lib/pdf-visible-text.ts';
import { findQuoteHighlights } from '../src/lib/pdf-evidence.ts';
import { flexiAt, standardAt, standardDifference } from '../src/lib/vhis-premium.ts';
import { lowerStandardPremium } from '../src/components/vhis/vhis-listing-sort.ts';
import { standardPremiumAgeNote, standardPremiumBasis } from '../src/components/product/vhis-utils.ts';

const read = p => JSON.parse(readFileSync(p));
const schedules = read('public/data/vhis-premiums.json');
const registry = read('public/data/vhis-plans.json');
const urls = new Map([...registry.standard_plans, ...registry.flexi_products.flatMap(p => p.levels)]
  .map(p => [p.cert_no, p.premium_doc_url]));
const folder = 'src/lib/generated/vhis-anchors/';
test("MSIG: the general annual limit never targets the overseas uplift or the SMM deductible", () => {
  const levels = registry.flexi_products.find(p => p.cert_base === "F00023").levels;
  assert.equal(levels.length, 6);
  for (const [i, { cert_no: cert, plan_doc_url: url }] of levels.entries()) {
    const annual = wordingAnchor(cert, url);
    const clauses = wordingClauses(cert, url);
    assert.equal(annual.page, 31);
    assert.equal(annual.quote, "保障項目I(a)–(l)及II(a)–(d)的每年保障限額每保單年度$" +
      ["500,000","750,000","1,500,000"][Math.floor(i/2)]);
    const extra = clauses.find(c => c.label === "附加額外醫療保障");
    assert.equal(!!extra, !!(i % 2));
    if (extra) {
      assert.ok(extra.quote.includes(["200,000","300,000","600,000"][Math.floor(i/2)]));
      assert.match(extra.quote, /每次索償墊底費\$1,000-共同保險20%/);
    }
    assert.equal(clauses.some(c => c.quote.includes("6,000,000")), i >= 4);
    assert.equal(clauses.some(c => c.page === 28 && c.quote.includes("90")), i >= 4);
    assert.deepEqual(wordingSupplements(cert, url).map(s => s.effectiveDate), ["2022-03-01","2023-01-01"]);
    assert.deepEqual(wordingClauses(cert, levels[(i+1)%6].plan_doc_url), []);
  }
});

test("MSIG: certified plans distinguish individual tiers, SMM, age 7 and renewal", () => {
  const all = { ...read(folder+"S00029.json"), ...read(folder+"F00023.json") };
  const rows = Object.keys(all);
  const at = (cert, age) => premiumAnchor(all, cert, urls.get(cert), age);
  assert.deepEqual(rows.map(cert => [30,60].flatMap(age => [at(cert, age).rates[0], at(cert, age).monthlyRate])), [
    ["HK$4,104","HK$380","HK$9,666","HK$895"],
    ["HK$6,966","HK$645","HK$15,822","HK$1,465"], ["HK$9,018","HK$835","HK$20,304","HK$1,880"],
    ["HK$10,800","HK$1,000","HK$23,652","HK$2,190"], ["HK$13,932","HK$1,290","HK$30,294","HK$2,805"],
    ["HK$16,740","HK$1,550","HK$34,938","HK$3,235"], ["HK$21,654","HK$2,005","HK$44,820","HK$4,150"],
  ]);
  for (const cert of rows) {
    assert.equal(at(cert,100), null);
    assert.deepEqual(at(cert,7).selection, { firstCell: 0, cellCount: 3 });
    assert.equal(at(cert,17).selection, undefined);
    const proof = all[cert];
    proof.rows[8][1] = proof.rows[17][1];
    assert.equal(at(cert,7), null);
    proof.rows[81][1] = proof.rows[81][1].replace("*","");
    assert.equal(at(cert,81), null);
  }
});

test('CTF Life: issue cohorts, closed renewals and the rider column never switch meaning', () => {
  const cert = 'F00037-01-000-03';
  const entries = read(folder + 'F00037.json');
  const row = entries[cert];
  const get = (age, group, data = entries) => premiumAnchor(data, cert, urls.get(cert), age, undefined, group);
  assert.deepEqual([64, 65, 70, 71, 75, 76, 80, 81].map(age => entryGroupAt(row, age)), [0,1,1,2,2,3,3,3]);
  assert.equal(get(70, 0).rates[0], 'HK$34,067.86');
  assert.equal(get(71, 0).rates[0], 'HK$35,650.00');
  assert.equal(get(75, 3), null);
  assert.deepEqual(get(80, 3).rates, ['HK$57,040.00','HK$53,407.62','HK$48,483.81','HK$45,396.19']);
  assert.equal(get(127, 3).page, 9);
  assert.equal(get(128, 3), null);
  assert.equal(get(80, 3, { [cert]: { ...row, additionalEntries: row.additionalEntries.slice(1) }}), null);
  const bad = structuredClone(entries);
  bad[cert].additionalEntries[1].rows[4][0] = 6;
  assert.equal(get(80, 3, bad), null);
  const closed = 'F00021-01-000-03';
  const old = read(folder + 'F00021.json');
  assert.equal(premiumAnchor(old, closed, urls.get(closed), 30).renewalOnly, true);
  assert.ok(flexiAt(schedules, closed, 80).formPrices.every(p => p.renewal));
  assert.equal(flexiAt(schedules, cert, 60).min, 14144.05);
});

test('Manulife: retain nearest-birthday tariff, renewal-only boundary, last band and selected price pair', () => {
  for (const [cert, prices, max] of [
    ['S00034-01-000-03', [['HK$2,019.00','HK$2,527.00'], ['HK$6,588.00','HK$6,418.00'], ['HK$22,301.00','HK$22,315.00']], 100],
    ['F00019-01-001-07', [['HK$5,115.00','HK$5,654.00'], ['HK$17,162.00','HK$14,766.00'], ['HK$65,316.00','HK$57,729.00']], 121],
    ['F00041-01-000-06', [['HK$16,437.00'], ['HK$54,626.00'], ['HK$274,226.00']], 121],
    ['F00071-05-000-03', [['US$1,668.00'], ['US$4,970.00'], ['US$23,396.00']], 121],
  ]) {
    const entries = read(folder + cert.slice(0, 6) + '.json');
    const get = age => premiumAnchor(entries, cert, urls.get(cert), age);
    [30, 60, max].forEach((age, i) => {
      const marker = get(age);
      assert.deepEqual(marker.rates, prices[i]);
      if (prices[i].length === 1) assert.deepEqual(marker.selection, {firstCell: 2*i, cellCount: 2});
    });
    assert.equal(get(81).renewalOnly, false);
    assert.equal(get(82).renewalOnly, true);
    assert.equal(get(max + 1), null);
  }
});

test('CTF Life ChampCare: point to one two-cell price/age pair, not either neighbour', () => {
  const entries = read(folder + 'F00077.json');
  const cert = 'F00077-01-000-01';
  const get = age => premiumAnchor(entries, cert, urls.get(cert), age);
  for (const [age, value, firstCell] of [[30, '5,382.14', 0], [60, '14,511.90', 2], [127, '82,641.67', 4]]) {
    assert.deepEqual(get(age).rates, ['HK$' + value]);
    assert.deepEqual(get(age).selection, {firstCell, cellCount:2});
  }
  assert.equal(get(81).renewalOnly, true);
  assert.equal(get(128), null);
  assert.equal(entries['F00077-08-000-01'].policyForm, 'rider');
  entries[cert].rows[60][1] = entries[cert].rows[60][1].replace(' 60 ', ' 61 ');
  assert.equal(get(60), null);
});
test('Bowtie monthly-only: never rank as annual, and keep the four columns in their printed order', () => {
  const cert = 'S00023-01-000-03', proofs = read(folder + 'S00023.json');
  for (const [age, costs] of [[30, [138,161,175,204]], [60, [464,557,446,534]]]) {
    const marker = premiumAnchor(proofs, cert, urls.get(cert), age);
    const row = standardAt(schedules, 'S00023', age);
    assert.equal(row.period, 'monthly');
    assert.equal(marker.period, 'monthly');
    assert.deepEqual([row.male, row.female], [costs[0], costs[2]]);
    assert.deepEqual([marker.rates[0], marker.smokerRates[0], marker.rates[1], marker.smokerRates[1]],
      costs.map(x => 'HK$' + x + '.00'));
    for (const sex of ['male', 'female']) assert.equal(lowerStandardPremium(row, sex), null);
  }
  assert.equal(standardAt(schedules, 'S00023', 81).renewalOnly, true);
  assert.equal(premiumAnchor({[cert]:{...proofs[cert],period:'annual'}}, cert, urls.get(cert), 30), null);
  assert.equal(standardPremiumBasis('S00023'), '非吸煙者');
});
test('bolttech: annual limit links select the combined benefit, not a general limits heading', () => {
  const standard = registry.standard_plans.find(p => p.cert_base === 'S00012');
  const s = wordingAnchor(standard.cert_no, standard.plan_doc_url);
  assert.equal(s.page, 31);
  assert.equal(s.quote.replace(/\s/g, ''), '保障項目(a)–(l)的每年保障限額每保單年度$420,000');
  const levels = registry.flexi_products.find(p => p.cert_base === 'F00078').levels;
  const limits = new Map([
    ['F00078-01-000-01', '450,000'], ['F00078-01-001-01', '510,000'],
    ['F00078-02-000-01', '530,000'], ['F00078-02-001-01', '650,000'],
    ['F00078-03-000-01', '670,000'], ['F00078-03-001-01', '870,000'],
  ]);
  assert.equal(levels.length, limits.size);
  for (const {cert_no: cert, plan_doc_url: url} of levels) {
    const cap = limits.get(cert);
    assert.ok(cap, cert);
    const end = cert.includes('-001-') ? 5 : 4;
    const expected = '1.基本保障(a)–(l)項及2.升級保障(1)–(' + end +
      ')項合計的每年保障限額•75歲以下：無•75歲或以上：每保單年度$' + cap;
    for (const age of [74, 75]) {
      const marker = wordingAnchor(cert, url, undefined, age);
      assert.equal(marker.page, 41);
      assert.equal(marker.quote.replace(/\s/g, ''), expected);
    }
    assert.equal(wordingAnchor(cert, standard.plan_doc_url), null);
  }
});

test('bolttech: all seven schedules require the exact renewal mark from age 81', () => {
  const levels = [
    registry.standard_plans.find(p => p.cert_base === 'S00012'),
    ...registry.flexi_products.find(p => p.cert_base === 'F00078').levels,
  ];
  assert.equal(levels.length, 7);
  for (const {cert_no: cert, premium_doc_url: url} of levels) {
    const source = read(folder + cert.slice(0,6) + '.json');
    for (let age = 0; age < 100; age++) {
      const row = premiumAnchor(source, cert, url, age);
      assert.ok(row, cert + ' age ' + age);
      assert.equal(!!row.renewalOnly, age > 80);
    }
    for (const age of [80, 81]) {
      const copy = structuredClone(source[cert]);
      copy.rows[age][1] = copy.rows[age][1].replace(/^8[01]\*?/, age === 81 ? '81' : '80*');
      assert.equal(premiumAnchor({[cert]: copy}, cert, url, age), null);
    }
  }
});

test('S00012: annual/monthly pairs and 8 company guide discrepancies never cross sex, age or period', () => {
  const proofs = read(folder + 'S00012.json');
  const cert = 'S00012-01-000-03';
  const conflicts = [];
  for (let age = 0; age < 100; age++) {
    const marker = premiumAnchor(proofs, cert, urls.get(cert), age);
    const displayed = standardAt(schedules, 'S00012', age);
    const diff = standardDifference(cert, age);
    if (diff) conflicts.push(age);
    for (const [index, sex] of ['male','female'].entries()) {
      const fmt = x => 'HK$' + x.toLocaleString('en-US');
      assert.equal(marker.rates[index], fmt(displayed[sex]));
      if (diff?.sex === sex) assert.equal((diff.frequency === 'annual' ? marker.rates : marker.monthlyRates)[index], fmt(diff.government));
      assert.equal(lowerStandardPremium(displayed, sex) === null, displayed.renewalOnly || (diff?.sex === sex && diff.frequency === 'annual'));
    }
    if (age === 30) assert.deepEqual(marker.monthlyRates, ['HK$180', 'HK$232']);
    if (age === 60) assert.deepEqual(marker.monthlyRates, ['HK$607', 'HK$637']);
  }
  assert.deepEqual(conflicts, [6, 19, 33, 52, 62, 68, 70, 78]);
  assert.equal(standardDifference('S00012-01-000-02', 52), undefined);
  const wording = registry.standard_plans.find(p => p.cert_no === cert);
  assert.match(wordingAnchor(cert, wording.plan_doc_url).quote, /每年保障限額.*420,000/);
});
test('Blue Cross: age zero starts at 15 days; the renewal plan crosses a page at age 76', () => {
  assert.match(standardPremiumAgeNote('S00032', 0), /15日/);
  assert.equal(standardPremiumAgeNote('S00032', 1), undefined);
  const plan = registry.flexi_products.find(p => p.cert_base === 'F00014').levels[0];
  assert.equal(plan.status, 'renewal-only');
  for (const age of [0, 30, 60, 75, 76, 99]) {
    const a = wordingAnchor(plan.cert_no, plan.plan_doc_url, undefined, age);
    assert.equal(a.page, age < 76 ? 30 : 31);
    assert.ok(a.quote.includes(age < 76 ? '$680,000' : '$420,000'));
    assert.equal(wordingAnchor(plan.cert_no, plan.plan_doc_url, {}, age), null);
  }
});
const proofs = Object.assign({}, ...readdirSync(folder).filter(f => f.endsWith('.json')).map(f => read(folder + f)));
test('BOC Life: match disjoint child prices by visual row only; adult rates distinguish smoking', () => {
  const cert = 'S00022-01-000-02';
  const at = age => premiumAnchor(proofs, cert, urls.get(cert), age);
  assert.match(standardPremiumAgeNote('S00022', 0), /15日/);
  assert.equal(standardPremiumBasis('S00022', 17), undefined);
  assert.equal(standardPremiumBasis('S00022', 18), '非吸煙者');
  assert.equal('smokerRates' in at(17), false);
  assert.deepEqual(at(30).smokerRates, ['HK$2,978.00', 'HK$3,586.00']);
  assert.deepEqual(at(60).rates, ['HK$8,830.00', 'HK$8,663.00']);
  for (const age of [18, 80, 81, 99]) assert.equal(at(age).renewalOnly, age > 80);
  const stale = { ...proofs[cert], lastApplicationAge: 81 };
  assert.equal(premiumAnchor({[cert]: stale}, cert, urls.get(cert), 81), null);
  const { quote, selection } = at(11);
  const labels = quote.split(' ');
  const make = (str, x, y) => ({str, width: 8, height: 8, transform: [8,0,0,8,x,y]});
  const labelsOnly = [make('10', 8, 111), make('11', 8, 100)];
  const values = y => labels.slice(1).map((s, i) => make(s, 40 + i*30, y));
  const cells = [...labelsOnly, ...values(111), ...values(100.4)];
  const find = data => findQuoteHighlights(data.map(d => d.str), quote, selection, data);
  const m = find(cells);
  assert.equal(m.status, 'matched');
  assert.deepEqual(m.spans.map(s => s.start.run), [1,10,11]);
  assert.equal(findQuoteHighlights(labels, quote, selection).status, 'not-found');
  assert.equal(find([...labelsOnly, ...values(111)]).status, 'not-found');
  assert.equal(find([...cells, make('11', 8, 120), ...values(120)]).status, 'ambiguous');
  assert.equal(find([...cells.slice(0, -1), make('0', 260, 100)]).status, 'not-found');
});

test('BOC: both infant ages share the first row; bilingual duplicates are not separate tariffs', () => {
  const cert = 'S00035-01-000-02', entry = proofs[cert];
  assert.match(standardPremiumAgeNote('S00035', 0), /15日/);
  for (const age of [0, 1]) {
    const a = premiumAnchor(proofs, cert, entry.officialUrl, age);
    assert.deepEqual(a.rates, ['HK$3,648', 'HK$2,793']);
    assert.equal(a.ageLabel, String(age));
    assert.equal(a.selection, undefined);
  }
  const thirty = premiumAnchor(proofs, cert, entry.officialUrl, 30);
  assert.deepEqual(thirty.selection, { firstCell: 3, cellCount: 3 });
  assert.deepEqual(thirty.rates, ['HK$2,323', 'HK$2,928']);
  assert.equal(thirty.effectiveDate, null);
  for (const [age, bad] of [[0, '15天-2歲 3,648 2,793'], [2, '2 2,765 2,050 3 2,765 2,050'],
    [30, '30 2,323 2,928 30 2,323 2,929']]) {
    const altered = { [cert]: { ...entry, start: age, rows: [[1, bad]] } };
    assert.equal(premiumAnchor(altered, cert, entry.officialUrl, age), null);
  }
});

test('BOCGI: only printed starred ages 81–99 are renewals; all levels include both addenda', () => {
  const levels = [
    registry.standard_plans.find(p => p.cert_base === 'S00035'),
    ...registry.flexi_products.find(p => p.cert_base === 'F00028').levels,
  ];
  assert.equal(levels.length, 9);
  for (const {cert_no: cert, plan_doc_url: policy, premium_doc_url: price} of levels) {
    for (let age = 0; age < 100; age++) {
      const anchor = premiumAnchor(proofs, cert, price, age);
      assert.ok(anchor);
      assert.equal(!!anchor.renewalOnly, age > 80, cert + ' age ' + age);
    }
    for (const age of [80, 81]) {
      const copy = structuredClone(proofs[cert]);
      copy.rows[age][1] = copy.rows[age][1].replace(/^8[01]\*?/, age === 81 ? '81' : '80*');
      assert.equal(premiumAnchor({[cert]: copy}, cert, price, age), null);
    }
    const notes = wordingSupplements(cert, policy);
    assert.deepEqual(notes.map(n => n.effectiveDate), ['2022-03-01', '2023-04-01']);
    for (const note of notes) {
      assert.equal(note.page, 1);
      assert.ok(note.officialUrl.includes('/' + cert.slice(0, 6) + '/'));
    }
  }
});

test('F00028: include girls and boys aged 15 days–1 year, and both prices on page 3', () => {
  const levels = registry.flexi_products.find(p => p.cert_base === 'F00028').levels;
  assert.equal(levels.length, 8);
  for (const {cert_no: cert, premium_doc_url: url, plan_doc_url: policy} of levels) {
    const a = age => premiumAnchor(proofs, cert, url, age);
    assert.equal(a(0).quote, a(1).quote);
    assert.equal(a(0).effectiveDate, null);
    assert.equal(a(0).ageLabel, '0');
    assert.equal(a(1).ageLabel, '1');
    assert.equal(a(99).ageLabel, '99');
    assert.equal(a(100), null);
    for (let age = 69; age <= 99; age++) {
      assert.equal(a(age).page, 3);
      assert.equal(a(age).rates.length, 2);
    }
    assert.match(wordingAnchor(cert, policy).quote, /76歲以下.*無.*76歲或以上.*450,000/);
    const bad = { [cert]: { ...proofs[cert], rows: [[1, '15 天 days - 2 歲 aged 5,982 5,060']] } };
    assert.equal(premiumAnchor(bad, cert, url, 0), null);
  }
  const cert = 'F00028-01-000-02';
  assert.deepEqual(premiumAnchor(proofs, cert, urls.get(cert), 0).rates, ['HK$5,982', 'HK$5,060']);
  for (const [age, low, high] of [[30, 3337, 4265], [60, 11532, 12510], [69, 16977, 19510], [99, 34025, 35612]]) {
    const {min, max} = flexiAt(schedules, cert, age);
    assert.deepEqual([min, max], [low, high]);
  }
});

test('withdrawn Allianz certificate has no live premium; its dated policy and historical rates are bound independently', () => {
  const cert = 'S00030-01-000-02';
  const plan = registry.standard_plans.find(p => p.cert_no === cert);
  assert.equal(plan.status, 'withdrawn');
  assert.match(plan.remarks_zh, /2022年7月1日.*續保.*停止更新/);
  assert.equal(schedules.standard[plan.cert_base], undefined);
  const marker = wordingAnchor(cert, plan.plan_doc_url);
  assert.equal(marker.page, 18);
  assert.match(marker.quote, /每年保障限額.*420,000/);
  assert.equal(wordingAnchor(cert, plan.premium_doc_url), null);
  assert.equal(wordingAnchor(cert, plan.plan_doc_url, {}), null);
  const proof = premiumAnchor(proofs, cert, plan.premium_doc_url, 30);
  assert.deepEqual(proof.rates, ['HK$2,292', 'HK$2,976']);
  assert.equal(proof.period, 'annual');
  assert.equal(proof.page, 1);
  const altered = { [cert]: { ...proofs[cert], rows: [[1, '1 3,948 3,216']] } };
  assert.equal(premiumAnchor(altered, cert, plan.premium_doc_url, 0), null);
});

test('S00015 transfer: historical rates, hospital and tax supplements are separate from the successor', () => {
  const cert = 'S00015-01-000-02', successor = 'S00044-01-000-03';
  const old = registry.standard_plans.find(p => p.cert_no === cert);
  const current = registry.standard_plans.find(p => p.cert_no === successor);
  assert.equal(old.status, 'withdrawn');
  assert.match(old.remarks_zh, /2023年12月1日.*S00044/);
  assert.equal(schedules.standard.S00015, undefined);
  const wording = wordingAnchor(cert, old.plan_doc_url);
  assert.equal(wording.page, 28);
  assert.match(wording.quote, /每年保障限額.*420,000/);
  assert.equal(wordingAnchor(cert, current.plan_doc_url), null);
  const notes = wordingSupplements(cert, old.plan_doc_url);
  assert.deepEqual(notes.map(n => [n.page, n.effectiveDate]), [[2,'2023-12-01'], [1,'2023-04-01'], [1,'2022-03-01']]);
  assert.match(notes[0].quote, /S00015-01-000-02.*S00044-01-000-03/);
  assert.equal(new Set(notes.map(n => n.sha256)).size, 3);
  assert.deepEqual(wordingSupplements(cert, current.plan_doc_url), []);
  assert.deepEqual(wordingSupplements(cert, old.plan_doc_url, {}), []);
  const historical = age => premiumAnchor(proofs, cert, old.premium_doc_url, age);
  assert.equal(historical(30).effectiveDate, '2022-10');
  assert.equal(historical(30).nearestBirthday, true);
  assert.deepEqual(historical(30).rates, ['HK$2,534', 'HK$3,201']);
  assert.deepEqual(historical(60).rates, ['HK$7,285', 'HK$7,261']);
  assert.match(historical(81).scope, /81.*82/);
  for (let age = 0; age <= 100; age++) {
    const a = historical(age);
    assert.equal(a.page, age <= 30 ? 1 : age <= 65 ? 2 : 3);
    assert.equal(a.quote.split(' ')[0], String(age) + (age >= 82 ? '*' : ''));
    assert.deepEqual(a.rates, a.quote.split(' ').slice(1).map(n => 'HK$' + n));
  }
  assert.equal(historical(101), null);
  assert.equal(premiumAnchor(proofs, cert, current.premium_doc_url, 30), null);
});

test('Avo S00043: do not mix smokers with non-smokers or treat a dash as a price', () => {
  const cert = 'S00043-01-000-01';
  const at = age => premiumAnchor(proofs, cert, urls.get(cert), age);
  assert.equal(at(17).smokerRates, null);
  assert.deepEqual(at(18).smokerRates, ['HK$1,522', 'HK$1,815']);
  assert.deepEqual(at(30).rates, ['HK$1,620', 'HK$2,079']);
  assert.deepEqual(at(30).smokerRates, ['HK$1,944', 'HK$2,703']);
  assert.deepEqual(at(60).rates, ['HK$5,785', 'HK$7,154']);
  assert.deepEqual(at(60).smokerRates, ['HK$7,521', 'HK$9,300']);
  const proof = proofs[cert];
  assert.equal(proof.rows.length, 100);
  for (const age of proof.rows.keys()) {
    assert.equal(at(age).renewalOnly, age > 80, 'renewal status ' + age);
    assert.equal(at(age).smokerRates == null, age < 18, 'smoker rate ' + age);
  }
  const broken = (age, patch) => premiumAnchor({ [cert]: { ...proof, ...patch } }, cert, urls.get(cert), age);
  assert.equal(broken(81, { lastApplicationAge: undefined }), null);
  for (const age of [17, 18, 80, 81]) {
    const rows = structuredClone(proof.rows);
    if (age === 17) rows[age][1] = rows[age][1].replaceAll('-', '999');
    if (age === 18) rows[age][1] = '18 1,200 - 1,400 -';
    if (age === 80) rows[age][1] = rows[age][1].replace(/^80/, '80*');
    if (age === 81) rows[age][1] = rows[age][1].replace('*', '');
    assert.equal(broken(age, { rows }), null);
  }
});

test('AXA: all 51 tables retain the 14-day issue minimum and identify only the 19 starred renewal ages', () => {
  const certs = [...urls.keys()].filter(c => /^(?:S000(?:14|33|38)|F000(?:17|18|34))-/.test(c));
  assert.equal(certs.length, 51);
  for (const cert of certs) {
    const proof = proofs[cert];
    for (let age=0; age<100; age++) {
      const rate = premiumAnchor(proofs, cert, urls.get(cert), age);
      assert.equal(rate?.renewalOnly, age > 80, cert + ' ' + age);
      assert.equal(rate.ageLabel, String(age));
      assert.match(rate.scope, /繕發年齡14天至80歲/);
    }
    const read = (override, age) => premiumAnchor({[cert]:{...proof, ...override}}, cert, urls.get(cert), age);
    assert.equal(read({lastApplicationAge:81},81), null);
    assert.equal(read({lastApplicationAge:undefined},80), null);
    const rows = structuredClone(proof.rows);
    rows[81][1] = rows[81][1].replace('81*', '81');
    assert.equal(read({rows},81), null);
    rows[80][1] = rows[80][1].replace(/\b80(?=\s|$)/,'80*');
    assert.equal(read({rows},80), null);
  }
});

test('AXA: preserve all four rate columns, rider-only USD and distinct ages on the same row', () => {
  for (const cert of ['S00014', 'S00033', 'S00038']) {
    assert.match(standardPremiumAgeNote(cert, 0), /14日/);
    assert.equal(standardPremiumAgeNote(cert, 1), undefined);
  }
  const at = (cert, age) => premiumAnchor(proofs, cert, urls.get(cert), age);
  for (const cert of ['F00017-01-000-04', 'F00018-01-000-03']) {
    const rate = flexiAt(schedules, cert, 0);
    assert.deepEqual([rate.min, rate.max], [3060, 3634]);
    assert.deepEqual(at(cert, 0).rates, ['HK$3,634.00', 'HK$3,160.00', 'HK$3,534.00', 'HK$3,060.00']);
  }
  const usd = at('F00017-04-000-04', 30);
  assert.equal(usd.policyForm, 'rider');
  assert.deepEqual(usd.rates, ['US$329.60', 'US$429.20']);
  const level = 'F00034-02-000-05';
  assert.deepEqual(at(level, 30).rates, ['HK$5,541.00']);
  assert.deepEqual(at(level, 60).rates, ['HK$19,418.00']);
  assert.equal(at(level, 30).quote, at(level, 80).quote);
  assert.notEqual(at(level, 30).selection.firstCell, at(level, 80).selection.firstCell);
});

test('different entry ages have separate Blue Cross pages and 99/100 conflicts are not ranked', async () => {
  const { lowerFlexiPremium } = await import('../src/components/vhis/vhis-listing-sort.ts');
  const cert = 'F00043-01-002-02';
  const q = proofs[cert];
  assert.equal(premiumAnchor(proofs, cert, q.officialUrl, 70, undefined, true), null);
  assert.equal(lowerFlexiPremium(flexiAt(schedules, cert, 71)).value, flexiAt(schedules, cert, 71).max);
  assert.deepEqual(q.conflict.annual, [231513, 324115]);
  for (const age of [99, 100]) {
    const rate = flexiAt(schedules, cert, age);
    assert.deepEqual([rate.min, rate.max], [236625, 331273]);
    assert.equal(lowerFlexiPremium(rate), null);
    assert.ok(!flexiAt(schedules, 'F00043-01-000-02', age).disputed);
  }
});

test('BOC Life: issuer supplements stay with the current full certificate and the physical PDF page', () => {
  const levels = [
    registry.standard_plans.find(p => p.cert_base === 'S00022'),
    ...registry.flexi_products.find(p => p.cert_base === 'F00057').levels,
  ];
  assert.equal(levels.length, 5);
  for (const {cert_no: cert, plan_doc_url: policy} of levels) {
    const notes = wordingSupplements(cert, policy);
    assert.deepEqual(notes.map(n => [n.page, n.effectiveDate]), cert.startsWith('S')
      ? [[3, '2021-09-27'], [4, '2023-03-26']] : [[13, '2023-03-26']]);
    for (const note of notes) {
      assert.equal(new URL(note.officialUrl).hostname, 'www.boclife.com.hk');
      assert.ok(note.localUrl.includes(cert.slice(0,6).toLowerCase()));
      assert.match(note.quote, /增值稅|醫院/);
    }
    assert.deepEqual(wordingSupplements(cert, levels.find(l => l.cert_no !== cert).plan_doc_url), []);
  }
});

test('BOC Life F00057: a new customer must not be compared on an earlier-entry renewal price', () => {
  const cert = 'F00057-01-000-02', proof = proofs[cert];
  const at = age => premiumAnchor(proofs, cert, urls.get(cert), age, undefined, entryGroupAt(proof, age));
  assert.deepEqual([59,60,69,70,80,81,99].map(n => entryGroupAt(proof, n)), [0,1,1,2,2,2,2]);
  assert.equal(at(60).rates[0], 'HK$67,898.00');
  assert.equal(at(60).monthlyRate, 'HK$5,907.13');
  assert.equal(at(70).rates[0], 'HK$150,410.00');
  assert.equal(at(99).ageLabel, '99+');
  assert.equal(premiumAnchor(proofs, cert, urls.get(cert), 69, undefined, 2), null);
  assert.equal(flexiAt(schedules, cert, 60).laterEntryMinimum, 67898);
  assert.deepEqual(flexiAt(schedules, cert, 70).entryPrices.map(b => [b.amount,b.renewal]),
    [[75205,true],[112808,true],[150410,false]]);
  assert.equal(flexiAt(schedules, cert, 81).laterEntryMinimum, undefined);
});

test('Global Prestige: the unstarred Prime schedule is renewal only; Signature allows new applicants through 80', () => {
  for (const [cert, entry] of Object.entries(proofs).filter(([c]) => c.startsWith('F00035-'))) {
    const prime = Number(cert.split('-')[1]) <= 4;
    for (const age of [30,60,80,81,99]) for (const monthly of [true,false]) {
      const a = premiumAnchor(proofs, cert, entry.officialUrl, age, undefined, 0, monthly);
      assert.equal(a.renewalOnly, prime || age > 80);
      assert.equal(a.ageLabel, age === 99 ? '99+' : String(age));
      assert.equal(a.selection.firstCell, (monthly ? 4 : 0) + (age >= 50 ? 2 : 0));
    }
  }
});

test('Hero quotes the 70–80 new entry cohort, not a renewal rate, and preserves two different open-ended ages', () => {
  const id = 'F00040-01-000-05';
  assert.deepEqual(flexiAt(schedules, id, 70).entryPrices.map(b => [b.amount, b.renewal]),
    [[89208, true], [133812, true], [178416, false]]);
  assert.equal(flexiAt(schedules, id, 80).laterEntryMinimum, 230564);
  for (const [cert, proof] of Object.entries(proofs).filter(([c]) => c.startsWith('F00040-'))) {
    const at = (age, group, monthly = false) => premiumAnchor(proofs, cert, urls.get(cert), age, undefined, group, monthly);
    for (const [age, group] of [[40, 0], [70, 1]]) {
      assert.equal(at(age, group).selection.firstCell, 0);
      assert.equal(at(age, group, true).selection.firstCell, 2);
    }
    for (let age = 70; age <= 99; age++) {
      const rate = flexiAt(schedules, cert, age);
      assert.equal(rate.entryPrices.length, 3);
      assert.equal(entryGroupAt(proof, age), 2);
      for (const [i, band] of rate.entryPrices.entries()) {
        assert.equal(band.renewal, i < 2 || age > 80);
        assert.equal(band.amount, Number(at(age, i).rates[0].slice(3).replaceAll(',', '')));
        const open = i === 2 ? 81 : 80;
        for (const monthly of [true, false]) {
          const a = at(age, i, monthly);
          assert.equal(a.page, i+1);
          assert.equal(a.ageLabel, age < open ? String(age) : open + '+');
          if (age > open) assert.equal(a.quote, at(open, i, monthly).quote);
        }
      }
      assert.equal(rate.laterEntryMinimum, age <= 80 ? rate.entryPrices[2].amount : undefined);
    }
    assert.equal(at(69, 2), null);
    assert.equal(at(100, 2), null);
  }
});

test('MyBasic separates each payment period and entry cohort, not just a headline minimum', () => {
  const cert = 'S00020-01-000-02', proof = proofs[cert];
  const marker = (age, i, monthly = false) => premiumAnchor(proofs, cert, urls.get(cert), age, undefined, i, monthly);
  assert.equal(proof.effectiveDate, '2026-03-02');
  assert.equal(registry.standard_plans.find(p => p.cert_no === cert).effective_date_zh, '2026年12月1日');
  assert.match(standardPremiumAgeNote('S00020', 0), /15日/);
  assert.deepEqual([59,60,69,70,80,81,99].map(n => entryGroupAt(proof, n)), [0,1,1,2,2,2,2]);
  assert.equal(marker(59, 1), null);
  assert.equal(marker(69, 2, true), null);
  for (const [age, amounts] of [[30, [[2737,246]]], [60, [[11982,1078],[17973,1617]]],
    [70, [[17728,1596],[26592,2394],[35456,3192]]]]) {
    for (const [i, pair] of amounts.entries()) for (const [j, value] of pair.entries()) {
      const a = marker(age, i, Boolean(j));
      assert.equal(a.period, j ? 'monthly' : 'annual');
      assert.equal(a.page, i+1);
      assert.equal(a.rates[0], 'HK$' + value.toLocaleString('en-US') + '.00');
      assert.equal(a.selection.firstCell >= 4, j === 1);
    }
    assert.equal(lowerStandardPremium(standardAt(schedules, 'S00020', age), 'male').value, amounts.at(-1)[0]);
  }
  assert.ok(standardAt(schedules, 'S00020', 81).entryPrices.every(b => b.renewal));
  for (const sex of ['male','female']) {
    assert.ok(lowerStandardPremium(standardAt(schedules, 'S00020', 80), sex));
    assert.equal(lowerStandardPremium(standardAt(schedules, 'S00020', 81), sex), null);
  }
});

for (const [cert, entry] of Object.entries(proofs)) {
  test(cert + ': public metadata binds certificate, URL, recorded hash and every age anchor (not PDF bytes)', { skip: !publicPdfScope }, () => {
    assert.equal(urls.get(cert), entry.officialUrl);
    assert.match(entry.sha256, /^[a-f0-9]{64}$/);
    assert.equal(PDF_DOCUMENT_HASHES[entry.localUrl], entry.sha256);
    let present = 0;
    for (const [i, row] of entry.rows.entries()) {
      if (!row) continue;
      const age = i + entry.start, a = premiumAnchor(proofs, cert, entry.officialUrl, age);
      assert.ok(a, cert + ' age ' + age);
      assert.equal(a.page, row[0]);
      assert.ok(a.quote.includes(row[1]), cert + " quoted row " + age);
      assert.ok(a.rates?.length, cert + ' age ' + age);
      assert.ok(a.rates.every(r => /^(?:HK|US)\$[\d,.]+$/.test(r)));
      assert.equal(premiumAnchor(proofs, cert, entry.officialUrl, age, {[entry.localUrl]:'0'.repeat(64)}), null);
      // Compare typed first-entry amounts to the publication snapshot where
      // those snapshots expose a single directly comparable age/form.
      const amount = value => Number(value.replace(/^(?:HK|US)\$|,/g, ''));
      const values = a.rates.map(amount);
      if (!entry.nearestBirthday && !a.basicRenewalOnly) {
        if (cert.startsWith('S')) {
          const rate = standardAt(schedules, cert.slice(0,6), age);
          if (rate && !rate.formPrices && !rate.entryPrices && !a.bySmoking && values.length === 2) {
            assert.deepEqual([rate.male,rate.female], values, cert + ' snapshot ' + age);
          }
        } else {
          const rate = flexiAt(schedules, cert, age);
          if (rate && !rate.formPrices && !rate.entryPrices && !a.smokerAnchor && !a.smokerRates) {
            assert.ok(values.every(value => value >= rate.min && value <= rate.max), cert + ' snapshot ' + age);
          }
        }
      }
      present++;
    }
    assert.ok(present > 0, cert);
  });
  test(cert + ': premium anchors match reviewed bytes, registry, quote and displayed rate', { skip: requiresPrivatePdf }, async () => {
    const bytes = readFileSync('public' + entry.localUrl);
    assert.equal(urls.get(cert), entry.officialUrl);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), entry.sha256);
    const task = getDocument({ data: new Uint8Array(bytes), useSystemFonts: true, verbosity: 0 });
    try {
      const pdf = await task.promise, pages = new Map(), positions = new Map();
      for (const [index, row] of entry.rows.entries()) {
        if (!row) continue;
        const age = index + entry.start;
        const a = premiumAnchor(proofs, cert, entry.officialUrl, age);
        assert.ok(a, 'age ' + age);
        if (!pages.has(a.page)) {
          const page = await pdf.getPage(a.page);
          const layout = (await visiblePdfText(pdf, page)).items.filter(x => 'str' in x);
          positions.set(a.page, layout);
          pages.set(a.page, layout.map(x => x.str));
        }
        const runs = pages.get(a.page);
        const match = findQuoteHighlights(runs, a.quote, a.selection, positions.get(a.page));
        assert.equal(match.status, 'matched', cert+' age ' + age);
        if (entry.format === 'attained-annual-monthly') {
          const printed = match.spans.flatMap(({ start, end }) => runs.slice(start.run, end.run + 1).map((v, i) =>
            v.slice(i === 0 ? start.offset : 0, i + start.run === end.run ? end.offset : undefined)
          )).join("").replace(/\s/g, "");
          const label = age === 0 ? "15日" : String(age) + (age > 80 ? "*" : "");
          assert.equal(printed, label + a.rates[0].slice(3) + a.monthlyRate.slice(3), cert + " age " + age);
          assert.equal(a.renewalOnly, age > 80);
          assert.equal(a.effectiveDate, null);
          assert.equal(a.page, 1 + Math.floor(age / (cert.startsWith("S") ? 46 : 44)));
        }
        if (entry.format === 'nearest-triples-age-last') {
          const selected = match.spans.map(({start,end}) => runs[start.run].slice(start.offset, end.offset));
          const label = String(age) + (age === 121 ? '+*' : age > 81 ? '*' : '');
          assert.deepEqual(selected, [a.rates[0].slice(3), label]);
          assert.equal(a.renewalOnly, age > 81);
          assert.equal(a.selection.firstCell, Math.floor(age / 51) * 2);
        }
        if (entry.format === 'annual-triples-age-last') {
          const selected = match.spans.map(({start,end}) => runs[start.run].slice(start.offset, end.offset));
          assert.deepEqual(selected, [a.rates[0].slice(3), String(age) + (age > 80 ? '*' : '')]);
          assert.equal(a.selection.firstCell, Math.floor(age / 51) * 2);
        }
        if (entry.format === 'monthly-pairs-age-last') {
          const selected = match.spans.map(({start,end}) => runs[start.run].slice(start.offset, end.offset));
          assert.deepEqual(selected, [a.rates[0].slice(3), String(age) + (age === 120 ? '+*' : age >= 81 ? '*' : '')]);
          assert.equal(a.selection.firstCell, Math.floor(age / 51) * 2);
        }
        if (entry.format === 'aia-renewal') {
          const selected = match.spans.map(({start,end}) => runs[start.run].slice(start.offset, end.offset));
          assert.equal(selected.length, 2);
          assert.equal(parseInt(selected[1]), age);
          assert.equal(a.rates[0].slice(3), selected[0]);
          assert.equal(a.selection.firstCell, age < 50 ? 0 : 2);
        }
        if (entry.format.startsWith('next-birthday-pru-')) {
          const printed = match.spans.flatMap(({ start, end }) => runs.slice(start.run, end.run + 1).map((v, i) =>
            v.slice(i === 0 ? start.offset : 0, i + start.run === end.run ? end.offset : undefined)
          )).join('').replace(/\s/g, '');
          const label = String(age + 1) + (age === 120 ? '+' : '') + (age > 80 ? '*' : '');
          const v = a.rates.map(price => price.slice(3));
          const expected = entry.format.endsWith('-forms') ? [v[0], v[2], v[1], v[3], label]
            : entry.format.endsWith('-region') ? [v[0], label]
            : age < 51 || age >= 102 ? [v[0], label, v[1]] : [label, v[0], v[1]];
          assert.equal(printed, expected.join(''), cert + ' printed age/price order ' + age);
          assert.equal(a.renewalOnly, age > 80);
          assert.equal(v.length, entry.format.endsWith('-forms') ? 4 : entry.format.endsWith('-region') ? 1 : 2);
        } else if (a.bySex) {
          const p = registry.standard_plans.find(x => x.cert_no === cert) ?? registry.flexi_products.flatMap(x => x.levels).find(x => x.cert_no === cert);
          // FWD indexes by attained age but the printed heading is age next birthday.
          if (entry.format === 'next-birthday-sex') {
            assert.equal(a.ageLabel, String(age + 1));
            const selected = match.spans.map(({start,end}) => runs[start.run].slice(start.offset, end.offset));
            assert.ok(selected.includes(a.ageLabel + (age > 80 ? '*' : '')), cert + ' printed age for ' + age);
            for (const price of a.rates) assert.ok(selected.includes(price.slice(3)), cert + ' price for ' + age);
          } else assert.equal(parseInt(a.ageLabel), age);
          assert.equal(a.rates.length, 2);
          if (p.status === 'withdrawn') {
            assert.equal(cert.startsWith('S') ? schedules.standard[p.cert_base] : schedules.flexi[cert], undefined);
            continue;
          }
        }
        if (entry.format === 'two-ages-one-rate') {
          const selected = match.spans.map(({start,end}) => runs[start.run].slice(start.offset, end.offset));
          assert.equal(selected.length, 2);
          assert.equal(parseInt(selected[0]), age);
          assert.equal(a.rates[0].slice(3), selected[1]);
        }
        assert.ok(a.rates?.length, 'expected a typed, validated rate for ' + cert + ' age ' + age);
        const numeric = s => Number(s.replace(/^(?:HK|US)\$|,/g, ''));
        const prices = a.rates.map(numeric);
        if (a.smokerAnchor) prices.push(...a.smokerAnchor.rates.map(numeric));
        // Without a birthday, attained age can correspond to either of two
        // tariff ages. Don't silently extrapolate beyond the final printed age.
        if (entry.nearestBirthday) {
          const next = premiumAnchor(proofs, cert, entry.officialUrl, age + 1);
          const standard = cert.startsWith('S');
          const actual = standard ? standardAt(schedules, cert.split('-')[0], age) : flexiAt(schedules, cert, age);
          if (!next) {
            assert.equal(actual, null, cert + ' age ' + age);
            continue;
          }
          if (standard) {
            for (const [i, sex] of ['male','female'].entries()) {
              const lo = Math.min(prices[i], numeric(next.rates[i]));
              const hi = Math.max(prices[i], numeric(next.rates[i]));
              assert.deepEqual(actual[sex], lo === hi ? lo : [lo, hi], cert + ' age ' + age + ' ' + sex);
            }
            continue;
          }
          prices.push(...next.rates.map(numeric));
        }
        if (cert.startsWith('S')) {
          const rate = standardAt(schedules, cert.split('-')[0], age);
          if (entry.format === 'entry-forms-age-last' || entry.format === 'entry-sex-annual-monthly') {
            assert.equal(rate.formPrices.length, entryGroupAt(entry, age) + 1);
            const current = rate.formPrices.find(b => !b.renewal);
            assert.equal(current === undefined, age > 80);
            for (const [i, band] of rate.formPrices.entries()) {
              const marker = premiumAnchor(proofs, cert, entry.officialUrl, age, undefined, i);
              if (entry.format === 'entry-sex-annual-monthly') {
                assert.equal(marker.page, i ? 3 : age < 47 ? 1 : 2);
                assert.equal(marker.bySex, true);
                assert.equal(marker.monthlyRates.length, 2);
              } else assert.equal(marker.page, i ? i + 2 : 1 + Math.floor(age / 51));
              const amounts = marker.rates.map(v => Number(v.slice(3).replaceAll(',', '')));
              assert.deepEqual(band.amounts, amounts);
              assert.equal(band.renewal, age > band.end);
            }
            for (const [index, sex] of ['male','female'].entries()) {
              const costs = rate.formPrices.map(b => b.amounts[index]);
              assert.deepEqual(rate[sex], current ? current.amounts[index] : [Math.min(...costs), Math.max(...costs)]);
            }
          } else if (entry.format === 'entry-pairs-age-last') {
            assert.equal(rate.entryPrices.length, entryGroupAt(entry, age) + 1);
            for (const [i, band] of rate.entryPrices.entries()) {
              assert.equal(age > band.end, band.renewal);
              for (const month of [false, true]) {
                const marker = premiumAnchor(proofs, cert, entry.officialUrl, age, undefined, i, month);
                if (!pages.has(marker.page)) {
                  const layout = (await visiblePdfText(pdf, await pdf.getPage(marker.page))).items.filter(x => 'str' in x);
                  positions.set(marker.page, layout);
                  pages.set(marker.page, layout.map(x => x.str));
                }
                const runs = pages.get(marker.page);
                const found = findQuoteHighlights(runs, marker.quote, marker.selection, positions.get(marker.page));
                assert.equal(found.status, 'matched');
                const selected = found.spans.map(({start,end}) => runs[start.run].slice(start.offset, end.offset));
                assert.deepEqual(selected, [marker.rates[0].slice(3), String(age)+(band.renewal?'*':'')]);
                if (!month) assert.equal(band.amount, Number(selected[0].replaceAll(',', '')));
              }
            }
            const expected = rate.renewalOnly ? [rate.entryPrices[0].amount, rate.entryPrices.at(-1).amount] :
              rate.entryPrices.find(b => !b.renewal).amount;
            assert.deepEqual([rate.male, rate.female], [expected, expected]);
          } else if (a.bySmoking) {
            // The two summary workbooks both use the same non-smoker price.
            assert.deepEqual([rate.male, rate.female], [prices[0], prices[0]]);
            assert.equal(prices.length, age < 18 ? 1 : 2);
            assert.deepEqual(rate.smokingRates, { nonSmoker: prices[0], smoker: prices[1] ?? null });
          } else if (entry.format === 'two-ages-one-rate' || entry.format === 'attained-annual-monthly') {
            // One unisex tariff per age; both standard workbooks must match it.
            assert.equal(prices.length, 1);
            assert.deepEqual([rate.male, rate.female], [prices[0], prices[0]]);
          } else assert.deepEqual([rate.male, rate.female], prices.slice(0, 2));
        } else {
          const rate = flexiAt(schedules, cert, age);
          if (cert.startsWith('F00013-')) {
            // Renewal-only basic premiums remain visible on their own in
            // the source drawer, but never determine the new rider range.
            assert.equal(a.basicRenewalOnly, true);
            assert.equal(prices.length, 4);
            prices.splice(0, 2);
          }
          if (a.period === 'monthly') assert.equal(rate.period, 'monthly');
          if (a.riderAnchor) prices.push(...a.riderAnchor.rates.map(s => Number(s.slice(3).replaceAll(',', ''))));
          if (rate.formPrices) {
            assert.deepEqual(rate.formPrices[0].amounts, prices);
            const current = rate.formPrices.find(b => !b.renewal);
            assert.equal(current == null, !!entry.renewalOnly || age > 80);
            assert.equal(rate.laterEntryMinimum, current && Math.min(...current.amounts));
          }
          if (a.smokerRates) prices.push(...a.smokerRates.map(s => Number(s.replace(/^(?:HK|US)\$|,/g, ''))));
          for (const [i, band] of entryGroups(entry).entries()) {
            if (age < band.start) continue;
            const older = premiumAnchor(proofs, cert, entry.officialUrl, age, undefined, i+1);
            if (entry.format === 'entry-pairs-age-last') {
              assert.equal(older.page, i + 2);
              const month = premiumAnchor(proofs, cert, entry.officialUrl, age, undefined, i+1, true);
              assert.equal(month.period, 'monthly');
              assert.equal(month.page, older.page);
              assert.equal(month.selection.firstCell, older.selection.firstCell + older.quote.split(/\s+/).length / 2);
            } else if (entry.format === 'entry-forms-age-last') {
              const start = entry.rows.length === 100 ? i + 3 : i * 2 + 4;
              assert.equal(older.page, start + Math.floor((age - band.start) / 51));
            } else if (entry.format === 'entry-sex-annual-monthly') {
              const onFourth = /^F00036-(?:01|0[3478])/.test(cert) && (cert.startsWith('F00036-01-') || age >= 84);
              assert.equal(older.page, cert.startsWith('F00044-') ? (age < 98 ? 4 : 5) : onFourth ? 4 : 3);
              assert.equal(older.monthlyRates.length, 2);
            } else if (entry.format === 'entry-age-annual-monthly') assert.equal(older.page, age < band.start + 26 ? 1 : 2);
            else assert.equal(older.page, entry.format === 'annual-semiannual-pairs' ? 3 :
              entry.format === 'age-annual-semiannual-quarterly-monthly' ? 4 : 5);
            if (!pages.has(older.page)) {
              const page = await pdf.getPage(older.page);
              const layout = (await visiblePdfText(pdf, page)).items.filter(x => 'str' in x);
              positions.set(older.page, layout);
              pages.set(older.page, layout.map(x => x.str));
            }
            assert.equal(findQuoteHighlights(pages.get(older.page), older.quote, older.selection).status, 'matched');
            const later = older.rates.map(s => Number(s.replace(/^(?:HK|US)\$|,/g, '')));
            if (rate.formPrices) {
              assert.deepEqual(rate.formPrices[i+1].amounts, later);
              assert.equal(rate.formPrices[i+1].renewal, !!entry.renewalOnly || age > band.lastEntry);
            } else if (rate.entryPrices) {
              assert.equal(rate.entryPrices[i+1].amount, later[0]);
              if (age <= band.lastEntry) assert.equal(rate.laterEntryMinimum, later[0]);
            } else assert.equal(rate.laterEntryMinimum, Math.min(...later));
            prices.push(...later);
          }
          assert.deepEqual([rate.currency, rate.min, rate.max],
            [entry.currency, Math.min(...prices), Math.max(...prices)], 'age ' + age);
        }
      }
    } finally { await task.destroy(); }
  });
}

test('unreviewed certificate, source, age or document hash cannot highlight', () => {
  const cert = 'S00013-01-000-02', entry = proofs[cert];
  assert.equal(premiumAnchor(proofs, 'S00014', entry.officialUrl, 30), null);
  assert.equal(premiumAnchor(undefined, cert, entry.officialUrl, 30), null);
  assert.equal(premiumAnchor(proofs, cert, 'https://example.com/other.pdf', 30), null);
  assert.equal(premiumAnchor(proofs, cert, entry.officialUrl, 30, { [entry.localUrl]: '0'.repeat(64) }), null);
  for (const age of [-1, 100, 1.5, NaN]) assert.equal(premiumAnchor(proofs, cert, entry.officialUrl, age), null);
});

test('Allianz Ultra: the optional medical cap is per illness/injury, not an increase to the whole annual limit', () => {
  const levels = registry.flexi_products.find(p => p.cert_base === 'F00033').levels;
  assert.equal(levels.length, 4);
  const age30 = {
    '01-000': ['HK$4,872', 'HK$6,588'], '01-001': ['HK$6,336', 'HK$8,568'],
    '02-000': ['HK$6,924', 'HK$9,444'], '02-001': ['HK$9,012', 'HK$12,288'],
  };
  for (const { cert_no: cert, plan_doc_url, premium_doc_url, status } of levels) {
    const wording = wordingAnchor(cert, plan_doc_url);
    assert.equal(status, 'withdrawn');
    assert.equal(wording.page, 25);
    const silver = cert.startsWith('F00033-01-');
    assert.ok(wording.quote.includes(silver ? '每保單年度$500,000' : '每保單年度$1,000,000'));
    if (cert.includes('-001-')) {
      assert.equal(wording.selection.length, 2);
      assert.ok(wording.selection[1].endsWith(silver ? '每傷病每保單年度$200,000' : '每傷病每保單年度$400,000'));
      assert.match(wording.caption, /80%/);
    } else {
      assert.equal(wording.selection, undefined);
      assert.match(wording.caption, /不含附加/);
    }
    assert.equal(schedules.flexi[cert], undefined);
    assert.deepEqual(premiumAnchor(proofs, cert, premium_doc_url, 30).rates, age30[cert.slice(7, 13)]);
  }
});

test('Allianz Ultra historic schedules: monthly amounts come from the monthly PDF rows, not the annual table', () => {
  const samples = {
    '01-000': [[406,549], [1399,1408]], '01-001': [[528,714], [1819,1831]],
    '02-000': [[577,787], [2031,2044]], '02-001': [[751,1024], [2641,2658]],
  };
  const levels = registry.flexi_products.find(p => p.cert_base === 'F00033').levels;
  for (const { cert_no: cert, premium_doc_url: url, plan_doc_url } of levels) {
    const entry = proofs[cert];
    const monthly = age => premiumAnchor(proofs, cert, url, age, undefined, false, true);
    for (const [i, age] of [30,60].entries()) {
      const anchor = monthly(age);
      assert.equal(anchor.period, 'monthly');
      assert.equal(anchor.page, i + 4);
      assert.deepEqual(anchor.rates, samples[cert.slice(7,13)][i].map(v => 'HK$' + v.toLocaleString('en-US')));
    }
    for (let age = 0; age < 100; age++) {
      const anchor = monthly(age);
      assert.equal(anchor.ageLabel, String(age));
      assert.match(anchor.scope, /歷史.*並非現行續保費/);
      assert.equal(anchor.sha256, entry.sha256);
      assert.equal(anchor.officialUrl, url);
      assert.ok(anchor.page >= 4 && anchor.page <= 6);
    }
    assert.equal(monthly(100), null);
    assert.equal(premiumAnchor(proofs, cert, plan_doc_url, 30, undefined, false, true), null);
    const clauses = wordingClauses(cert, plan_doc_url);
    const added = cert.includes('-001-');
    assert.equal(clauses.length, added ? 20 : 14);
    assert.match(clauses.find(c => c.label === '病房級別').quote, /不設醫院病房級別選擇的限制/);
    assert.match(clauses.find(c => c.label === '亞洲以外').quote, /根據標準計劃條款及保障/);
    assert.match(clauses.find(c => c.label === '成像檢測及癌症').quote,
      cert.startsWith('F00033-01') ? /20,000設20%共同保險/ : /25,000設10%共同保險/);
    const overseas = clauses.find(c => c.label === '附加醫療境外限制');
    if (added) assert.match(overseas.quote, /意外或急症直接引致且經註冊醫生證明/);
    else assert.equal(overseas, undefined);
  }
});

test('A seven-digit child tariff needs a verified adjacent row, but only the target age is marked', () => {
  const cert = 'F00033-01-000-02';
  const entry = proofs[cert];
  const get = value => premiumAnchor({[cert]:value}, cert, entry.officialUrl, 0, undefined, false, true);
  const marker = get(entry);
  assert.deepEqual(marker.rates, ['HK$838', 'HK$737']);
  const cells = marker.quote.split(' ');
  assert.equal(cells.length, 6);
  assert.deepEqual(cells.slice(0,3), ['0','838','737']);
  assert.deepEqual(marker.selection, { firstCell: 0, cellCount: 3 });
  const hit = findQuoteHighlights(cells, marker.quote, marker.selection);
  assert.equal(hit.status, 'matched');
  assert.deepEqual(hit.spans.map(s => s.start.run), [0,1,2]);
  assert.equal(findQuoteHighlights(cells, '0 838 737').status, 'no-quote');
  assert.notEqual(findQuoteHighlights([...cells, ...cells], marker.quote, marker.selection).status, 'matched');
  for (const row of [[5, '1 729 637'], [4, '2 729 637'], [4, '1 729'], null]) {
    const stale = structuredClone(entry);
    stale.monthly.rows[1] = row;
    assert.equal(get(stale), null);
  }
});

test('Allianz S00030 retains the archived tariff and its actual limits, not a current quote', () => {
  const cert = 'S00030-01-000-02';
  const { premium_doc_url: tariff, plan_doc_url: policy } = registry.standard_plans.find(p => p.cert_no === cert);
  const marker = wordingAnchor(cert, policy);
  assert.equal(marker.page, 18);
  assert.match(marker.quote, /\(a\).\(l\)的每年保障限額每保單年度\$420,000/);
  const clauses = wordingClauses(cert, policy);
  const row = key => clauses.find(r => r.label === key).quote;
  assert.equal(clauses.length, 25);
  assert.match(row('成像及癌症治療'), /20,000設30%共同保險.*80,000/);
  assert.match(row('精神科適用條件'), /香港境内住院/);
  assert.match(row('停止註冊後續保'), /仍獲.*授權.*產品提供者時.*自動續保/);
  assert.match(row('牙科例外'), /意外.*住院期間.*不屬此項/);
  for (const [age, annual, monthly] of [[30,['2,292','2,976'],['191','248']],[60,['7,440','7,620'],['620','635']]]) {
    for (const monthlyView of [false,true]) {
      const anchor = premiumAnchor(proofs, cert, tariff, age, undefined, false, monthlyView);
      assert.equal(anchor.page, (age === 30 ? 1 : 2) + (monthlyView ? 3 : 0));
      assert.deepEqual(anchor.rates, (monthlyView ? monthly : annual).map(x => 'HK$' + x));
      assert.match(anchor.scope, /歷史/);
      assert.equal(anchor.period, monthlyView ? 'monthly' : 'annual');
    }
  }
  assert.equal(premiumAnchor(proofs, cert, policy, 30, undefined, false, true), null);
});

test("Asia Insurance: paired premium panels use the printed period, age and sex, never annual / 12", () => {
  for (const [cert, amounts] of Object.entries({
    "S00027-01-000-02": [[2153,2921,194,263], [8099,8253,729,743]],
    "F00038-01-000-02": [[8046,10689,724,962], [25962,24023,2337,2162]],
    "F00038-02-000-02": [[12671,16832,1140,1515], [40362,37348,3633,3361]],
    "F00061-01-000-01": [[6314,8396,569,756], [22567,22885,2031,2060]],
    "F00061-01-001-01": [[7792,9339,702,841], [29557,26257,2661,2364]],
    "F00061-02-000-01": [[3587,5144,323,464], [17573,15539,1582,1399]],
    "F00061-02-001-01": [[4543,6518,410,587], [21366,18888,1923,1701]],
    "F00061-02-002-01": [[4267,6123,384,551], [20274,17923,1825,1613]],
  })) {
    const url = urls.get(cert);
    const get = (age, monthly) => premiumAnchor(proofs, cert, url, age, undefined, false, monthly);
    for (let age = 0; age < 100; age++) {
      for (const monthly of [false, true]) {
        const row = get(age, monthly);
        assert.equal(row.ageLabel, String(age));
        assert.equal(row.page, monthly ? 2 : 1);
        assert.equal(row.period, monthly ? "monthly" : "annual");
        assert.equal(row.renewalOnly, age > 80);
        assert.equal(row.rates.length, 2);
        if (age === 30 || age === 60) {
          const numbers = amounts[age === 30 ? 0 : 1];
          // iCare prints cents, the other two schedules show whole dollars.
          const minimumFractionDigits = cert.startsWith("F00061") ? 2 : 0;
          assert.deepEqual(row.rates, numbers.slice(monthly ? 2 : 0, monthly ? 4 : 2)
            .map(v => "HK$" + v.toLocaleString('en-US', { minimumFractionDigits })));
        }
      }
    }
    assert.equal(get(100, true), null);
  }
  const cert = "S00027-01-000-02";
  const get = value => premiumAnchor({[cert]:value}, cert, urls.get(cert), 0, undefined, false, true);
  const marker = get(proofs[cert]);
  assert.equal(marker.quote, '0 286 237 50 405 538');
  const hit = findQuoteHighlights(marker.quote.split(' '), marker.quote, marker.selection);
  assert.equal(hit.status, "matched");
  assert.deepEqual(hit.spans.map(span => span.start.run), [0,1,2]);
  for (const split of [-1,0,2.5,100]) {
    const stale = structuredClone(proofs[cert]);
    stale.monthly.rightFrom = split;
    assert.equal(get(stale), null);
  }
  for (const bad of [[1, '50 405 538'], [2, '1 286 237'], [2, '50 405'], null]) {
    const stale = structuredClone(proofs[cert]);
    stale.monthly.rows[50] = bad;
    assert.equal(get(stale), null);
  }
});

test("Asia Insurance: issuer supplements are on their own pages, not appended to government wording", () => {
  for (const plan of [...registry.standard_plans, ...registry.flexi_products.flatMap(p => p.levels)]
    .filter(p => /^(S00027|F00038)-/.test(p.cert_no))) {
    const {cert_no: cert, plan_doc_url: url} = plan;
    const notes = wordingSupplements(cert, url);
    const standard = cert.startsWith("S");
    assert.deepEqual(notes.map(d => d.page), standard ? [47,48] : [54,55]);
    assert.deepEqual(notes.map(d => d.effectiveDate), ["2022-03-01", "2023-01-01"]);
    assert.equal(notes[0].sha256, notes[1].sha256);
    assert.notEqual(notes[0].sha256, wordingAnchor(cert, url).sha256);
    assert.match(notes[0].officialUrl, /^https:\/\/www\.asiainsurance\.hk\/_files\/ugd\//);
    assert.match(notes[0].quote, /已退還予.*不得根據本條款及保障獲得支付/);
    assert.match(notes[1].quote, /公營醫院.*領有牌照的醫院/);
    assert.deepEqual(wordingSupplements(cert, url, {...PDF_DOCUMENT_HASHES, [notes[0].localUrl]:'0'.repeat(64)}), []);
    const clauses = wordingClauses(cert, url);
    assert.equal(clauses.length, standard ? 30 : 43);
    if (!standard) {
      assert.match(clauses.find(c => c.label==="二次索償").quote, /住院或日間手術.*其他保險公司/);
      assert.match(clauses.find(c => c.label==="家居護士").quote, /連續住院三/);
      assert.match(clauses.find(c => c.label==="輔助保健門檻").quote, /連續住院七.*或複雜手術/);
    }
  }
});

test('Asia Insurance: iCare monthly prices, room upgrades, extra annual limit and reset rules are plan-specific', () => {
  const levels = registry.flexi_products.find(p => p.cert_base === 'F00061').levels;
  assert.equal(levels.length, 5);
  for (const { cert_no: cert, plan_doc_url: url } of levels) {
    const smm = !cert.includes('-000-');
    const notes = wordingSupplements(cert, url);
    assert.deepEqual(notes.map(n => n.page), smm ? [57, 58] : [56, 57]);
    assert.deepEqual(notes.map(n => n.effectiveDate), ['2022-03-01', '2023-01-01']);
    const clauses = wordingClauses(cert, url);
    const byName = label => clauses.find(c => c.label === label);
    assert.equal(clauses.length, smm ? 56 : 50);
    assert.match(byName('每年保障限額').quote, cert.startsWith('F00061-01') ? /650,000/ : /500,000/);
    assert.equal(byName('無索償額外每年保障限額').page, smm ? 57 : 56);
    assert.match(byName('無索償額外每年保障限額').quote, /10%.*兩.*連續保單年度.*沒有.*支付/);
    assert.match(byName('超額退款').quote, /退還超出/);
    assert.match(byName('無索償不累加').quote, /只增加.*10%/);
    assert.match(byName('同一傷病再住院').quote, /上一次就相同傷病而住院後連續九十/);
    assert.match(byName('同一傷病再治療').quote, /先前接受的醫療服務後連續九十/);
    assert.match(byName('家居護士').quote, /連續住院七/);
    assert.match(byName('不察覺的已有病症').quote, /首三十.*第三十一/);
    assert.match(byName('指定套餐').quote, /大房.*預先批核/);
    assert.equal(Boolean(byName('附加醫療保障')), smm);
    if (!smm) continue;
    const extra = byName('附加醫療保障').quote;
    assert.match(extra, cert.includes('-002-') ? /120,000/ : /180,000/);
    assert.match(extra, cert.startsWith('F00061-01') ? /半私家房/ : /大房/);
    assert.match(extra, /20%/);
    assert.match(byName('附加醫療深切治療及手術門檻').quote, /25日/);
    assert.match(byName('升房共同保險').quote, cert.startsWith('F00061-01') ? /^半私家房.*50%.*87\.5%/ : /^大房.*50%.*75%.*87\.5%/);
  }
});

test('Bowtie: the * on the monthly age column means renewal only for all 15 certificates', () => {
  let checked = 0;
  for (const base of ['S00023', 'F00031', 'F00060']) {
    const proofs = read(folder + base + '.json');
    for (const cert of Object.keys(proofs)) {
      for (const age of [80, 81, base === 'S00023' ? 99 : 120]) {
        const marker = premiumAnchor(proofs, cert, urls.get(cert), age);
        assert.equal(marker?.renewalOnly, age > 80, cert + ' @ ' + age);
        assert.equal(marker?.period, 'monthly');
        if (age === 120) assert.equal(marker.ageLabel, '120+');
      }
      checked++;
    }
  }
  assert.equal(checked, 15);
});
