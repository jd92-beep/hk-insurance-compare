import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { comparableTiers, needsCrossTierOriginal, scopePlanText } from '../src/lib/plan-scope.ts';
const data = JSON.parse(readFileSync(new URL('../public/data/insurance-data.json', import.meta.url)));
const get = id => data.products.find(p => p.id === id);
const scoped = (product, text, field = 'coverage') => {
  const tiers = comparableTiers(product);
  return tiers.map(tier => scopePlanText(text, tier, tiers, field)?.text ?? null);
};

test('Blue Cross travel rental limitation survives in every applicable tier', () => {
  const p = get('travel-blue-cross');
  const row = p.coverage.find(c => c.item === '租車自負額');
  const values = scoped(p, row.limit);
  assert.deepEqual(values.map(v => v.match(/HK\$[\d,]+/)[0]), ['HK$10,000', 'HK$5,000', 'HK$10,000']);
  assert.ok(values.every(v => v.includes('只限合資格私家車或汽車屋') && v.includes('每程限一次')));
});

test('explicit all-plan conditions retain semicolon follow-up and exclusions', () => {
  const p = get('topup-fwd-supplementary');
  for (const [name, expected] of [
    ['住院或日間手術前後門診', '出院或手術後45日內最多10次'],
    ['緊急門診牙科治療', '不包括一般修復或假牙'],
    ['日間手術現金保障', '同日只賠限額最高一宗'],
  ]) {
    const row = p.coverage.find(c => c.item === name);
    const values = scoped(p, row.limit);
    assert.equal(values.length, 3);
    assert.ok(values.every(v => v?.includes(expected)), name);
  }
  const axa = get('topup-axa-smart-excess');
  assert.ok(scoped(axa, axa.coverage.find(c => c.item === '手術費（基本保障）').limit)
    .every(v => v?.includes('同一次住院因不同傷病接受多項手術合共最多HK$40,000')));
});

test('mixed per-plan and all-plan premium notes keep each scope distinct', () => {
  const p = get('domestic-helper-boc-group-insurance');
  const [local, select, full] = scoped(p, p.premium_notes, 'premium-note');
  for (const value of [local, select, full]) {
    assert.match(value, /未含保監局保費徵費/);
    assert.match(value, /手機銀行2026年12月11日至2027年6月6日/);
    assert.match(value, /青年卡75折/);
  }
  assert.match(local, /31天另付HK\$80/);
  assert.doesNotMatch(local, /HK\$350|HK\$600/);
  assert.match(select, /HK\$350/); assert.doesNotMatch(select, /HK\$600|31天另付/);
  assert.match(full, /HK\$600/); assert.doesNotMatch(full, /HK\$350|31天另付/);
});

test('explicit other-plan restrictions and standalone amounts do not leak', () => {
  const p = get('travel-msig');
  const values = scoped(p, '所有計劃均適用：受保障地區限制；計劃B：只限香港；HK$500。', 'term');
  assert.ok(values.every(v => v?.includes('受保障地區限制')));
  assert.ok(!values[0].includes('只限香港') && values[1].includes('只限香港') && !values[2].includes('只限香港'));
  assert.ok(values.every(v => !v.includes('HK$500')));
  const optional = scoped(p, '所有計劃均適用：共同條件；另有自選保障每年HK$500。', 'term');
  assert.ok(optional.every(v => !v?.includes('自選保障')));
  const noLeak = scoped(p, '計劃A：HK$100。只限計劃B使用。');
  assert.ok(!noLeak[0]?.includes('只限計劃B'));
});


test('AXA motor: shared waters remain visible, but the Guangdong extension is comprehensive-only', () => {
  const p = get('motor-axa');
  const original = p.key_terms[1], tiers = comparableTiers(p);
  const values = scoped(p, original, 'term');
  assert.deepEqual(tiers.map(t=>t.name), ['第三者責任保險', '綜合保險']);
  for (const value of values) {
    assert.match(value, /本地區指香港.*裝卸.*香港海域/);
    assert.equal(needsCrossTierOriginal(original, value, tiers, 'term'), false);
  }
  assert.doesNotMatch(values[0], /廣東|大橋/);
  assert.match(values[1], /廣東.*大橋.*附加保費.*第三方責任不延伸/);
  assert.ok(p.citations.some(c => c.claim_field==='key_terms[1]' && c.page===25 && /只適用於「綜合保險」/.test(c.quote)));
});

