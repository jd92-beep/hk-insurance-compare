import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { premiumAnchor } from '../src/lib/vhis-premium-anchors.ts';
import { wordingAnchor, wordingSupplements } from '../src/lib/vhis-wording.ts';

const read = f => JSON.parse(readFileSync(f));
const registry = read('public/data/vhis-plans.json');
const grid = read('public/data/vhis-premiums.json');
const n = s => Number(s.replace(/^(?:HK|US)\$/, '').replaceAll(',', ''));
const proofs = base => read('src/lib/generated/vhis-anchors/' + base + '.json');

const product = read('public/data/insurance-data.json').products.find(row => row.id === 'medical-sun-life');

test('Sun Life: current WeHealth schemes, age basis and all government annual/monthly cells', () => {
  let count = 0;
  for (const base of ['S00018', 'F00026', 'F00063', 'F00066']) {
    const plan = [...registry.standard_plans, ...registry.flexi_products].find(row => row.cert_base === base);
    const p = proofs(base);
    const split = base === 'S00018' || base === 'F00026';
    assert.equal(Object.keys(p).length, base === 'S00018' ? 1 : split ? 2 : 4);
    for (const { cert_no: c, plan_doc_url: url, premium_doc_url: tariff } of plan.levels || [plan]) {
      if (base === 'F00026') assert.match(c, /-03$/);
      const wording = wordingAnchor(c, url);
      assert.ok(wording.quote.includes('每年保障限額'));
      assert.equal(wordingSupplements(c, url).length, 2);
      const cap = product.coverage.find(row => row.item === '每年保障限額（' + c + '）');
      assert.equal(cap.quote, wording.quote);
      assert.equal(cap.page, wording.page);
      assert.equal(cap.source_url, wording.localUrl + '#page=' + wording.page);
      const note = split ? c.startsWith('S') ? '420,000' : c.endsWith('001-03') ? '800,000' : '500,000'
        : base === 'F00063' ? '10,000,000' : '5,000,000';
      assert.ok(cap.quote.endsWith('$' + note));
      assert.ok(cap.limit.includes('HK$' + note));
      for (let age = 0; age < (split ? 100 : 121); age++) {
        for (const monthly of [false, true]) {
          const marker = premiumAnchor(p, c, tariff, age, undefined, false, monthly);
          assert.equal(marker.ageLabel, String(age) + (age === 120 ? '+' : ''));
          assert.equal(marker.page, monthly ? 3 : 1);
          assert.equal(marker.effectiveDate, base === 'F00026' ? '2026-10-01' : '2026-04-01');
          assert.equal(marker.renewalOnly, age > 80);
          const amounts = marker.rates.map(n);
          assert.equal(amounts.length, split ? 2 : 1);
          if (!split) assert.deepEqual(marker.selection, { firstCell: Math.floor(age / 51) * 2, cellCount: 2 });
          if (!monthly) {
            if (base === 'S00018') {
              assert.deepEqual(amounts, [grid.standard[base].male[age], grid.standard[base].female[age]]);
            } else {
              const lo = Math.min(...amounts), hi = Math.max(...amounts);
              assert.deepEqual(grid.flexi[c].annual[age], lo === hi ? lo : [lo, hi]);
            }
          }
          count++;
        }
      }
      assert.equal(premiumAnchor(p, c, tariff, split ? 100 : 121), null);
      assert.equal(premiumAnchor(p, c, tariff + '?wrong', 30), null);
    }
  }
  assert.equal(count, 2536);
});

test('Sun Life: 28 issuer calculator prices, sex order, deductibles and evidence', () => {
  const check = (base, rows) => {
    const p = proofs(base);
    for (const [j, [cert, data]] of Object.entries(p).entries()) {
      for (const [idx, age] of [30, 60].entries()) {
        const marker = premiumAnchor(p, cert, data.officialUrl, age);
        assert.deepEqual(marker.rates.map(n), rows[j][idx]);
        const c = product.citations.find(row => row.claim_summary.includes(cert + '，') &&
          row.claim_summary.includes(age + '歲（已屆年齡）年繳標準保費'));
        assert.equal(c.quote, marker.quote);
        for (const rate of marker.rates) assert.ok(c.claim_summary.includes(rate));
      }
    }
  };
  check('S00018', [[[1766, 2118], [6204, 6402]]]);
  check('F00026', [[[2792, 3315], [9840, 10093]], [[3867, 4608], [14493, 14301]]]);
  check('F00063', [[[13577],[40932]],[[6170],[20341]],[[4336],[14508]],[[3548],[12189]]]);
  check('F00066', [[[8958],[29799]],[[4169],[15546]],[[3065],[10571]],[[2555],[9420]]]);
  assert.doesNotMatch(product.plan_tiers.join(' '), /滿心/);
  assert.equal(product.coverage.filter(r => r.item.includes('港稱心') && r.item.startsWith('居家看護') &&
    r.quote.includes('每日$800') && r.quote.includes('最多30日')).length, 2);
  assert.equal(product.coverage.filter(r => r.item.startsWith('指定嚴重疾病自付費豁免')).length, 3);
  const c = 'F00063-01-000-01', p = proofs('F00063');
  p[c].rows[60] = p[c].rows[61];
  assert.equal(premiumAnchor(p, c, p[c].officialUrl, 60), null);
});

