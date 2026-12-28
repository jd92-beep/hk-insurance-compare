import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { comparableTiers, scopePlanText } from '../src/lib/plan-scope.ts';
import { coverageSupplementLinks } from '../src/components/product/citation/clause-source.ts';
import { evidenceEntries, registerEvidenceSnapshot, reviewedFragments, resolveEvidence } from '../src/lib/pdf-evidence.ts';

const { products } = JSON.parse(readFileSync(new URL('../public/data/insurance-data.json', import.meta.url)));
products.forEach(registerEvidenceSnapshot);
const get = id => products.find(p => p.id === id);
function paired(product, title, summary) {
  const index = product.coverage.findIndex(c => c.item === title);
  assert.ok(index >= 0, title);
  const row = product.coverage[index];
  const link = coverageSupplementLinks(product).get(index)?.find(x => summary.test(x.summary));
  assert.ok(link, title);
  const { entry } = resolveEvidence(product, new URL(link.href, 'https://example.test').searchParams);
  assert.ok(entry?.review);
  assert.equal(product.citations[entry.index].claim_field, 'coverage[' + index + ']');
  return { row, entry };
}

test('Allianz red travel alerts: distinguish the cancellation window from curtailment during a trip', () => {
  const p = get('travel-allianz');
  const a = paired(p, '普通旅程取消', /紅色警示取消/);
  const b = paired(p, '旅程中斷', /紅色警示中斷/);
  for (const { row, entry } of [a, b]) {
    assert.equal(row.page, 4);
    assert.match(row.limit, /50%/);
    assert.match(entry.url, /policy-azti21a/);
  }
  assert.equal(a.entry.page, 41);
  assert.match(a.entry.quote, /百分之五十/);
  assert.match(a.row.limit, /至少1天.*出發前1週/);
  assert.equal(b.entry.page, 42);
  assert.match(b.entry.quote, /中斷.*50%/);
  assert.doesNotMatch(b.row.limit, /出發前/);
  const c = paired(p, '信用卡盜用及補領', /被盜限制/);
  assert.match(c.row.limit, /直系親屬或旅伴以外/);
  assert.match(c.entry.quote, /除您的直系親屬或旅伴外/);
});

test('Asia Insurance: only the purchased room class sets the upgrade percentages', () => {
  const p = get('medical-asia-insurance');
  const clauses = evidenceEntries(p).filter(e => e.kind === 'citation' && !e.item.startsWith('條款對照：'));
  const find = cert => {
    const e = clauses.find(e => e.item.includes(cert) && /自願升/.test(e.item));
    assert.ok(e?.review, cert);
    return { summary: e.item, marked: reviewedFragments(e.quote, e.review).join('/') };
  };
  const semi = find('F00038-01-000-02');
  const priv = find('F00038-02-000-02');
  for (const text of Object.values(semi)) {
    assert.match(text, /50%.*12\.5%/);
    assert.doesNotMatch(text, /25%/);
  }
  for (const text of Object.values(priv)) {
    assert.match(text, /25%/);
    assert.doesNotMatch(text, /50%|12\.5%/);
  }
  for (const [plan, ward] of [['1A', false], ['2A', true], ['2B', true]]) {
    const { row, entry } = paired(p, '附加醫療保障（亞洲緻安心 計劃' + plan + '）', /升房共同保險/);
    assert.match(row.limit, /20%/);
    assert.equal(row.page, 4);
    assert.equal(entry.page, 54);
    for (const text of [entry.item, entry.quote]) {
      assert.equal(text.includes('75%'), ward, plan);
      assert.match(text, /50%.*87\.5%/);
    }
    assert.equal(entry.url.split('#')[0], row.source_url.split('#')[0]);
  }
});