test('Dah Sing: spouse threshold stays visible; only plan A gets the unresolved ageing caveat', () => {
  const p = get('accident-dah-sing');
  const original = p.coverage.find(c => c.item === '配偶身故及永久傷殘延伸').limit;
  for (const value of scoped(p, original)) {
    assert.match(value, /100,000.*承保表須列明.*1,000,000/);
    assert.equal(needsCrossTierOriginal(original, value, comparableTiers(p), 'coverage'), false);
  }
  assert.deepEqual(scoped(p, original).map(value=>value.includes('年齡減半')), [true,false,false]);
});

test('incomplete summaries surface a separate cross-tier cue', () => {
  const examples = [
    ['domestic-helper-blue-cross', 'premium-note', p => p.premium_notes],
    // Keep the mixed prose examples as parser regression fixtures.
    ['accident-dah-sing', 'coverage', () => '所有計劃均適用：最高 HK$100,000。承保表須列明，主保障投保額須達 HK$1,000,000。計劃A遇年齡減半時，門檻按原額定減額未能確認，須向大新核實。'],
    ['motor-axa', 'term', () => '所有計劃均適用：本地區指香港，包括水路運載的香港海域。綜合保險另購的廣東／港珠澳大橋延伸不包括第三者責任。'],
  ];
  for (const [id, field, pick] of examples) {
    const p = get(id), tiers = comparableTiers(p), original = pick(p);
    for (const tier of tiers) {
      const scoped = scopePlanText(original, tier, tiers, field)?.text;
      assert.equal(needsCrossTierOriginal(original, scoped, tiers, field), true, `${id} ${tier.name}`);
    }
  }
});

test('fully preserved shared clauses do not create disclosure noise', () => {
  const p = get('topup-fwd-supplementary');
  const tiers = comparableTiers(p);
  const original = p.coverage.find(c => c.item === '住院或日間手術前後門診').limit;
  for (const tier of tiers) assert.equal(needsCrossTierOriginal(original, scopePlanText(original, tier, tiers)?.text, tiers, 'coverage'), false);
});

test('explicit qualifying restrictions survive semicolons without leaking to another tier', () => {
  const p = get('home-boc-group-insurance');
  const tiers = comparableTiers(p);
  const moving = p.coverage[5].limit;
  for (const tier of tiers.filter(t => /^計劃[123]$/.test(t.name))) {
    const value = scopePlanText(moving, tier, tiers)?.text;
    assert.match(value, /不保易腐物品及金錢/);
    assert.match(value, /自負HK\$1,000/);
    assert.match(value, /出租業主不適用/);
    assert.equal(needsCrossTierOriginal(moving, value, tiers, 'coverage'), false);
  }
  const msig = get('travel-msig');
  const texts = scoped(msig, '計劃A：HK$100；計劃B：HK$200；適用條件：須符合要求；不保現金；計劃B：另有特別限制；自負HK$500。');
  assert.match(texts[0], /不保現金/);
  assert.doesNotMatch(texts[0], /特別限制|HK\$500/);
});

test('ambiguous continuation exposes original without treating it as a tier benefit', () => {
  const p = get('travel-allianz');
  const tiers = comparableTiers(p);
  // Previously recorded mixed text remains a parser fixture after the separately cited section was split out.
  const original = '銅計劃：不適用；銀計劃：HK$20,000；金計劃：HK$40,000；適用條件：只限列明事故及時限，扣除其他來源可收回金額。若保單生效至少1天後目的地突發紅色外遊警示，出發前1週內有效並導致須取消，最高賠相應保額50%。另有不可預見原因取消或更改條款。';
  for (const tier of tiers.filter(t => /銀|金/.test(t.name))) {
    const value = scopePlanText(original, tier, tiers)?.text;
    assert.doesNotMatch(value, /另有不可預見原因/);
    assert.equal(needsCrossTierOriginal(original, value, tiers, 'coverage'), true);
  }
  const excluded = scopePlanText(original, tiers.find(t => /銅/.test(t.name)), tiers)?.text;
  assert.equal(needsCrossTierOriginal(original, excluded, tiers, 'coverage'), false);
});

test('P84 claim notification keeps both deadline and document forwarding', () => {
  const p = get('pet-dah-sing');
  const text = p.key_terms.find(t => t.includes('可能索償須盡快'));
  const tiers = comparableTiers(p);
  for (const tier of tiers) {
    const value = scopePlanText(text, tier, tiers, 'term')?.text;
    assert.match(value, /30日內書面通知/);
    assert.match(value, /法律函件等須不作回覆即時轉交/);
    assert.equal(needsCrossTierOriginal(text, value, tiers, 'term'), false);
  }
});

