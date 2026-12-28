import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { comparableTiers, scopePlanText } from '../src/lib/plan-scope.ts';

const products = JSON.parse(readFileSync('public/data/insurance-data.json')).products;
const product = id => products.find(p => p.id === id);
const related = (p, j) => p.citations.filter(c => c.claim_field === 'coverage[' + j + ']');

test('PRUchoice Travel distinguishes definitions, thresholds and series exclusions', () => {
  const p = product('travel-prudential');
  assert.match(p.coverage[9].limit, /完全及永久喪失功能.*熱力.*全層皮膚.*9%.*完整診斷/);
  assert.ok(related(p, 9).some(c => c.page === 8 && c.quote.includes('heatonly')));
  assert.match(p.coverage[15].limit, /部分損失.*相應比例/);
  assert.ok(related(p, 15).some(c => c.page === 16 && c.quote.includes('成對或成套')));
  assert.match(p.coverage[26].limit, /超過5小時.*剛好5小時不賠.*200.*8小時.*400/);
  assert.match(p.coverage[30].limit, /小冊子.*主約.*飛行活動.*熱氣球.*另核/);
});

test('PRUhealth VHIS benefits retain their own level and clickable eligibility text', () => {
  const p = product('medical-prudential');
  const groups = [
    ['F00050', /中醫治療（尚賓/, 4, /醫院安排註冊中醫.*同一傷病.*復康/, [[30, '復康治療的一部分']]],
    ['F00013', /額外醫療計劃（F00013-/, 10, /自選.*預先批核.*100%/, [[27, '登記應診'], [28, '轉介信']]],
    ['F00013', /妊娠期併發症/, 6, /300日後確診.*書面建議/, [[27, '三百(300)日後被確診']]],
    ['F00068', /妊娠期併發症/, 6, /300日後確診.*書面建議/, [[27, '三百(300)日後被確診']]],
  ];
  for (const [prefix, name, count, condition, clauses] of groups) {
    const selected = p.coverage.flatMap((row, j) => row.limit.includes(prefix) && name.test(row.item) ? [j] : []);
    assert.equal(selected.length, count, prefix + ' ' + name);
    for (const j of selected) {
      const row = p.coverage[j];
      assert.match(row.limit, condition);
      for (const [page, phrase] of clauses) {
        const url = row.source_url.split('#')[0] + '#page=' + page;
        assert.ok(related(p, j).some(c => c.url === url && c.page === page && c.quote.includes(phrase)), row.item + ': ' + phrase);
      }
    }
  }
});

test('PRUhealth: cancer TCM may follow hospital care without non-surgical treatment; annual and disability limits differ', () => {
  const p = product('medical-prudential');
  for (const [base, count] of [['F00013', 16], ['F00068', 6]]) {
    const k = p.key_terms.findIndex(x => x.includes(base) && x.includes('中醫指定癌症治療'));
    assert.ok(k >= 0);
    assert.match(p.key_terms[k], /註冊中醫.*指定癌症.*住院及／或接受訂明非手術癌症治療.*90日/);
    const clauses = p.citations.filter(c => c.claim_field === 'key_terms[' + k + ']' && c.page === 27);
    assert.equal(new Set(clauses.map(c => c.url)).size, count);
    for (const c of clauses) assert.match(c.quote, /指定癌症.*而住院及\/或接受訂明非手術癌症治療/);
  }
  const limited = p.coverage.filter(x => x.item.startsWith('中醫指定癌症治療'));
  const extended = p.coverage.filter(x => x.item.startsWith('額外醫療護理及輔助服務'));
  assert.equal(limited.length, 12);
  assert.equal(extended.length, 16);
  for (const x of limited) assert.match(x.limit, /住院及／或訂明非手術癌症治療.*90日.*II\(f\).*每保單年度最多15次/);
  for (const x of extended) {
    assert.match(x.limit, /80%.*第16次起指定癌症中醫.*每保單年度每傷病最多16次.*每日1次/);
    // The main link selects the first heading (住院陪床). These other rows
    // must take the reader to their own amount, not just the first heading.
    const nested = related(p, p.coverage.indexOf(x)).filter(c => c.url === x.source_url);
    for (const [label, trigger] of [['手術後家中護理', '第16次護理'], ['輔助服務', '第11次診治'], ['指定癌症中醫', '第16次診治']]) {
      const part = nested.find(c => c.claim_summary.endsWith(label + '限額'));
      assert.ok(part?.quote.includes(trigger) && part.quote.includes('80%') && x.quote.includes(part.quote), x.item + ': ' + label);
    }
  }
  for (const row of [...limited, ...extended]) {
    const clause = row.source_url.split('#')[0] + '#page=27';
    assert.ok(related(p, p.coverage.indexOf(row)).some(c => c.url === clause && c.quote.includes('而住院及/或接受')), row.item);
  }
  assert.ok(p.key_terms.some(x => x.includes('F00050') && /註冊精神科醫生.*書面建議.*註冊臨床心理學家則無此要求/.test(x)));
  assert.ok(p.key_terms.some(x => /回贈50%.*延期年金.*20%.*2027年2月28日.*保費儲蓄戶口.*不是即減/.test(x)));
});

