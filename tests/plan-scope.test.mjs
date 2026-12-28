import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { comparableTiers, scopePlanText } from '../src/lib/plan-scope.ts';
import { extractTravelSinglePrice, flattenProductsForPriceSort } from '../src/lib/price-sorting.ts';

const { products } = JSON.parse(readFileSync(new URL('../public/data/insurance-data.json', import.meta.url)));
const get = id => products.find(product => product.id === id);
const values = (product, text, field) => {
  const tiers = comparableTiers(product);
  return tiers.map(tier => scopePlanText(text, tier, tiers, field)?.text ?? null);
};

test('BOC Home: building-only coverage is not a fourth contents plan, and mortgage discounts are not universal', () => {
  const p = get('home-boc-group-insurance');
  assert.deepEqual(comparableTiers(p).map(t => t.name), ['計劃1', '計劃2', '計劃3', '獨立樓宇']);
  const notes = values(p, p.premium_notes, 'premium-note');
  assert.ok(notes.every(s => s.includes('另議')));
  assert.ok(notes.slice(0, 3).every(s => s.includes('HOUSE') && s.includes('HK$171')));
  assert.doesNotMatch(notes[3], /HOUSE|家傭|青年卡/);
  assert.deepEqual(values(p, p.premium_notes, 'premium'), [null, null, null, null]);
  assert.deepEqual(values(p, '計劃1、2、9：共用折扣。', 'premium-note'), [null, null, null, null]);
  assert.deepEqual(values(p, '計劃1、2、3：限定。另有減免。', 'premium-note'), [null, null, null, null]);
  assert.deepEqual(values(p, p.coverage.find(c => c.item === '家居財物').limit).map(Boolean), [true,true,true,false]);
  assert.deepEqual(values(p, p.coverage.find(c => c.item === '單獨投保樓宇：法律責任').limit).map(Boolean), [false,false,false,true]);
  assert.equal(p.premium_sample.rows.length, 30);
  assert.equal(p.premium_sample.rows.filter(r => r.tier === '獨立樓宇').length, 9);
});

test('same-name VHIS policies are matched by both registered name and certificate, not name alone', () => {
  const p = get('medical-axa');
  const tiers = comparableTiers(p);
  assert.equal(tiers.length, 6);
  const standard = 'AXA安盛守慧醫療保障';
  const only = (text, field) => tiers.filter(t => scopePlanText(text, t, tiers, field)).map(t => t.code);
  assert.deepEqual(only(standard + '：每年 HK$1'), []);
  assert.deepEqual(only(standard + ' S00038：每年 HK$1'), []);
  assert.deepEqual(only(standard + ' S00033：每年 HK$1'), ['S00033']);
  assert.deepEqual(only('真智安心醫療保障 F00018：只供附加契約', 'term'), ['F00018']);
  for (const row of p.coverage) {
    const code = row.limit.match(/([SF]\d{5})：/u)?.[1];
    assert.ok(code);
    assert.deepEqual(only(row.limit), [code], row.item);
  }
  const notes = values(p, p.premium_notes, 'premium');
  for (const [i, t] of tiers.entries()) {
    if (t.code.startsWith('F')) assert.match(notes[i], /附加契約未計基本保單保費/);
    else assert.match(notes[i], /81至99歲費率只限續保/);
  }
});