test('AXA Smart Start: different no-claim conditions are visible for both purchasing forms', () => {
  const p = get('topup-axa-smart-excess');
  const terms = p.key_terms.filter(t => t.includes('無索償折扣'));
  const zh = terms.find(t => t.includes('中文版另計'));
  const en = terms.find(t => t.includes('英文版資格'));
  const recovery = terms.find(t => t.includes('公司會'));
  for (const [text, rule] of [
    [zh, /15%.*真智安心.*英文版不同/],
    [en, /Smart Medimoney.*真智住院現金保障.*不能據此假設可獲折扣/],
    [recovery, /真智住院現金保障.*以往任何保單年度.*會從賠償中扣回/],
  ]) {
    const tiers = scoped(p, text, 'term');
    assert.equal(tiers.length, 2);
    for (const tier of tiers) assert.match(tier, rule);
  }
  for (const lang of ['tc', 'en']) {
    const links = p.citations.filter(c => c.url.includes('with-smm-brochure-' + lang) &&
      /無索償折扣|扣回/.test(c.claim_summary));
    assert.deepEqual(links.map(c => c.page), [5, 11]);
  }
  assert.doesNotMatch(p.premium_range, /15%/);
});

test('Bolttech extra medical keeps room caps, factors and exclusions within the correct F00078 level', () => {
  const p = get('medical-bolttech');
  const extra = p.coverage.filter(r => r.item.startsWith('額外醫療保障（F00078'));
  assert.equal(extra.length, 3);
  for (const [j, row] of extra.entries()) {
    const code = 'F00078-0' + (j + 1) + '-001-01';
    const term = p.key_terms.find(t => t.includes(code) && t.includes('額外醫療20%'));
    assert.ok(term);
    for (const [value, field] of [[row.limit, 'coverage'], [term, 'term']]) {
      const shown = scoped(p, value, field).filter(Boolean);
      assert.equal(shown.length, 1);
      const [text] = shown;
      assert.ok(text.includes(code));
      assert.match(text, [/限定普通病房/, /限定半私家病房/, /限定標準私家病房/][j]);
      assert.match(text, /高於標準私家病房此項不賠/);
      assert.deepEqual(text.match(/\d+%/g), [['20%', '50%', '25%'], ['20%', '50%'], ['20%']][j]);
      if (j !== 2) assert.match(text, /不涉個人偏好情況不套用因子/);
    }
  }
  const dialysis = p.coverage.filter(r => r.item.startsWith('門診洗腎（F00078'));
  assert.equal(dialysis.length, 6);
  for (const row of dialysis) assert.match(scoped(p, row.limit).find(Boolean), /住院洗腎另按基本\(b\)處理/);
});


test('Bowtie separates the starting dates and offsets of the three certificates', () => {
  const product = get('medical-bowtie');
  const allowances = product.coverage.filter(row => row.item.startsWith('第二索償津貼'));
  assert.equal(allowances.length, 14);
  for (const row of allowances) {
    const levelText = scoped(product, row.limit).filter(Boolean);
    assert.equal(levelText.length, 1);
    assert.match(levelText[0], /每住院日或日間手術日/);
    assert.match(levelText[0], /同日多項日間手術只算一日/);
    const source = product.citations.find(c => c.claim_field === 'coverage[' + product.coverage.indexOf(row) + ']'
      && c.quote.includes('多少個日間手術'));
    assert.equal(source?.url.split('#')[0], row.source_url.split('#')[0]);
  }
  const income = product.coverage.filter(row => row.item.startsWith('完全及永久失去自理能力'));
  assert.equal(income.length, 15);
  for (const row of income) {
    if (row.item.includes('F00060')) {
      assert.match(row.limit, /住院首日起計過去36個月/);
      assert.match(row.limit, /住院首日起8個月/);
    } else assert.match(row.limit, /住院的原因發生起8個月/);
  }
  const cash = product.coverage.filter(row => row.item.includes('F00060') &&
    /^(第二索償津貼|完全及永久失去自理能力|日間手術現金保障|醫療疏忽保障)/.test(row.item));
  assert.equal(cash.length, 48);
  for (const row of cash) {
    const visible = scoped(product, row.limit).find(Boolean);
    assert.match(visible, /不受年度及終身限額、自付費及調整因子規限/);
    assert.match(visible, /地域限制另適用/);
  }
});


test('Bowtie critical illness resolves the ambiguous death benefit with the matching English contract, not a sales page', () => {
  const p = get('critical-illness-bowtie');
  const death = p.coverage.filter(c => c.item.startsWith('恩恤身故保障'));
  assert.equal(death.length, 3);
  for (const [i, row] of death.entries()) {
    const links = p.citations.filter(c => c.claim_field === 'coverage[' + p.coverage.indexOf(row) + ']');
    const bilingual = links.filter(c => c.url.split('#')[0] === row.source_url.split('#')[0].replace('-zh.pdf', '-en.pdf'));
    assert.equal(bilingual.length, 2);
    assert.equal(bilingual[0].page, 7 + i);
    assert.match(bilingual[0].quote.replace(/\s/g, ''), /MajorCriticalIllnessBenefithasneitherbecomepayablenorbeenpaid/);
    assert.match(bilingual[1].quote.replace(/\s/g, ''), /Englishversionshallprevail/);
    assert.ok(links.some(c => c.quote.includes('以英文版本作準')));
    assert.match(row.limit, /5%.*從未成為應付及未曾賠付/);
    assert.match(row.limit, /第7\.3\.5條採用英文版/);
  }
});