test('PremierFlex: the Mainland, accident, authorisation and outpatient limitations belong to the relevant benefits', () => {
  const p = product('high-end-prudential-apex');
  assert.match(p.coverage[2].limit, /港澳台僅限.*美國.*地區外.*意外/);
  assert.ok(related(p, 2).some(c => c.page === 28 && c.quote.includes('183日')));
  assert.match(p.coverage[4].limit, /計劃1：內地只限公立醫院.*並非指所有醫院/);
  assert.match(p.coverage[20].limit, /30日.*註冊精神科醫生/);
  assert.match(p.coverage[26].limit, /註冊職業治療師.*50,000/);
  assert.match(p.coverage[35].limit, /另購門診寶.*內地、香港或澳門.*書面證明/);
  assert.ok(related(p, 35).some(c => c.page === 33 && c.quote.includes('耐用醫療設備')));
});

test('MediExtra: the dated illustration and conditional renewal cannot produce a current quote', () => {
  const p = product('topup-prudential-mediextra');
  assert.equal(p.record_status, 'unverified');
  assert.equal(p.premium_available, false);
  assert.ok(!p.premium_sample && !p.official_buy_url);
  assert.match(p.coverage[1].limit, /較高者.*80%.*基本墊底費不適用/);
  assert.match(p.coverage[6].limit, /101歲.*自選計劃/);
  assert.match(p.coverage[13].limit, /65歲.*兩份保費.*不再接受/);
  assert.match(p.key_terms[1], /個人醫保.*僱主.*書面核實/);
});

test('PRUTerm: the 90-day restriction highlights v. rather than the end of iv.', () => {
  const p = product('life-prudential');
  const c = p.citations.find(x => x.claim_field === 'exclusions[3]');
  assert.match(c.quote, /^v\.受保人.{1,44}起計的90日內/);
  assert.doesNotMatch(c.quote, /已存在病症/);
  assert.ok(related(p, 2).some(x => x.quote === c.quote && x.page === 5));
  assert.match(p.coverage[7].limit, /1年後.*180日內.*60歲/);
  assert.match(p.premium_notes, /5,100.*4,100.*未註明繳付頻率/);
});

test('CIE III: the two treatment windows do not overlap, including on the second anniversary', () => {
  const p = product('critical-illness-prudential');
  for (const text of [p.key_terms[5], p.coverage[6].limit]) {
    assert.match(text, /滿1年至不足2年、滿2年至不足3年/);
  }
  for (const field of ['key_terms[5]', 'coverage[6]']) {
    assert.ok(p.citations.some(c => c.claim_field === field && c.page === 20 &&
      /atleast1yearbutlessthan2years.*atleast2yearsbutlessthan3years/.test(c.quote)));
  }
  assert.match(p.coverage[0].limit, /第5個保單周年日.*非保證/);
  for (const j of [1, 3]) assert.match(p.coverage[j].limit, /只賠較高者.*只賠早期/);
  assert.match(p.coverage[13].limit, /2年後.*意外身故免等候/);
  const tiers = comparableTiers(p);
  for (const tier of tiers) {
    assert.match(scopePlanText(p.coverage[14].limit, tier, tiers)?.text, /發單後首90日.*生效或復效較後者.*意外例外/);
  }
});