test('each ordered plan amount keeps its own age bands and shared condition', () => {
  const p = get('travel-fwd');
  assert.deepEqual(comparableTiers(p).map(tier => tier.name), ['經濟計劃','特選計劃','頭等計劃']);
  const medical = values(p, p.coverage[0].limit);
  const cap = "；適用條件:每人每次旅程,首次受傷或患病起180天內、返港前的合理慣常及醫療所需費用。病房及膳食每日HK$3,000,未能提供醫院收費明細時,合資格住院總費用連房膳每日上限HK$10,000";
  assert.deepEqual(medical, [
    '60日至70歲HK$500,000,71至80歲HK$250,000' + cap,
    '60日至70歲HK$1,000,000,71至80歲HK$500,000' + cap,
    '60日至70歲HK$1,500,000,71至80歲HK$750,000' + cap,
  ]);
  const compact = '經濟／特選／頭等：60日至70歲 HK$500,000／1,000,000／1,500,000；71至80歲 HK$250,000／500,000／750,000；住院房間及膳食每日HK$3,000';
  assert.deepEqual(values(p, compact), [
    '60日至70歲 HK$500,000；71至80歲 HK$250,000；住院房間及膳食每日HK$3,000',
    '60日至70歲 HK$1,000,000；71至80歲 HK$500,000；住院房間及膳食每日HK$3,000',
    '60日至70歲 HK$1,500,000；71至80歲 HK$750,000；住院房間及膳食每日HK$3,000',
  ]);
  assert.deepEqual(values(p, '經濟／特選／頭等：HK$100／200'), [null,null,null]);
  assert.deepEqual(values(p, '經濟HK$3,000（每日HK$300）；特選／頭等HK$5,000（每日HK$500）；適用住院或意外強制隔離條件'), [
    'HK$3,000(每日HK$300)；適用住院或意外強制隔離條件', 'HK$5,000(每日HK$500)；適用住院或意外強制隔離條件', 'HK$5,000(每日HK$500)；適用住院或意外強制隔離條件',
  ]);
  const tiers = comparableTiers(p);
  assert.deepEqual(scopePlanText('所有計劃：實際費用；受保單緊急支援條件限制', tiers[0], tiers), {
    kind:'shared', text:'所有計劃:實際費用；受保單緊急支援條件限制',
  });
});

test('premium examples stay with the named plan, and preserve basis and age qualifications', () => {
  const blue = get('travel-blue-cross');
  const offers = flattenProductsForPriceSort([blue], { categoryId:'travel',trip:'single' }).filter(row=>row.numericPrice !== null);
  assert.deepEqual(offers.map(row => [row.tier?.name,row.numericPrice,row.priceBasis]), [
    ['尊尚計劃',462,'7 日旅程'], ['智選計劃',248,'7 日旅程'], ['郵輪計劃（單次及全年）',580,'7 日旅程'],
  ]);
  const fees = values(blue, blue.premium_range, 'premium');
  assert.match(fees[0], /單次7日個人參考保費.*HK\$462/);
  assert.doesNotMatch(fees[0], /248/);
  assert.match(values(blue, blue.coverage[0].limit)[1], /HK\$600,000.*超過70歲.*50%.*180日後/);
  const named = get('travel-generali');
  assert.deepEqual(flattenProductsForPriceSort([named],{categoryId:'travel',trip:'annual'}).map(row=>row.numericPrice), [1680,2580,3780]);
  const withoutTierPrices = { ...blue, premium_range:'單次旅程每日約 HK$50 起' };
  assert.equal(extractTravelSinglePrice(withoutTierPrices, comparableTiers(blue)[0]).numericPrice, null);
  assert.equal(extractTravelSinglePrice(withoutTierPrices).numericPrice, 50);
});

test('keep restrictions in labelled paragraphs without leaking amounts into another plan', () => {
  const helper = get('domestic-helper-axa');
  for (const limit of values(helper, helper.coverage.find(c => c.item.includes('補聘')).limit)) {
    assert.match(limit, /超過2年.*第三次.*HK\$1,000.*首3個月/);
  }
  const motor = get('motor-axa');
  assert.deepEqual(values(motor, '第三者責任保險：不適用；綜合保險：服務費。須自付20%。'), ['不適用','服務費。須自付20%']);
  assert.deepEqual(values(motor, '第三者責任保險：HK$100。綜合保險：HK$500。HK$60。'), ['HK$100','HK$500']);
  assert.deepEqual(values(motor, '第三者責任保險：年繳 HK$100。另有 HK$300。','premium'), ['年繳 HK$100',null]);
});