test('an extra Bowtie life rider has its own issuance date and a residence rule for its term', () => {
  const p = get('life-bowtie');
  const rider = p.key_terms.filter(t => t.includes('圓夢保') && t.includes('附加保障簽發日'));
  assert.equal(rider.length, 2);
  const visible = rider.map(t => scoped(p, t, 'term'));
  assert.deepEqual(visible.map(v => v.map(Boolean)), [[true,false,false,false],[false,true,true,true]]);
  assert.ok(visible.flat().filter(Boolean).every(t => /簽發日起計21日/.test(t)));
  const thresholds = p.key_terms.filter(t => /移居.*183天/.test(t));
  assert.equal(thresholds.length, 3);
  assert.ok(thresholds.every(t => !scoped(p, t, 'term')[0]));
});


test('Bupa check-up options, deductible exceptions and second claims stay in the correct schedules', () => {
  const p = get('medical-bupa');
  const options = p.coverage.filter(c => c.item.startsWith('每年自付費') && c.item.includes('F00040'));
  assert.equal(options.length, 24);
  for (const row of options) {
    const text = scoped(p, row.limit).filter(Boolean);
    assert.equal(text.length, 1);
    assert.match(text[0], /第二索償現金津貼不扣自付費/);
    assert.equal(text[0].includes('身體檢查'), row.item.includes('尊尚'), row.item);
  }
  const exams = p.coverage.filter(row => row.item.includes('身體檢查'));
  assert.equal(exams.length, 10);
  for (const row of exams) {
    const visible = scoped(p, row.limit).find(Boolean);
    assert.match(visible, /連續受保滿12個月.*相應續保日滿18歲.*不限年齡.*4,800/);
    if (row.item.includes('F00040')) {
      assert.match(visible, row.item.includes('倍尊尚') ? /不包括美國/ : /亞洲、澳洲及新西蘭/);
    }
    const links = p.citations.filter(c => c.claim_field === 'coverage[' + p.coverage.indexOf(row) + ']');
    assert.ok(links.some(c => c.quote.replace(/\s/g, '').includes('不設任何受保人的年齡限制') ||
      c.quote.replace(/\s/g, '').includes('不設任何受保人的年齡及地域範圍限制')));
  }
  const terms = p.key_terms.filter(t => t.includes('F00040') && t.includes('自選門診檢查'));
  assert.equal(terms.length, 1);
  assert.match(scoped(p, terms[0], 'term').find(Boolean), /自選門診檢查不設年齡限制/);
  const second = p.coverage.filter(row => row.item.includes('第二索償'));
  assert.equal(second.length, 12);
  for (const row of second) assert.match(scoped(p, row.limit).find(Boolean), /實收病房及膳食或深切治療費的住院日/);
});


test('selecting a tier retains the end of the condition and only applies it to the named tiers', () => {
  const fwd = get('critical-illness-fwd');
  const care = scoped(fwd, fwd.coverage.find(c => c.item === '生活守護').limit);
  assert.deepEqual(care.map(Boolean), [true, true, false, false, false]);
  for (const text of care.slice(0, 2)) {
    assert.match(text, /120日.*連續深切治療至少3天.*侵入性維生支持.*10天.*醫療需要.*50%.*100%.*最多4次/);
    assert.match(text, /同病傷主要危疾已付或同時應付則不再賠此項.*重大醫療護理與此項同時應付則可並賠/);
  }
  const hsbc = get('critical-illness-hsbc-life');
  const ages = scoped(hsbc, hsbc.coverage.find(c => c.item === '投保年齡及年期｜滙達保').limit);
  assert.match(ages[0], /下次生日.*持有人須19歲或以上.*網上19至55歲.*電話出生後15日至55歲.*10年/);
  assert.deepEqual(ages.slice(1), [null, null]);

  const home = get('home-liberty');
  const locks = scoped(home, home.coverage.find(c => c.item === '窗戶及門鎖更換').limit);
  assert.equal(locks.length, 3);
  for (const text of locks) assert.match(text, /爆竊或盜竊.*另述修理.*只列更換.*修理須先確認/);
});