test('PRUCare preserves the employment, vehicle and combined limit qualifications in both languages', () => {
  const p = product('accident-prudential');
  const english = (j, page, needle) => related(p, j).some(c =>
    c.page === page && c.url.endsWith('-en.pdf#page=' + page) && c.quote.includes(needle));
  assert.match(p.coverage[8].limit, /沒有賺取收入職業.*無協助.*3項/);
  assert.ok(english(8, 5, 'hasnogainfuloccupation'));
  assert.match(p.coverage[12].limit, /16,000.*未標合併註號.*只列於18歲起/);
  assert.ok(english(12, 11, 'USD10,000^peraccident'));
  assert.ok(english(12, 12, 'policyanniversary'));
  assert.ok(english(18, 11, 'hitbyamotorcar'));
  assert.match(p.coverage[18].limit, /不能推定各類車輛/);
});

test('PRUChoice Home: March 2024 policy controls the conditions omitted from the brochure', () => {
  const p = product('home-prudential');
  const policy = (j, page, needle) => related(p, j).some(c => c.page === page &&
    c.url.endsWith('prudential-hk-pruchoice-home-policy-0324.pdf#page=' + page) && c.quote.includes(needle));
  assert.match(p.coverage[0].limit, /衣物及家居布製品不享免折舊/);
  assert.ok(policy(5, 18, '格鬥狗隻') && policy(6, 18, '全職') && policy(7, 8, 'full-time'));
  assert.match(p.coverage[10].limit, /不超過HK\$300,000.*英文冊寫低於/);
  assert.ok(policy(10, 1, 'shallnotexceedHK$300,000'));
  assert.ok(policy(17, 12, '天災') && policy(18, 2, 'newpermanentresidentialpremisesinHongKong'));
  assert.ok(policy(19, 3, 'byendorsement'));
  assert.match(p.coverage[24].limit, /報警.*24小時內通知發卡/);
  assert.ok(policy(26, 9, 'within24hoursfromthedeliveryofdamagedgoods'));
  assert.match(p.coverage[26].limit, /送達起24小時內通知賣方/);
  assert.match(p.coverage[29].limit, /單獨直接.*12個曆月/);
  assert.match(p.coverage[30].limit, /至少連續3日病假.*5,000.*200,000/);
  const tiers = comparableTiers(p);
  assert.equal(tiers.length, 2);
  for (const tier of tiers) {
    assert.match(scopePlanText(p.coverage[5].limit, tier, tiers)?.text, /格鬥狗隻.*瀕危寵物/);
    assert.match(scopePlanText(p.coverage[10].limit, tier, tiers)?.text, /30萬元.*非工程全險/);
    assert.match(scopePlanText(p.coverage[26].limit, tier, tiers)?.text, /24小時.*退還全部賠款/);
  }
  assert.ok(policy(30, 3, 'sickleaveofnotlessthan3consecutivedays') && policy(30, 14, '連續3日'));
  assert.ok(p.key_terms.some(t => /31日內發現損失.*24小時內報警/.test(t)));
});

test('Furkid Care: select the benefit table instead of exclusions or the next excess row', () => {
  const p = product('pet-prudential');
  assert.match(p.coverage[0].quote, /^項目一-「衛您寵」醫療費用保障每位毛孩.*35,00090,000$/);
  assert.doesNotMatch(p.coverage[0].quote, /不保事項|等候期/);
  assert.ok(related(p, 7).some(c => c.page === 5 && c.quote === '1,5003,000'));
  assert.match(p.coverage[8].limit, /最多6天.*依英文冊按日計/);
  assert.match(p.coverage[5].limit, /影像及化驗每次、住院每日或診症每次/);
  assert.ok(p.citations.some(c => c.claim_field === 'key_terms[5]' && /8歲.*核保/.test(c.quote)));
});