test('other tiers, channels and options are never a selected tier fallback', () => {
  assert.deepEqual(comparableTiers(get('travel-axa')), []);
  const az = get('travel-allianz');
  assert.deepEqual(comparableTiers(az).map(tier => tier.name), ['銅計劃（只限單次）', '銀計劃（單次／全年）', '金計劃（單次／全年）']);
  assert.deepEqual(values(az, az.coverage.find(x => x.item.includes('CFUR')).limit).map(t => t.split('；')[0]), ['不適用', '不適用', 'HK$20,000']);
  const pet = get('pet-fwd');
  const tiers = comparableTiers(pet);
  assert.deepEqual(values(pet, '計劃1不適用，計劃2及3每年分別HK$250及HK$400'), ['不適用',null,null]);
  assert.equal(scopePlanText('產品保費 HK$580 起',tiers[0],tiers,'premium'),null);
  assert.equal(comparableTiers(get('travel-starr')).some(tier=>tier.name.includes('Bupa')), false);
});

test('abbreviated B and C amounts belong to their own MSIG columns', () => {
  const product = get('travel-msig');
  assert.deepEqual(values(product, '計劃A HK$3,000／B HK$2,000／C HK$500'), [
    'HK$3,000', 'HK$2,000', 'HK$500',
  ]);
});

test('conditions inside one plan stay in that plan even when separated by semicolons or slashes', () => {
  const product = get('domestic-helper-msig');
  const [basic, standard, enhanced] = values(product, product.coverage[2].limit);
  assert.equal(basic, null);
  assert.match(standard, /25,000.*15,000.*包括日間手術/);
  assert.doesNotMatch(standard, /HK\$30,000|HK\$20,000/);
  assert.match(enhanced, /30,000.*20,000.*包括日間手術/);
  assert.doesNotMatch(enhanced, /HK\$25,000|HK\$15,000/);
});

test('MSIG iHelper assigns both policy periods to the published premium for each plan', () => {
  const product = get('domestic-helper-msig');
  const tiers = comparableTiers(product);
  const base = tiers.map(tier => scopePlanText(product.premium_range, tier, tiers, 'premium')?.text);
  assert.deepEqual(base, [
    '1年 HK$380/2年 HK$688(未包括保監局徵費)',
    '1年 HK$568/2年 HK$1,028(未包括保監局徵費)',
    '1年 HK$750/2年 HK$1,350(未包括保監局徵費)',
  ]);
});
test('HomeSafe and Plus keep their rates, family clauses and add-ons separate', () => {
  const p = get('home-blue-cross');
  const tiers = comparableTiers(p);
  assert.equal(tiers.length, 10);
  const ids = text => tiers.filter(t => scopePlanText(text, t, tiers, 'term')).map(t => t.name.slice(-1)).join('');
  assert.equal(ids(p.key_terms.find(s => s.includes('住戶膳食'))), '1234');
  assert.equal(ids(p.key_terms.find(s => s.includes('只接受網上投保'))), 'D');
  assert.equal(ids('家居至專寶 計劃 A、B、5：混用級別'), '');
  assert.equal(ids('家居至專寶+ 計劃 1、2、2：重複級別'), '');
  for (const tier of tiers) {
    const sample = p.premium_sample.rows.find(r => r.tier === tier.name);
    assert.ok(scopePlanText(p.premium_range, tier, tiers, 'premium').text.includes('HK$' + sample.noAge.toLocaleString('en-HK')));
    for (const claim of p.coverage) {
      assert.equal(Boolean(scopePlanText(claim.limit, tier, tiers)), claim.item.includes('+') === tier.name.includes('+'), claim.item);
    }
  }
});