test('rewritten BOC and Dah Sing shared conditions are fully visible without an extra cross-tier cue', () => {
  for (const [id, field, pick, required] of [
    ['motor-boc-group-insurance','coverage',p=>p.coverage.find(c=>c.item.startsWith('港粵通汽車險')).limit,/中銀香港渠道另購.*非香港主約自動包括.*100萬.*200萬.*300萬.*500萬.*每座人民幣10萬/],
    ['motor-dah-sing','term',p=>p.key_terms[12],/40%.*50%.*60%.*20%.*30%.*非己方過失.*折扣保障/],
  ]) {
    const p=get(id), tiers=comparableTiers(p), original=pick(p);
    for (const tier of tiers) {
      const value=scopePlanText(original,tier,tiers,field)?.text;
      assert.match(value,required,id+' '+tier.name);
      assert.equal(needsCrossTierOriginal(original,value,tiers,field),false,id+' '+tier.name);
    }
  }
});

test('trip restrictions after a semicolon keep the relevant threshold, not the next tier or a price', () => {
  const p = get('travel-asia-insurance');
  const head = '計劃A：HK$1,000；計劃B：HK$2,000；適用條件：限旅程中；';
  for (const tail of ['該較低限額須另核對', '同一原因不可重複索償', '剛好6小時須確認', '與額外費用二選一']) {
    const [a, b] = scoped(p, head + tail + '。須按原文核對；計劃B：只限特選。');
    assert.ok(a.includes(tail) && b.includes(tail));
    assert.ok(a.includes('須按原文核對') && b.includes('須按原文核對'));
    assert.doesNotMatch(a, /特選|2,000/);
    assert.doesNotMatch(b, /1,000/);
    const ambiguous = scoped(p, head + tail + '。HK$900；其他計劃：HK$500。')[0];
    assert.doesNotMatch(ambiguous, /900|500/);
  }
  const mixed = scoped(p, head + '同一原因只限計劃B。')[0];
  assert.doesNotMatch(mixed, /只限計劃B/);
});

test('AXA Smart Start preserves conflicting proof requirements, exclusions and renewal-only rates in both forms', () => {
  const p = get('topup-axa-smart-excess');
  const i = p.coverage.findIndex(row => row.item.startsWith('醫療疏忽事故'));
  const links = p.citations.filter(c => c.claim_field === 'coverage[' + i + ']' && c.page === 8);
  assert.ok(links.some(c => c.url.includes('brochure-tc') && /承認疏忽.*並由/.test(c.quote)));
  assert.ok(links.some(c => c.url.includes('brochure-en') && /hospital\s*or\s*the\s*negligence/i.test(c.quote)));
  for (const tier of scoped(p, p.coverage[i].limit))
    assert.match(tier, /30日.*中文冊.*「並」.*英文冊.*「或」.*核實/);
  for (const note of scoped(p, p.premium_notes, 'premium-note'))
    assert.match(note, /14日.*65歲.*66至99歲.*只供續保/);
  for (const section of ['襲擊', '牙科', '已有病況', '非醫療必需', '一般美容手術', '扁桃腺']) {
    const rule = p.exclusions.find(t => t.includes(section));
    for (const tier of scoped(p, rule, 'term')) {
      if (section === '襲擊') assert.match(tier, /被保人襲擊或企圖襲擊他人/);
      assert.match(tier, /身故保險賠償另按其條款/);
    }
  }
});

test('SmartHome Plus direct separates cash from cards and keeps section-specific conditions', () => {
  const p = get('home-axa');
  const coverage = title => p.coverage.find(c => c.item === title);
  const cash = coverage('家居現金'), card = coverage('家居信用卡盜用');
  assert.match(cash.quote, /1\.12\s*Money/);
  assert.doesNotMatch(cash.quote, /Credit Cards/);
  assert.match(card.quote, /1\.6\s*Unauthorized/);
  assert.doesNotMatch(card.quote, /1\.12|Frozen Food/);
  for (const [item, amounts] of [[cash, ['1,000','2,000']], [card, ['3,000','5,000']]])
    assert.deepEqual(scoped(p, item.limit).map(v => v?.match(/HK\$([\d,]+)/)?.[1] ?? v), [...amounts, '不適用', '不適用']);
  const [a,b,c,d] = scoped(p, coverage('臨時住宿').limit);
  assert.deepEqual([a,c,d], ['不適用','不適用','不適用']);
  assert.match(b, /保額表指家居財物受損.*核實/);
  const locks = coverage('鎖、鎖匙與窗戶更換');
  assert.match(scoped(p, locks.limit)[3], /5,000.*英文表為準/);
  const refs = p.citations.filter(c => c.claim_field === 'coverage[' + p.coverage.indexOf(locks) + ']');
  assert.ok(refs.some(c => c.page === 37 && c.quote.includes('6,000')));
  assert.ok(refs.some(c => c.page === 42 && c.quote.includes('英文版本為準')));
  for (const v of scoped(p, coverage('樓宇保障（自選）').limit))
    assert.match(v, /空置逾30日.*批註.*立即書面通知.*30日內/);
  assert.ok(p.key_terms.some(v => /一般索償.*31日/.test(v)));
});