test('selecting a VHIS plan keeps its entire certificate-specific clause and no other certificate', () => {
  const compact = text => text.normalize('NFKC').replace(/[\s。;]+/gu, '');
  let seen = 0;
  for (const product of products.filter(p => p.category === 'medical')) {
    const tiers = comparableTiers(product);
    for (const tier of tiers.filter(t => t.code)) {
      for (const field of ['coverage', 'key_terms', 'exclusions']) {
        for (const [index, row] of product[field].entries()) {
          const text = row.limit ?? row;
          const split = text.indexOf('：');
          if (split < 0) continue;
          const codes = text.slice(0, split).match(/[FS]\d{5}(?!\d)/g);
          if (codes?.length !== 1) continue;
          const selected = scopePlanText(text, tier, tiers, field === 'coverage' ? 'coverage' : 'term');
          const label = [product.id, tier.code, field, index].join(':');
          if (tier.code === codes[0]) {
            assert.ok(selected, label);
            assert.equal(compact(selected.text), compact(text.slice(split + 1)), label);
          } else {
            assert.equal(selected, null, label);
          }
          seen++;
        }
      }
    }
  }
  assert.ok(seen > 70000, 'no accidental loss of plan-level regression coverage');
});

test('Avo TRS01: English governs the six-hour boundary; the different conditions stay linked', () => {
  const p = get('travel-avo');
  const rows = [
    ['旅程更改', /改道條件/, 8, /at least six/i],
    ['延誤額外住宿', /海外住宿條件/, 9, /at least six/i],
    ['旅程延誤津貼', /互斥及轉機/, 9, /cannot be accumulated/i],
    ['行李延誤津貼', /起計時點/, 9, /not returned.*within six/i],
    ['額外寵物住宿', /受保延誤及登記/, 9, /at least six.*microchip/i],
  ];
  for (const [title, label, page, trigger] of rows) {
    const { row, entry } = paired(p, title, label);
    assert.equal(row.page, 2);
    assert.match(row.source_url, /benefits-202608-en/);
    assert.match(row.quote, /at least 6|each full 6-hour/i);
    assert.doesNotMatch(row.limit, /超過連續6/);
    assert.equal(entry.page, page);
    assert.match(entry.url, /policy-202608-en/);
    assert.match(entry.quote, trigger);
  }
  assert.ok(p.citations.some(c => c.page === 13 && /English version shall prevail/.test(c.quote)));
  assert.equal(new Set(p.source_urls).size, p.source_urls.length);
});

test('China Life: all five flexi accident outpatient rows link to their own payment order', () => {
  const p = get('medical-china-life-overseas');
  const outpatient = p.coverage.filter(x => x.item.startsWith('意外急症門診'));
  assert.equal(outpatient.length, 5);
  for (const item of outpatient) {
    const { row, entry } = paired(p, item.item, /24小時急症治療條件/);
    assert.match(row.limit, /24小時內以日症病人.*先付本項.*基本保障/);
    assert.equal(entry.url.split('#')[0], row.source_url.split('#')[0]);
    assert.equal(entry.page, item.item.includes('F00024') ? 35 : 30);
    assert.match(entry.quote, /順序支付.*\(1\)急症門診.*\(2\)條款及保障第六部分第3節/u);
  }
  for (const x of [...p.coverage, ...p.citations]) {
    assert.doesNotMatch(x.quote ?? '', /\n\s*\([a-l]\)\s*$/);
  }
});

test('S00016 accidental death: link both official texts, not a synthetic union of exclusions', () => {
  const p = get('medical-china-taiping');
  const title = p.coverage.find(x => x.item.startsWith('意外身故保障')).item;
  const zh = paired(p, title, /意外為唯一直接原因/);
  const en = paired(p, title, /英文版：遺產/);
  assert.equal(zh.entry.page, 27);
  assert.equal(en.entry.page, 35);
  assert.match(zh.entry.quote, /細菌或真菌感染/);
  assert.match(en.entry.quote.replace(/\s/g, ''), /lawfulestate.*bacterialorviralinfection.*climbing/i);
  assert.match(zh.row.limit, /歧義.*較有利保單持有人/);
  assert.match(p.exclusions.join(''), /真菌感染.*英文.*病毒感染.*不能合併/);
  assert.equal(paired(p, title, /中文版：文本效力/).entry.page, 4);
  assert.equal(paired(p, title, /英文版：同等效力/).entry.page, 5);
});

