import { requiresPrivatePdf } from './helpers/pdf-test-scope.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { premiumAnchor } from '../src/lib/vhis-premium-anchors.ts';
import { visiblePdfText } from '../src/lib/pdf-visible-text.ts';
import { findQuoteHighlights, evidenceEntries, resolveEvidenceFromEntries } from '../src/lib/pdf-evidence.ts';
import { chubbPolicyReferences } from '../src/lib/chubb-policy-notes.ts';
import { vhisLevelRows } from '../src/lib/vhis-levels.ts';
import { flattenProductsForPriceSort, extractItemPrice } from '../src/lib/price-sorting.ts';
import { comparableTiers, scopePlanText } from '../src/lib/plan-scope.ts';
import { flexiAt, standardAt } from '../src/lib/vhis-premium.ts';

const read = p => JSON.parse(readFileSync(p, 'utf8'));
const bases = ['S00044','F00027','F00055','F00056','F00075','F00082'];
const product = read('public/data/insurance-data.json').products.find(p => p.id === 'medical-chubb-life');
const schedules = read('public/data/vhis-premiums.json');
const proofs = Object.assign({}, ...bases.map(b => read('src/lib/generated/vhis-anchors/' + b + '.json')));
const amount = s => Number(s.replace(/^(HK|US)\$|,/g, ''));

test('Chubb Life: all 40 premium PDFs bind annual and renewal monthly cells to actual rows', { skip: requiresPrivatePdf }, async () => {
  let annual = 0, monthly = 0, smokerMid = 0;
  assert.equal(Object.keys(proofs).length, 40);
  for (const [cert, proof] of Object.entries(proofs)) {
    const bytes = readFileSync('public' + proof.localUrl);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), proof.sha256, cert);
    const task = getDocument({ data: new Uint8Array(bytes), useSystemFonts: true, verbosity: 0 });
    try {
      const pdf = await task.promise, pages = new Map();
      async function match(anchor, label) {
        assert.ok(anchor, label);
        if (!pages.has(anchor.page)) {
          const page = await pdf.getPage(anchor.page);
          pages.set(anchor.page, (await visiblePdfText(pdf, page)).items.filter(x => 'str' in x));
        }
        const layout = pages.get(anchor.page);
        assert.equal(findQuoteHighlights(layout.map(x => x.str), anchor.quote, anchor.selection, layout).status, 'matched', label);
      }
      for (let age = 0; age < proof.rows.length; age++) {
        const a = premiumAnchor(proofs, cert, proof.officialUrl, age);
        const label = cert + ' age ' + age;
        await match(a, label);
        const tokens = a.quote.trim().split(/\s+/);
        if (proof.format === 'renewal-smoking-pages') {
          const i = age < 50 ? 0 : 3;
          assert.equal(tokens[i], String(age), label);
          assert.equal(amount(a.rates[0]), amount(tokens[i+1]), label);
          assert.equal(amount(a.monthlyRate), amount(tokens[i+2]), label);
          annual++; monthly++;
          if (age < 18) assert.equal(a.smokerAnchor, undefined, label);
          else {
            const s = a.smokerAnchor;
            await match(s, label + ' smoker');
            const [printedAge, yr, mo] = s.quote.trim().split(/\s+/);
            assert.equal(printedAge, String(age), label);
            assert.equal(amount(s.rates[0]), amount(yr), label);
            assert.equal(amount(s.monthlyRate), amount(mo), label);
            annual++; monthly++;
            if (age >= 50 && age <= 67) smokerMid++;
          }
          assert.equal(a.renewalOnly, true, label);
        } else {
          const ageColumn = age >= 51 && age <= 101 ? 0 : 1;
          assert.equal(tokens[ageColumn], String(age) + (age > 81 ? '*' : ''), label);
          tokens.splice(ageColumn, 1);
          assert.deepEqual(a.rates.map(amount), tokens.map(amount), label);
          assert.equal(a.renewalOnly, age > 81, label);
          annual += a.rates.length;
        }
      }
      assert.equal(premiumAnchor(proofs, cert, proof.officialUrl, proof.rows.length), null);
    } finally { await task.destroy(); }
  }
  // 10,294 verified amounts comprise annual and monthly, not annual alone.
  assert.deepEqual({annual, monthly, smokerMid}, {annual: 8656, monthly: 1638, smokerMid: 162});
});