test('Blue Cross family prices follow the accompanying adult, not the child tier', () => {
  const p = get('accident-blue-cross');
  const child = scoped(p, p.key_terms[1], 'term');
  assert.ok(child.every(t => /子女只可投保計劃1.*成人只可選計劃2至4/.test(t)));
  const notes = scoped(p, p.premium_notes, 'premium-note');
  assert.match(notes[0], /不能與配偶或子女同保/);
  assert.doesNotMatch(notes[0], /1,896|1,536|4,596/);
  assert.deepEqual(notes.slice(1).map(t => t.match(/個人加2名子女HK\$([\d,]+)/)[1]), ['1,536', '2,016', '2,496']);
  assert.deepEqual(notes.slice(1).map(t => t.match(/夫婦加3名子女HK\$([\d,]+)/)[1]), ['2,856', '3,720', '4,596']);
  assert.ok(scoped(p, p.coverage[8].limit).every(t => /單耳15%.*雙耳.*確認/.test(t)));
});

test('MaidSafe: separate bundled prices, disability window and missing-document deadline', () => {
  const p = get('domestic-helper-blue-cross');
  const [a, b, c] = scoped(p, p.premium_notes, 'premium-note');
  assert.doesNotMatch(a, /千足金|藍鑽石/);
  assert.match(b, /千足金.*1,530.*藍鑽石.*1,746.*合計原價/);
  assert.match(c, /千足金.*1,800.*藍鑽石.*2,034.*合計原價/);
  const costs = scoped(p, p.coverage[3].limit);
  assert.equal(costs[0], '不適用');
  assert.ok(costs.slice(1).every(t => /每宗傷病.*365天.*不是每次手術/.test(t)));
  const followUp = p.key_terms.find(t => t.includes('補交資料另計時'));
  assert.ok(scoped(p, followUp, 'term').every(t => /發信日起計30天.*放棄/.test(t)));
});


test('LovePet: show the English behavioural-treatment carveout only with the eligible tier', () => {
  const p = get('pet-blue-cross');
  const [a, b, c] = scoped(p, p.coverage[5].limit);
  assert.match(a, /1,500.*不保。.*例外.*受傷直接導致.*獸醫診斷.*培訓費/);
  for (const excluded of [b, c]) {
    assert.match(excluded, /^不適用/);
    assert.doesNotMatch(excluded, /例外|1,500/);
  }
  assert.ok(p.citations.some(e => e.claim_field === 'coverage[5]' && e.page === 3 && /notwithstanding\s*exclusion \(f\)/i.test(e.quote)));
  assert.match(p.exclusions[1], /20公斤或以上/);
  assert.match(p.key_terms[8], /90天.*疫苗除外.*5年/);
});

test('BOCG home: isolation definition and card channel stay scoped to basic tiers', () => {
  const p = get('home-boc-group-insurance');
  const quarantine = scoped(p, p.coverage.find(c => c.item === '傳染病隔離現金津貼').limit);
  const notes = scoped(p, p.premium_notes, 'premium-note');
  for (const i of [0, 1, 2]) {
    assert.match(quarantine[i], /大流行警戒.+政府.+24小時/);
    assert.match(notes[i], /青年卡.+75折.+2026年12月31日/);
  }
  assert.doesNotMatch(notes[3], /青年卡/);
  assert.ok(!quarantine[3]);
});

test('BOCG accident: unlimited evacuation is not a flight home after treatment', () => {
  const p = get('accident-boc-group-insurance');
  const evacuation = p.coverage.find(c => c.item === '緊急護送');
  const returns = p.coverage.find(c => c.item === '治療後護送');
  assert.equal(scoped(p, evacuation.limit).length, 5);
  for (const value of scoped(p, evacuation.limit)) assert.match(value, /不設限額.+醫院/);
  for (const value of scoped(p, returns.limit)) {
    assert.match(value, /單程固定班次經濟客位機票一張.+原居地/);
    assert.doesNotMatch(value, /返港|不設限額/);
  }
});