test('level-term wording only applies to explicitly named terms; numeric premiums stay separate',()=>{
  const p=get('life-bowtie');
  const tiers=comparableTiers(p);
  assert.equal(tiers.length,4);
  for(const [i,tier] of tiers.entries()){
    for (const [field,rows] of [['coverage',p.coverage.map(r=>r.limit)],['term',p.key_terms],['term',p.exclusions]]){
      for(const text of rows){
        const scope=scopePlanText(text,tier,tiers,field);
        const expected=text.startsWith('所有計劃')||text.startsWith(i?'共同條款':'1年期：');
        assert.equal(Boolean(scope),expected,tier.name+' '+text);
        if(scope)assert.ok(scope.text.length>=text.slice(text.indexOf('：')+1).length-2,text);
      }
    }
    for (const bad of ['5年期、30年期','5年期、5年期','5年期、','5至20年期'])
      assert.equal(scopePlanText('共同條款（'+bad+'）：身故保障。',tier,tiers,'term'),null);
    for(const tail of ['HK$500／HK$1500','5年期：首年HK$500','不明；1年期：HK$200'])
      assert.equal(scopePlanText('共同條款（5年期、10年期）：'+tail,tier,tiers,'coverage'),null);
  }
  const sorted=flattenProductsForPriceSort([p]);
  assert.deepEqual(sorted.map(x=>x.numericPrice),[null,null,null,null]);
  assert.deepEqual(sorted.map(x=>Number(x.priceDisplay.split('HK$').at(-1))),[38,42,49,72]);
});

test('Bowtie critical illness: do not extend early or repeated cover, or substitute a marketing example', () => {
  const p = get('critical-illness-bowtie');
  const tiers = comparableTiers(p);
  assert.equal(tiers.length, 3);
  assert.deepEqual(values(p, p.coverage.find(x => x.item.startsWith('早期危疾')).limit, 'coverage')
    .map(Boolean), [false, false, true]);
  const conversion = p.key_terms.find(x => x.startsWith('共同條款') && x.includes('86歲'));
  assert.deepEqual(values(p, conversion, 'term').map(Boolean), [false, true, true]);
  const samples = p.premium_sample.rows;
  assert.equal(samples.length, 12);
  for (const [i, tier] of tiers.entries()) {
    const rows = samples.filter(x => x.tier === tier.fullName);
    assert.equal(rows.length, 4);
    const prices = values(p, p.premium_range, 'premium');
    assert.ok(prices[i].endsWith('HK$' + rows[0].age30));
    for (const age of [30, 60]) {
      const anchor = p.citations.find(x => x.document.includes('標準月供表') &&
        x.claim_summary.startsWith(tier.fullName.split('（')[0] + '：') &&
        x.quote.startsWith(age + ' '));
      assert.deepEqual(anchor.quote.replaceAll(',', '').split(/\s+/).slice(1).map(Number), rows.map(x => x['age' + age]));
    }
  }
  assert.ok(!p.premium_range.includes('187') && !p.premium_range.includes('211'));
});

test("共同條款: every explicitly shared clause stays complete and limited to its named tiers", () => {
  for (const product of products) {
    const id = product.id;
    const tiers = comparableTiers(product);
    const normalize = value => value.normalize("NFKC").replace(/[，。,:：\s]/g, "");
    let verified = 0;
    for (const field of ["coverage", "key_terms", "exclusions"]) {
      for (const row of product[field] ?? []) {
        const claim = row.limit ?? row;
        if (!claim.startsWith("共同條款（")) continue;
        const [names, ...terms] = claim.slice("共同條款（".length).split("）：");
        const scoped = tiers.map(tier => [tier.name, scopePlanText(claim, tier, tiers, field === "coverage" ? "coverage" : "term")]);
        const shown = scoped.filter(([, result]) => result);
        const expected = names.split("、");
        // Some level names include a descriptive suffix omitted in the clause.
        const actual = shown.map(([name]) => expected.includes(name) ? name : name.split("（")[0]);
        assert.deepEqual(actual.sort(), expected.sort(), id + ": " + claim);
        for (const [, result] of shown) assert.equal(normalize(result.text), normalize(terms.join("）：")), claim);
        verified++;
      }
    }
    if (id === "life-chubb-life" || id === "travel-chubb") assert.ok(verified >= (id === "life-chubb-life" ? 5 : 60), id);
  }
});