test('Chubb Life: every comparison rate uses the correct attained-age or nearest-birthday range', () => {
  for (const [cert, proof] of Object.entries(proofs)) {
    const at = age => premiumAnchor(proofs, cert, proof.officialUrl, age);
    for (let age = 0; age < proof.rows.length; age++) {
      const row = at(age), next = proof.nearestBirthday ? at(age + 1) : null;
      if (proof.nearestBirthday && !next) {
        assert.equal(cert.startsWith('S') ? standardAt(schedules, cert.slice(0,6), age) : flexiAt(schedules, cert, age), null, cert + ' ' + age);
        continue;
      }
      if (cert.startsWith('S')) {
        const actual = standardAt(schedules, cert.slice(0,6), age);
        for (const [i, sex] of ['male','female'].entries()) {
          const values = [amount(row.rates[i]), amount(next.rates[i])];
          const expected = values[0] === values[1] ? values[0] : [Math.min(...values), Math.max(...values)];
          assert.deepEqual(actual[sex], expected, cert + ' ' + age + ' ' + sex);
        }
      } else {
        const values = [...row.rates, ...(row.smokerAnchor?.rates ?? []), ...(next?.rates ?? [])].map(amount);
        const displayed = flexiAt(schedules, cert, age);
        assert.deepEqual([displayed.min, displayed.max, displayed.currency], [Math.min(...values), Math.max(...values), proof.currency], cert + ' ' + age);
      }
    }
  }
});

test('Chubb Life: boundaries preserve actual age versus nearest birthday and smoking', () => {
  for (const [cert, proof] of Object.entries(proofs)) {
    const at = age => premiumAnchor(proofs, cert, proof.officialUrl, age);
    for (const age of [0, 17, 18, 50, 51, 80, 81, 82, 100, 127]) {
      const a = at(age);
      if (age >= proof.rows.length) { assert.equal(a, null, cert + ' ' + age); continue; }
      assert.equal(a.ageLabel, String(age));
      assert.equal(a.renewalOnly, proof.renewalOnly || age > 81, cert + ' ' + age);
      if (proof.format === 'renewal-smoking-pages') assert.equal(Boolean(a.smokerAnchor), age >= 18);
      else assert.equal(a.nearestBirthday, true);
    }
    assert.equal(at(-1), null);
  }
});

test('Chubb Life: four reviewed 30-year bases rank; closed tiers never rank as new policies', () => {
  const cards = flattenProductsForPriceSort([product]);
  assert.deepEqual(cards.map(c => c.numericPrice), [3523, 5264, null, null, 3355, 2163]);
  const tiers = comparableTiers(product);
  for (const i of [2,3]) {
    const quote = extractItemPrice(product, tiers[i]);
    assert.equal(quote.numericPrice, null);
    assert.match(quote.priceDisplay, /只供現有保單續保/);
  }
  for (const [cert, n] of [
    ['S00044-01-000-03',3523], ['F00027-01-000-03',5264],
    ['F00075-05-000-02',3355], ['F00082-04-000-01',2163],
  ]) {
    const p = proofs[cert];
    assert.equal(amount(premiumAnchor(proofs, cert, p.officialUrl, 30).rates[0]), n, cert);
    assert.equal(p.nearestBirthday, true);
    assert.equal(p.policyForm, 'basic');
  }
  for (const cert of Object.keys(proofs).filter(c => /^F0005[56]-/.test(c))) {
    assert.ok(flexiAt(schedules, cert, 30));
    assert.equal(proofs[cert].renewalOnly, true);
  }
});

test('Chubb Life: level links retain smoking classes, paired limits and deductible conditions', () => {
  const rows = vhisLevelRows(product), entries = evidenceEntries(product);
  assert.equal(rows.length, 40);
  assert.equal(new Set(rows.map(r => r.cert)).size, 40);
  const resolve = href => resolveEvidenceFromEntries(entries, new URL(href, 'https://example.invalid').searchParams);
  for (const r of rows) {
    for (const href of [r.benefitHref, r.priceHref, ...(r.smoking ? [r.smoking.priceHref] : []), ...r.additionalLimits.map(x => x.href)]) {
      const match = resolve(href);
      assert.equal(match.status, 'matched', r.cert);
      assert.ok(match.entry.url.includes(r.cert.toLowerCase()), r.cert);
    }
    if (/^F0005[56]-/.test(r.cert)) {
      assert.match(r.premium, /非吸煙人士/);
      assert.match(r.smoking.premium, /30歲吸煙人士/);
      assert.notEqual(r.priceHref, r.smoking.priceHref);
      assert.equal(resolve(r.priceHref).entry.page, 1);
      assert.equal(resolve(r.smoking.priceHref).entry.page, 2);
    }
    if (/^F00027-0[1-8]-001-03$/.test(r.cert)) {
      assert.equal(r.additionalLimits.length, 1);
      assert.match(r.limit, /共用.*不可直接相加/);
      assert.match(r.additionalLimits[0].limit, /附加額外.*不與基礎年額相加/);
      assert.notEqual(r.benefitHref, r.additionalLimits[0].href);
    }
  }
  assert.equal(rows.filter(r => r.smoking).length, 9);
  assert.equal(rows.filter(r => /^F00027-0[1-8]-001-03$/.test(r.cert)).length, 8);
  const terms = product.key_terms.join('\n');
  assert.match(terms, /F00027.*附加保障.*80%.*病房調整因子/);
  assert.match(terms, /F00056.*自付費.*(?:31|三十一)/);
});