test('Taiping Life: emergency benefit order, dental window and later deductible are not interchangeable', () => {
  const p = get('medical-china-taiping-life');
  const outpatient = p.coverage.filter(x => x.item.startsWith('額外：急症門診'));
  assert.equal(outpatient.length, 11);
  for (const row of outpatient) {
    const priority = row.item.includes('F00062');
    const { entry } = paired(p, row.item, /24小時／/);
    assert.equal(entry.url.split('#')[0], row.source_url.split('#')[0]);
    assert.match(row.limit, priority ? /14日內.*先付基本、後付本項/ : /31日內.*先付本項、再基本、後超額/);
    assert.match(entry.quote, priority
      ? /十四\(14\).*第六部分第3節;.*此第1\(f\)節/
      : /三十一\(31\).*此第1\(d\)節;.*第六部分第3節;.*第1\(i\)節/);
    assert.equal(entry.page, priority ? 32 : 28);
  }
  const deductibles = p.coverage.filter(x => x.item.startsWith('自付費') && !x.item.startsWith('自付費（0'));
  assert.equal(deductibles.length, 4);
  for (const row of deductibles) {
    assert.equal(paired(p, row.item, /當次索償/).entry.page, 28);
    const next = paired(p, row.item, /後續索償/).entry;
    assert.equal(next.page, 37);
    assert.match(next.quote, /計入及扣減自付費之餘額.*同一保單年度/);
  }
  assert.equal(p.coverage.filter(x => x.item.startsWith('額外：意外身故') && x.limit.includes('90日內')).length, 6);
  assert.equal(p.coverage.filter(x => x.item.startsWith('額外：中風康復') && x.limit.includes('至少6個月')).length, 6);
  assert.equal(p.key_terms.filter(x => x.includes('冷靜期') && x.includes('全數退回')).length, 3);
});

test('Chow Tai Fook Life: renewal cohort, disputed SMM start and linked tier conditions', () => {
  const p = get('medical-chow-tai-fook-life');
  const rates = p.citations.filter(c => c.claim_field === 'key_terms[13]');
  assert.ok(rates.some(c => c.page === 2 && c.claim_summary.includes('續保') && /16,769.*17,763/.test(c.quote)));
  assert.ok(p.citations.some(c => c.page === 4 && c.claim_summary.includes('71歲才投保') && /24,868\.2021,288\.40/.test(c.quote)));
  const beds = p.coverage.filter(x => x.item.includes('SMM陪伴') && x.item.includes('F00021'));
  assert.equal(beds.length, 6);
  for (const row of beds) {
    const { entry } = paired(p, row.item, /181日定義/);
    assert.equal(row.page, 35);
    assert.equal(entry.page, 30);
    assert.equal(entry.url.split('#')[0], row.source_url.split('#')[0]);
    assert.match(entry.quote, /第一百八十一/);
    assert.match(row.limit, /31日.*181日.*不一致/);
  }
  const limits = p.coverage.filter(x => x.item.startsWith('每傷病每保單年度保障總額') && x.item.includes('F00064'));
  assert.equal(limits.length, 4);
  for (const row of limits) {
    assert.match(row.limit, /共用一個適用限額.*90日以外才重計/);
    assert.equal(paired(p, row.item, /90日重計/).entry.page, 46);
    assert.match(paired(p, row.item, /終身限額/).entry.quote, /每年保障限額不適用.*終身保障限額不適用/);
  }
  const clinics = p.coverage.filter(x => x.item.startsWith('其他：於香港就涵蓋的') && x.item.includes('F00077'));
  assert.equal(clinics.length, 28);
  for (const row of clinics) {
    const child = row.item.includes('特殊學習');
    assert.match(row.limit, child ? /6歲至未滿18歲/ : /18歲至未滿56歲/);
    assert.match(row.limit, /最少一年後/);
    assert.equal(paired(p, row.item, /病徵出現/).entry.page, 38);
    if (!child) assert.match(paired(p, row.item, /受診年齡/).entry.quote, /重度抑鬱症/);
  }
});