test('BOCG motor: HK example stays with comprehensive; mainland limits are add-ons', () => {
  const p = get('motor-boc-group-insurance');
  const [tpl, full] = scoped(p, p.premium_notes, 'premium-note');
  for (const note of [tpl, full]) assert.match(note, /未取得30或60歲價格.+不適用於港粵通/);
  assert.doesNotMatch(tpl, /FREED|3,513/);
  assert.match(full, /FREED.+60%.+3,513.60.+不是個人報價/);
  assert.equal(p.premium_available, false);
  for (const check of [/交強險.+180,000.+18,000.+100/, /48小時.+立即通知/, /30天.+168.+269.+全座/, /全年.+1,818.+3,019.+全座/]) {
    const row = p.key_terms.find(s => s.includes('另購港粵通') && check.test(s));
    assert.ok(row, String(check));
    for (const value of scoped(p, row, 'term')) assert.match(value, check);
  }
});

test('Bowtie life: annual promotion is not a level-term quote or a rider discount', async () => {
  const { premiumExamples } = await import('../src/lib/premium-sample.ts');
  const p = get('life-bowtie');
  const before = new Date('2026-12-30T15:59:59.999Z');
  const after = new Date('2026-12-30T16:00:00Z');
  const titles = (tier, date) => premiumExamples(p, tier, date).map(x => x.scenario);
  for (const [i, name] of p.plan_tiers.entries()) {
    const current = titles(name, before);
    assert.equal(current.filter(s => s.includes('END2026')).length, i === 0 ? 1 : 0);
    assert.deepEqual(titles(name, after), current.filter(s => !s.includes('END2026')));
    assert.equal(titles(name, after).length, 2);
  }
  for (const i of [13, 32]) {
    const claims = p.citations.filter(c => c.claim_field === 'key_terms[' + i + ']');
    assert.ok(claims.some(c => c.page && /簽發日/.test(c.quote)));
    assert.ok(claims.some(c => !c.page && /生效日/.test(c.quote)));
  }
});

test('Bowtie repeat claims: the new cancer exception is confined to active treatment', () => {
  const p = get('critical-illness-bowtie');
  for (const [index, flags] of [[7,[false,true,false]], [21,[false,false,true]]]) {
    const wording = scoped(p, p.key_terms[index], 'term');
    assert.deepEqual(wording.map(Boolean), flags);
    assert.match(wording.find(Boolean), /新癌症.*須在.*等候期完結.*12個月曾接受積極治療.*新癌症只免此治療要求/);
  }
  assert.match(p.key_terms[10], /首次索償.*不得超過50%/);
  assert.match(p.key_terms[17], /中文主約及中文官網.*英文主約及英文官網/);
  for (const index of [16, 32, 40]) {
    const wording = scoped(p, p.key_terms[index], 'term').filter(Boolean);
    assert.equal(wording.length, 1);
    assert.match(wording[0], /30個工作.*週月日.*官網.*續保日前至少30天/);
  }
});

test('Bupa psychiatric admission follows the policy and not the standard plan by default', () => {
  const p = get('medical-bupa');
  const policies = [
    ['S00020', 1, /香港住院/, 18],
    ['F00029', 6, /香港住院/, 20],
    ['F00035', 8, /全球.*專科醫生建議住院/, 20],
    ['F00040', 6, /專科醫生建議.*高於標準私家房.*只限香港/, 20],
  ];
  for (const [plan, count, check, page] of policies) {
    const rows = p.coverage.filter(c => c.item.startsWith('精神科治療') && c.item.includes(plan));
    assert.equal(rows.length, count, plan);
    for (const c of rows) {
      const text = scoped(p, c.limit).filter(Boolean);
      assert.equal(text.length, 1);
      assert.match(text[0], check);
      if (plan === 'F00035') {
        assert.equal(text[0].includes('香港住院'), false);
        assert.equal(text[0].includes('183天'), c.item.includes('至臻'));
      }
      if (plan === 'F00040') {
        assert.match(text[0], c.item.includes('倍') ? /全球但不包括美國/ : /亞洲地區、澳洲及新西蘭/);
      }
      const related = p.citations.filter(x => x.claim_field === 'coverage[' + p.coverage.indexOf(c) + ']');
      assert.ok(related.some(x => x.page === page && x.quote.includes('專科醫生建議') &&
        x.url.split('#')[0] === c.source_url.split('#')[0]), c.item);
    }
  }
});