test('Chubb Life: eligibility, exclusions and endorsements follow the exact policy rather than a related plan', () => {
  const entries = evidenceEntries(product);
  const refs = chubbPolicyReferences(product);
  assert.equal(refs.size, 15);
  function bound(key) {
    const link = new URL(refs.get(key), 'https://example.test');
    const match = resolveEvidenceFromEntries(entries, link.searchParams);
    assert.equal(match.status, 'matched', key);
    assert.ok(match.entry.review, key);
    return match.entry;
  }
  for (const c of Object.keys(proofs).filter(c => /^F0005[56]-/.test(c))) {
    const e = bound(c);
    assert.ok(e.url.includes(c.toLowerCase() + '-supplement.pdf'));
    assert.equal(e.page, c.startsWith('F00055') ? 32 : 34);
    assert.match(e.item, /2023年4月1日/);
  }
  assert.equal(bound('homeCare').page, 31);
  assert.match(bound('homeCare').limit, /此級.*未列年度次數/);
  assert.equal(bound('brochure').page, 9);
  assert.match(bound('brochure').quote.replace(/\s/g, ''), /每保單年度30次/);
  for (const [key, path, page] of [
    ['homeCareEnglish', '/docs/brochures/vhis-f00027-01-000-03-en.pdf#page=39', 39],
    ['languageRule', '/docs/brochures/vhis-f00027-01-000-03-zh.pdf#page=4', 4],
    ['sampleEnglish', '/docs/brochures/chubb-f00027-01-000-03-bilingual-sample.pdf#page=39', 39],
    ['sampleChinese', '/docs/brochures/chubb-f00027-01-000-03-bilingual-sample.pdf#page=94', 94],
  ]) {
    const entry = bound(key);
    assert.equal(entry.url, path, key);
    assert.equal(entry.page, page, key);
    assert.match(entry.item, /F00027-01-000-03/);
    assert.match(entry.item, /居家看護/);
  }
  assert.match(bound('homeCareEnglish').quote, /30/);
  assert.match(bound('sampleEnglish').quote, /30/);
  assert.match(bound('languageRule').quote, /相同效力.*較有利保單持有人/);
  assert.doesNotMatch(bound('sampleChinese').quote, /30\s*次/);
  const changed = structuredClone(product);
  changed.citations = changed.citations.filter(c => c.url !== '/docs/brochures/vhis-f00027-01-000-03-en.pdf#page=39');
  const missing = chubbPolicyReferences(changed);
  assert.equal(missing.has('homeCareEnglish'), false);
  assert.equal(missing.has('brochure'), true);
  const exclusions = product.exclusions.join('\n');
  for (const b of ['F00055','F00056']) {
    const line = product.exclusions.find(s => s.includes(b) && s.includes('專職醫療服務'));
    assert.match(line, /註冊醫生建議.*醫療所需診斷，或不能有效以日症方式進行的傷病治療/);
  }
  assert.match(exclusions, /F00075.*緊急牙科.*31日內.*跟進/);
  assert.match(exclusions, /F00075.*中醫.*中風輔助.*門診輔助/);
  assert.doesNotMatch(exclusions, /F00082.*中風輔助/);
  const special = product.coverage.filter(c => c.item.startsWith('摯為您自付費'));
  assert.equal(special.length, 14);
  for (const c of special) assert.match(c.limit, /二級或以上且不在公司指定名單內/);
  const stroke = product.coverage.filter(c => c.item.startsWith('額外：中風康復'));
  assert.equal(stroke.length, 10);
  for (const c of stroke) assert.match(c.limit, /出院後90日內每日最多1次及每年最多30次/);
  for (const c of product.coverage) assert.doesNotMatch(c.limit, /：，|全數賠償，全數賠償/);
});