test('Avo TRS01: keep the English refund boundary, assistance, deadlines and optional limits with their evidence', () => {
  const p = get('travel-avo');
  const match = (claim, pattern, page, file) => {
    const term = p.key_terms.find(x => claim.test(x));
    assert.ok(term, String(claim));
    const i = p.key_terms.indexOf(term);
    const j = p.citations.findIndex(c => c.claim_field === 'key_terms[' + i + ']' && c.page === page &&
      c.claim_summary === term && pattern.test(c.quote) && c.url.includes(file));
    assert.ok(evidenceEntries(p).some(e => e.kind === 'citation' && e.index === j && e.review), String(pattern));
  };
  match(/剛好6個月不合條件/, /more than six \(6\) months/, 14, 'policy-202608-en');
  match(/延誤原因消失或10日/, /maximum period of ten \(10\)/, 14, 'policy-202608-en');
  match(/30日內.*立即書面.*60日/, /within sixty \(60\)/, 13, 'policy-202608-en');
  match(/全程海拔不超過2,000米/, /2,000m/, 1, 'competition');
  const plans = comparableTiers(p);
  assert.deepEqual(plans.map(t => t.name), ['Lite','Plus']);
  const scope = (name, k) => scopePlanText(p.coverage.find(c => c.item === name).limit, plans[k], plans)?.text;
  assert.equal(scope('海外租車自負額', 0), '不承保');
  assert.match(scope('海外租車自負額', 1), /停駛費.*10座及以上/);
  assert.match(scope('護送子女返港', 0), /受養子女.*出發地點.*身故/);
  assert.match(scope('親友恩恤探訪', 1), /身故或連續住院超過3日/);
  assert.match(scope('手提電話及電子產品', 1), /7吋.*IMEI.*授權維修/);
  assert.match(scope('旅程中斷', 0), /黑色外遊警示.*完整日數/);
  for (const title of ['冬季運動附加保障','水上運動附加保障','婚紗攝影及婚禮附加保障']) {
    for (const k of [0,1]) assert.equal(scope(title, k), undefined);
  }
  assert.match(p.note, /全球暢行.*TRS01.*並非.*全球安心/);
  assert.equal(p.premium_sample.method, 'official-calculator');
  assert.equal(p.premium_sample.checked, '2026-12-20');
  assert.deepEqual(p.premium_sample.rows, [{plan:'Lite', noAge:177},{plan:'Plus', noAge:259}]);
});

test('AXA Premier burns: the schedule does not settle inconsistent Chinese and English amounts', () => {
  const p = get('travel-axa');
  const i = p.key_terms.findIndex(t=>t.includes('至悠三級燒傷有版本內差異'));
  assert.ok(i >= 0);
  assert.match(p.key_terms[i], /100,000.*27%.*19頁.*120,000.*59頁.*60,000.*未能確定實賠/);
  const proof = evidenceEntries(p).filter(e=>e.kind === 'citation' && p.citations[e.index].claim_field === 'key_terms['+i+']');
  assert.ok(proof.length >= 6 && proof.every(e=>e.review && e.url.includes('n-h901-stv0324d-v1.pdf')));
  for (const [page, value] of [
    [10,/Third degree burn.*200,000.*100,000.*100,000/],
    [19,/27%.*120,000.*120,000.*60,000/],
    [59,/27%.*120,000.*60,000.*60,000/],
  ]) assert.ok(proof.some(e=>e.page === page && value.test(e.quote)), 'page '+page);
  const {row} = paired(p, '直銷｜人身意外', /至悠三級燒傷/);
  assert.match(row.limit, /燒傷.*不一.*核實/);
  assert.match(p.key_terms[4], /意外受傷或患病/);
});