test('Bupa deductibles include the covered rows in each schedule, not just the last word and amount', () => {
  const p = get('medical-bupa');
  const rows = p.coverage.filter(c => c.item.startsWith('每年自付費'));
  assert.equal(rows.length, 32);
  for (const { item, limit, quote } of rows) {
    const normalized = quote.normalize('NFKC').replace(/\s/gu, '');
    const text = scoped(p, limit).find(Boolean);
    assert.ok(normalized.includes('基本保障下保障項目(a)–(l)'));
    assert.match(text, /基本保障\(a\)–\(l\)/);
    const extra = item.includes('倍精選') ? 'j' : item.includes('精選') ? null : 'k';
    if (extra) {
      assert.ok(normalized.includes('額外保障下保障項目(a)–(' + extra + ')'));
      assert.ok(text.includes('額外保障(a)–(' + extra + ')'));
    } else {
      assert.ok(!normalized.includes('額外保障'));
      assert.ok(text.includes('精選不適用癌症自付費豁免'));
    }
  }
  const threshold = p.citations.find(x => x.quote.includes('就美國之限制') && x.quote.includes('183'));
  assert.ok(threshold);
  assert.ok(!threshold.quote.includes('每日病房收費'));
  assert.ok(p.citations.some(x => x.claim_field === threshold.claim_field && x.page === 42 && x.quote.includes('50%')));
});

test('Bupa Global Elite qualifications stay with the cited HK guide, not a VHIS table or a universal rate', () => {
  const p = get('high-end-bupa-elite');
  assert.equal(p.premium_available, false);
  assert.ok(p.show_scope_note && p.note.includes('未能確認指南適用所有新單或續保'));
  const summary = title => p.coverage.find(c => c.item === title).limit;
  assert.match(summary('每人每年總保障限額'), /HK\$78,000,000.*自付額.*計入/);
  assert.match(summary('香港醫院網絡'), /標準網絡.*50%.*非網絡醫生.*不能一概/);
  assert.match(summary('先進治療藥物'), /治癌.*另按癌症保障/);
  assert.match(summary('輔助生育治療'), /冷凍.*療程內採集.*例外/);
  assert.ok(p.exclusions.some(x => x.includes('疤痕影響身體功能亦不賠修訂費')));
  for (const [i, page, clue] of [[0, 21, 'count towards'], [3, 10, 'only pay part'], [14, 14, 'covered separately']]) {
    assert.ok(p.citations.some(x => x.claim_field === 'coverage[' + i + ']' && x.page === page && x.quote.replace(/\s+/g, ' ').includes(clue)));
  }
});

test('VTop: all six tiers keep the pre-existing conditions conflict, clinical exceptions and dated pharmacy changes', () => {
  const p = get('topup-bupa-carepro');
  const levels = comparableTiers(p);
  assert.equal(levels.length, 6);
  const all = (value, clue, field = 'term') => {
    for (const tier of levels) assert.match(scopePlanText(value, tier, levels, field)?.text || '', clue, tier.name);
  };
  all(p.key_terms[1], /12個月.*非保柏團體會員.*不保.*書面確認/);
  all(p.key_terms[19], /2至9人.*成員.*僱員/);
  all(p.key_terms[30], /2026年版.*萬寧.*2027年版.*電子醫療卡.*5歲.*7天/);
  all(p.exclusions[0], /第10\(a\).*不設已有病症保障/);
  for (const i of [5, 8]) all(p.exclusions[i], /C8\/C9.*濫藥及酗酒/);
  for (const i of [24, 25]) all(p.coverage[i].limit, /先天性疾病.*懷孕.*並非涵蓋原疾病/, 'coverage');
  all(p.exclusions[14], /入院治療.*英文為準/);
  const rows = p.premium_sample.rows;
  for (const edition of ['2026', '2027']) {
    const group = rows.filter(r => r.plan.startsWith(edition + ' 版'));
    assert.equal(group.length, 12);
    assert.ok(group.every(r => r.age30 > 0 && r.age60 > 0 && r.evidence.age30 && r.evidence.age60));
  }
});

test('An age boundary in the common travel conditions survives for each tier, not new age-band pay-outs', () => {
  const p = get('travel-cntaiping');
  const rows = p.coverage.filter(r => r.limit.includes('18及75歲分界見年齡定義'));
  assert.equal(rows.length, 3);
  for (const row of rows) {
    const values = scoped(p, row.limit);
    assert.equal(values.length, 4);
    for (const value of values) {
      assert.match(value, /18及75歲分界見年齡定義,須核對英文保單/);
      assert.equal((value.match(/HK\$/g) || []).length, 2);
    }
  }
  const head = '尊貴計劃：HK$100；優越計劃：HK$200；標準計劃：不適用；中國計劃：HK$400；適用條件：須依定義。';
  const [first,, excluded] = scoped(p, head + '18及75歲分界見年齡定義，須核對英文保單。18至75歲HK$700。優越計劃：HK$800。');
  assert.match(first, /須核對英文保單/);
  assert.doesNotMatch(first, /200|400|700|800/);
  assert.doesNotMatch(excluded, /須核對英文保單/);
  assert.doesNotMatch(scoped(p, head + '18及75歲分界見年齡定義，HK$700。')[0], /700/);
});