test('Named plans keep material conditions in the selected summary, not just in the full-series disclosure', () => {
  const aig = get('motor-aig');
  const full = comparableTiers(aig).findIndex(t => t.name === '汽車全保');
  const rental = aig.coverage.find(c => c.item === '7天租車保障');
  for (const scoped of [values(aig, rental.limit), values(aig, aig.key_terms.find(x => x.startsWith('汽車全保：EB001')), 'term')]) {
    assert.match(scoped[full], /失竊須於發現後48小時內報警/);
    assert.match(scoped[full], /2個工作日/);
  }
  const avo = get('home-avo');
  const lostRent = values(avo, avo.coverage.find(c => c.item === '租金損失（出租業主）').limit);
  assert.deepEqual(lostRent.slice(0, 2), [null, null]);
  assert.match(lostRent[2], /不足1個月租金不保.*多名租客一般不適用.*法院判決後1個月.*租務紀錄/);
  const chubb = get('critical-illness-chubb-life');
  const coronary = values(chubb, chubb.coverage.find(c => c.item === '指定冠狀動脈手術').limit);
  assert.equal(coronary.length, 5);
  for (const condition of coronary) assert.match(condition, /首次索償醫療檢查報告.*不得錄得超過60%.*並非第二次治療時的門檻/);
});
test('Cigna Plus: ward upgrades do not include suites, and the worked claim is not universal', () => {
  const p = get('topup-cigna-plus');
  const scope = item => values(p, p.coverage.find(c => c.item === item).limit);
  const example = scope('賠償例子（非保費）');
  assert.deepEqual(example.slice(0, 2), [null, null]);
  const reimbursement = [6210, 243951, 77178, 85382, 76290, 5323].reduce((a, b) => a + b);
  assert.match(example[2], /普通房假設例子.*50,000.*42,000.*8,000.*90%/);
  assert.ok(example[2].includes('HK$' + reimbursement.toLocaleString('en-US')));
  for (const ward of scope('病房級別及升級折算')) assert.match(ward, /總統套房.*貴賓房.*豪華房.*不保/);
});

test('VHIS renewal, procedure and nursing conditions stay with a certified clause, not an amount or a new plan', () => {
  const p = get('medical-asia-insurance');
  const renewal = p.key_terms.find(s => s.startsWith('延愛 S00027：') && s.includes('81–99歲只供續保'));
  const [standard, flex, other] = values(p, renewal, 'term');
  assert.match(standard, /100歲.*81–99歲只供續保/);
  assert.deepEqual([flex, other], [null, null]);
  const first = '亞洲尚選 F00038：護理費用；輔助保健須連續住院至少7日';
  const second = '延愛 S00027：手術後治療。81至99歲只供續保';
  const pair = values(p, first + '；' + second, 'coverage');
  assert.deepEqual(pair, ['手術後治療。81至99歲只供續保', '護理費用。輔助保健須連續住院至少7日', null]);
  for (const unbound of ['HK$120,000', '每年 HK$1', '另一計劃', '計劃2限額', '外部 F99999-01-000-01']) {
    assert.equal(values(p, first + '；' + unbound, 'coverage')[1], pair[1]);
  }
  assert.deepEqual(values(p, first, 'premium'), [null, '護理費用', null]);
});
test('Avo: apply HK role and clause limits to the right household plan', () => {
  const avo = get('home-avo');
  const limits = avo.coverage.map(c => values(avo, c.limit));
  assert.match(limits[58][1], /純粹來自租約/);
  assert.match(limits[66][2], /借貸餘額.*承按人/);
  assert.match(limits[65][2], /不足.*80%/);
  for (const [idx, tier] of [[0, 0], [30, 1]]) {
    assert.match(limits[idx + 6][tier], /24小時內報警/);
    assert.match(limits[idx + 10][tier], /超過8小時.*供應商書面確認/);
    assert.match(limits[idx + 11][tier], /超過5年.*故障/);
    assert.match(limits[idx + 14][tier], /電子器材.*24小時內報警/);
    assert.match(limits[idx + 17][tier], /並非僱員補償/);
  }
  assert.equal(limits[65][1], null);
  assert.equal(limits[29][2], null);
  assert.equal(limits[47][2], null);
});