test('Taiping Life: the benefit table alone does not establish cardiac day-surgery eligibility', () => {
  const product = get('medical-china-taiping-life');
  const cardiac = product.coverage.filter(row => row.item.startsWith('額外：心臟康復惠益'));
  assert.equal(cardiac.length, 6);
  for (const row of cardiac) {
    assert.equal(row.page, 43);
    assert.match(row.limit, /日間手術後90日.*心臟病住院並已出院.*單做日間手術.*先確認/);
    const { entry } = paired(product, row.item, /心臟病住院及出院/);
    assert.equal(entry.page, 33);
    assert.equal(entry.url.split('#')[0], row.source_url.split('#')[0]);
    assert.match(entry.quote.replace(/\s/g, ''), /因心臟病住院並在出院後.*註冊醫生以書面建議/);
  }
  const lasik = product.exclusions.findIndex(x => x.includes('F00062') && x.includes('LASIK'));
  assert.ok(lasik >= 0);
  const excluded = product.citations.filter(c => c.claim_field === 'exclusions[' + lasik + ']');
  assert.equal(new Set(excluded.map(c => c.url)).size, 6);
  assert.ok(excluded.every(c => c.page === 18 && c.quote.includes('LASIK')));
  const excess = product.coverage.filter(row => row.item.startsWith('額外：超額醫療保障') && row.limit.includes('共同保險20%'));
  assert.equal(excess.length, 3);
  for (const row of excess) {
    assert.match(row.limit, row.item.includes('計劃1') ? /基本180日.*基本40日/ : /基本180日.*基本90日/);
    const { entry } = paired(product, row.item, /分項限額與啟動日數/);
    assert.equal(entry.page, 30);
    assert.match(entry.quote, /超出日數限額/);
  }
});

test('CTF Life: ChampCare annual, lifetime, deductible and sharing PDF rows stay separate', () => {
  const p = get('medical-chow-tai-fook-life');
  for (const title of ['每年保障限額', '終身保障限額', '自付費', '保障分擔額']) {
    const rows = p.coverage.filter(r => r.item.startsWith(title + '（') && r.item.includes('F00077'));
    assert.equal(rows.length, 14);
    for (const r of rows) {
      const shared = /自付費|分擔額/.test(title);
      assert.equal(r.page, 43);
      assert.match(r.quote.replace(/\s/g, ''), new RegExp(title));
      assert.doesNotMatch(r.quote, /其他保障中的|[IⅠ] *\) *基本保障/);
      if (title !== '終身保障限額') assert.doesNotMatch(r.quote, /終身保障限額/);
      const { entry } = paired(p, r.item, /及適用項目（同一表列）/);
      assert.equal(entry.url, r.source_url);
      assert.equal(entry.quote.includes('其他保障'), !shared);
      if (shared) {
        const exception = paired(p, r.item, /其他保障不扣/).entry;
        assert.equal(exception.page, 38);
        assert.match(exception.quote.replace(/\s/g, ''), /保障分擔額不適用/);
      }
    }
  }
});

test('CTF Life: psychiatric inpatient eligibility, overseas exceptions and full payment exclusions', () => {
  const p = get('medical-chow-tai-fook-life');
  const rows = p.coverage.filter(r => r.item.includes('精神科治療（'));
  assert.equal(rows.length, 33);
  for (const row of rows) {
    assert.match(row.limit, /專科醫生建議在香港住院/);
    assert.equal(paired(p, row.item, /混合治療歸項/).entry.page, 18);
  }
  assert.ok(p.key_terms.some(v => /F00077.*已有病症.*級別1至5.*地域以外.*非急症.*標準計劃/.test(v)));
  const cash = p.coverage.filter(r => r.item.includes('F00064') && /全數賠償，則不給付/.test(r.limit));
  assert.equal(cash.length, 6);
  for (const r of cash) {
    const field = 'coverage[' + p.coverage.indexOf(r) + ']';
    assert.ok(p.citations.some(c => c.claim_field === field && c.page === 39 && c.quote.replace(/\s/g, '').includes('全數')));
  }
});