test('Prestige in the high-end directory keeps the same clauses and directly links the priced level', async () => {
  const {flattenProductsForPriceSort} = await import('../src/lib/price-sorting.ts');
  const p = read('public/data/insurance-data.json').products.find(row => row.id === 'high-end-sun-life-prestige');
  assert.deepEqual(p.coverage, product.coverage.filter(r => r.limit.startsWith('永明港卓越醫療保 F00063：')));
  assert.equal(p.coverage.length, 47);
  assert.equal(p.exclusions.length, 14);
  assert.deepEqual(p.key_terms, product.key_terms.filter(t => t.startsWith('永明港卓越醫療保 F00063：')));
  assert.equal(p.key_terms.length, 22);
  assert.match(p.coverage[3].limit, /澳洲、新西蘭/);
  assert.match(p.key_terms[21], /只列部分合資格醫院/);
  assert.ok(p.citations.some(c => c.claim_field === 'key_terms[21]' && c.page === 1 && /mainland-hospitals/.test(c.url)));
  assert.deepEqual(p.exclusions, product.exclusions.filter(x => x.startsWith('永明港卓越醫療保 F00063：')));
  assert.match(p.key_terms[20], /同時或在受保人死亡後14天內死亡.*先於受保人身故處理/);
  assert.ok(p.citations.some(c => c.claim_field === 'key_terms[20]' && c.page === 35 &&
    /vhis-f00063-01-000-01-zh\.pdf#page=35$/.test(c.url) &&
    /同時死亡.*死亡後十四\(14\)天內死亡.*死亡之前身故/.test(c.quote)));
  assert.equal(p.premium_available, true);
  const {vhisLevelRows} = await import('../src/lib/vhis-levels.ts');
  const levels = vhisLevelRows(p);
  assert.equal(levels.length, 4);
  for (const [i, row] of levels.entries()) {
    assert.equal(row.cert, 'F00063-0' + (i+1) + '-000-01');
    assert.ok(row.premium.startsWith(row.cert + '，'));
    assert.ok(row.premium.includes(['13,577','6,170','4,336','3,548'][i]));
    assert.ok(row.limit.includes('HK$10,000,000'));
    assert.notEqual(row.priceHref, row.benefitHref);
  }
  const bad = structuredClone(p);
  const shared = bad.coverage.find(c => c.limit.includes('：各自付費選項，'));
  shared.limit = shared.limit.replace('各自付費選項', '個別級別');
  assert.deepEqual(vhisLevelRows(bad), []);
  const [item] = flattenProductsForPriceSort([p]);
  assert.equal(item.priceCertificate, 'F00063-04-000-01');
  assert.equal(item.numericPrice, 3548);
  assert.match(item.priceDisplay, /80,000 港元自付費/);
  const w = wordingAnchor(item.priceCertificate, item.pricePlanSource, undefined, 30);
  const level = p.coverage.find(row => row.item === '每年保障限額（' + item.priceCertificate + '）');
  assert.equal(w.officialUrl, item.pricePlanSource);
  assert.equal(w.localUrl + '#page=' + w.page, level.source_url);
  assert.equal(w.quote, level.quote);
  assert.ok(level.limit.includes(w.caption));
  assert.equal(wordingAnchor('F00063-01-000-01', item.pricePlanSource, undefined, 30), null);
  const price = premiumAnchor(proofs('F00063'),item.priceCertificate,item.priceSource,30);
  assert.equal(n(price.rates[0]),item.numericPrice);
});

test('Sun Life: distinguish approval, designated hospital eligibility and the Prestige exception', () => {
  for (const code of ['F00063', 'F00066']) {
    const terms = product.key_terms.filter(item => item.includes(code + '：'));
    const condition = terms.find(item => item.includes('內地就醫'));
    assert.match(condition, /未事前獲批.*標準表.*名單內醫院按本計劃賠/);
    if (code === 'F00063') assert.match(condition, /第2\(d\)節.*普通部或貴賓部.*明訂例外/);
    else assert.match(condition, /未列三甲醫院私人病房例外/);
    const list = terms.find(item => item.includes('只列部分合資格醫院'));
    assert.match(list, /理賠時核實/);
    const source = product.citations.find(c => c.claim_summary === list && c.quote.includes('核實該醫院資格'));
    assert.equal(source.page, 1);
    assert.match(source.url, /sun-life-mainland-hospitals-.*\.pdf#page=1$/);
  }
});

test('Sun Life: theatre and anaesthesia fees require a payable surgeon fee; separately charged devices are not theatre fees', () => {
  const matched = product.coverage.filter(c => /^(手術室費|麻醉科醫生費)/.test(c.item));
  assert.equal(matched.length, 10);
  for (const row of matched) {
    const key = 'coverage[' + product.coverage.indexOf(row) + ']';
    const quotes = product.citations.filter(c => c.claim_field === key).map(c => c.quote).join('').replace(/\s/g, '');
    assert.match(row.limit, /須外科醫生費可獲賠償/);
    assert.match(quotes, /外科醫生費可獲賠償/);
    if (row.item.startsWith('手術室費')) {
      assert.match(row.limit, /按雜項開支處理/);
      assert.match(quotes, /額外手術用具/);
    }
    if (/F00026|S00018/.test(row.limit)) assert.match(row.limit, /上限.*35%/);
  }
});