test('Every labelled Avo household limit, term and exclusion keeps the full condition and no other role receives it', () => {
  const p = get('home-avo');
  const names = comparableTiers(p).map(t => t.name);
  const normalized = s => s?.normalize('NFKC').replace(/。$/u, '') ?? null;
  for (const [field, paragraphs] of [['coverage', p.coverage.map(c => c.limit)], ['term', p.key_terms], ['term', p.exclusions]]) {
    for (const text of paragraphs) {
      const [role, ...body] = text.split('：');
      assert.ok(names.includes(role) || role === '所有計劃均適用', text);
      assert.deepEqual(values(p, text, field).map(normalized), names.map(name =>
        role === '所有計劃均適用' ? normalized(text) : role === name ? normalized(body.join('：')) : null), text);
    }
  }
  for (const other of ['租客另有保障', '租客', '租客計劃：', '自住計劃：', '']) {
    assert.equal(values(p, '出租業主計劃：只限承按人；' + other + ' HK$20,000')[2], '只限承按人');
  }
});

test('VHIS: a renewal-only directory label does not detach the certificate’s exclusions', () => {
  const p = get('medical-chow-tai-fook-life');
  const head = '「樂康保」醫療保障計劃 F00021：';
  const limit = '合資格雜費；不包括(i)訂明診斷成像';
  const rows = values(p, head + limit, 'coverage');
  assert.deepEqual(rows, [null, '合資格雜費。不包括(i)訂明診斷成像', null, null, null]);
  for (const extra of ['HK$50,000', '每次 HK$500', '不適用於 F00037-01-000-03']) {
    assert.deepEqual(values(p, head + limit + '；' + extra, 'coverage'), rows);
  }
  assert.ok(values(p, head.replace('F00021', 'F00064') + limit, 'coverage').every(v => !v));
  assert.equal(values(p, head + '年繳HK$500；HK$600', 'premium')[1], '年繳HK$500');
});

test('VHIS: a directory certificate badge keeps the discharge restriction without a second plan', () => {
  const p = get('medical-dah-sing');
  const text = p.coverage[3].limit;
  assert.match(values(p, text, 'coverage')[0], /麻醉及氧氣等.*藥物限供其後4星期/);
  assert.deepEqual(values(p, text + '；F00037：HK$50,000', 'coverage'), values(p, text, 'coverage'));
  assert.ok(values(p, text.replace('S00019：','S00018：'), 'coverage').every(v => !v));
});

test("每款明列所有計劃共用的獨立段落，揀級別後仍完整顯示", () => {
  const normalized = s => s.normalize("NFKC").toLowerCase()
    .replace(/^所有計劃均適用:/, "").replace(/[。\s;.:,]/gu, "");
  let checked = 0;
  for (const p of products) {
    const tiers = comparableTiers(p);
    if (tiers.length < 2) continue;
    for (const [rows, field] of [
      [p.coverage, "coverage"], [p.key_terms, "term"], [p.exclusions, "term"],
      [[p.premium_notes ?? ""], "premium-note"],
    ]) {
      for (const [i, row] of (rows ?? []).entries()) {
        const claim = row.limit ?? row;
        // Additional named sections can have their own exceptions that must not leak.
        if (!/^所有計劃均適用：[^：:]+$/u.test(claim)) continue;
        for (const tier of tiers) {
          const scoped = scopePlanText(claim, tier, tiers, field);
          assert.equal(normalized(scoped?.text ?? ""), normalized(claim),
            `${p.id} ${field}[${i}] ${tier.name}`);
          checked++;
        }
      }
    }
  }
  assert.ok(checked > 100);
});