test('Chubb Life: every F00027 home care amount and annual visit limit is inside its exact reviewed PDF excerpt', { skip: requiresPrivatePdf }, async () => {
  const entries = evidenceEntries(product), baseRows = product.coverage.map((row, i) => ({row, i})).filter(({row}) => /^額外：住院後居家看護（F00027-/.test(row.item));
  const extraRows = product.coverage.map((row, i) => ({row, i})).filter(({row}) => /^附加額外：住院後居家看護（F00027-/.test(row.item));
  assert.equal(baseRows.length, 16); assert.equal(extraRows.length, 8);
  for (const {row, i} of [...baseRows, ...extraRows]) {
    const entry = entries.find(e => e.kind === 'coverage' && e.index === i);
    assert.ok(entry?.review, row.item);
    if (row.item.includes('F00027-01-000-03')) {
      assert.doesNotMatch(row.quote, /30\s*次/);
      assert.match(row.limit, /未列年度次數/);
    } else if (row.item.startsWith('附加')) {
      assert.match(row.quote, /15\s*次/);
      assert.match(row.quote, /31\s*次/);
    } else {
      assert.match(row.quote, /30\s*次/);
      assert.match(row.quote, /90\s*日/);
    }
    const file = entry.url.split('#')[0], bytes = readFileSync('public' + file);
    const task = getDocument({data:new Uint8Array(bytes), useSystemFonts:true, verbosity:0});
    try {
      const pdf = await task.promise, page = await pdf.getPage(entry.page);
      const layout = (await visiblePdfText(pdf,page)).items.filter(x => 'str' in x);
      assert.equal(findQuoteHighlights(layout.map(x => x.str), entry.quote, undefined, layout).status, 'matched', row.item);
    } finally { await task.destroy(); }
  }
});

test('Chubb home-care notice exposes six exact links and fails closed when a source is missing', async () => {
  const [{createServer}, {default: React}, {renderToStaticMarkup}, {MemoryRouter}] = await Promise.all([
    import('vite'), import('react'), import('react-dom/server'), import('react-router'),
  ]);
  const vite = await createServer({server:{middlewareMode:true,hmr:false,ws:false},appType:'custom',logLevel:'error'});
  try {
    const {ChubbHomeCareNote} = await vite.ssrLoadModule('/src/components/vhis/CertificateSourceNote.tsx');
    const render = refs => renderToStaticMarkup(React.createElement(MemoryRouter,null,React.createElement(ChubbHomeCareNote,{refs})));
    const refs = chubbPolicyReferences(product), html = render(refs);
    assert.equal((html.match(/<a /g) ?? []).length, 6);
    for (const label of ['政府中文條款','英文條款','小冊','中文','英文','語言條款']) assert.ok(html.includes(label),label);
    for (const key of ['homeCare','brochure','homeCareEnglish','languageRule','sampleEnglish','sampleChinese']) {
      const href = refs.get(key).replaceAll('&','&amp;');
      assert.ok(html.includes(`href="${href}"`),key);
    }
    assert.match(html, /同等效力/); assert.match(html, /有利保單持有人/);
    assert.match(html, /不能推定不限次數/);
    const incomplete = new Map(refs); incomplete.delete('homeCareEnglish');
    const fallback = render(incomplete);
    assert.equal((fallback.match(/<a /g) ?? []).length, 2);
    assert.match(fallback, /此級中文條款/);
    assert.doesNotMatch(fallback, /同等效力/);
    incomplete.delete('homeCare'); assert.equal(render(incomplete),'');
  } finally { await vite.close(); }
});

test('Chubb Life: annual fallback rows retain the amount and exceptions when only F00056 is selected', () => {
  const tiers = comparableTiers(product);
  const selected = tiers.find(t => t.code === 'F00056');
  const rows = product.coverage.filter(c => c.item.startsWith('標準計劃後備：'));
  assert.equal(rows.length, 8 * 12);
  for (const row of rows) {
    const scoped = scopePlanText(row.limit, selected, tiers, 'coverage')?.text;
    const normalize = text => text.normalize('NFKC').replace(/[。;\s]/gu, '');
    assert.ok(scoped, row.item);
    assert.equal(normalize(scoped), normalize(row.limit.slice(row.limit.indexOf('：') + 1)), row.item);
    assert.match(scoped, /標準計劃後備限額.*三級甲等.*無對等病房/);
  }
});

test('Chubb Life: transfer, underwriting and per-visit conditions have matching plan sources', () => {
  for (const [code, page] of [['F00075', 55], ['F00082', 48]]) {
    for (const [condition, expected] of [[/轉換計劃.*首30日.*第31日/, page], [/分層保障.*無法明確分攤/, page + 1]]) {
      const i = product.key_terms.findIndex(t => t.includes(code) && condition.test(t));
      assert.ok(i >= 0, code);
      assert.ok(product.citations.some(c => c.claim_field === 'key_terms['+i+']' && c.page === expected &&
        c.url.includes(code.toLowerCase())), code + ':' + expected);
    }
  }
  const nurses = product.coverage.filter(c => /^額外：(居家|私家)看護費保障/.test(c.item));
  assert.equal(nurses.length, 24);
  for (const row of nurses) assert.match(row.limit, /每日最多賠一次.*同次多名護士.*最高的一次/);
  const specialists = product.coverage.filter(c => c.item.includes('專科醫生費'));
  assert.equal(specialists.length, 70);
  for (const row of specialists) assert.match(row.limit, /主診註冊醫生書面建議/);
});
