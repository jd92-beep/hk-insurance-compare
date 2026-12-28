import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sourceTarget, sourceHref, findQuote, findQuoteHighlights, isScanRegion, evidenceEntries, evidenceHref, resolveEvidence } from '../src/lib/pdf-evidence.ts';

test('verified premium cells require the exact whole row and isolate the requested pair', () => {
  const cells = ['552.00', '1', '1,080.00', '51', '281.00', '1', '551.00', '51'];
  const quote = cells.join(' ');
  const select = {firstCell: 0, cellCount: 2};
  const page = ['552.00', '10', ...cells];
  const hit = findQuoteHighlights(page, quote, select);
  assert.equal(hit.status, 'matched');
  assert.deepEqual(hit.spans.map(x => x.start.run), [2, 3]);
  assert.equal(findQuoteHighlights([...cells, ...cells], quote, select).status, 'ambiguous');
  assert.equal(findQuoteHighlights(['1552.00', ...cells.slice(1)], quote, select).status, 'not-found');
  assert.equal(findQuoteHighlights(page, quote, {firstCell: 7, cellCount: 2}).status, 'not-found');
  assert.equal(findQuoteHighlights(page, '552.00 1', select).status, 'no-quote');
});
import { findCoverageHeading } from '../src/lib/pdf-coverage-heading.ts';

test('document addresses reject script URLs, protocol-relative paths and traversal', () => {
  for (const value of ['javascript:alert(1)', '//evil.test/a.pdf', '/docs/brochures/../secret.pdf', '/docs/brochures/%2e%2e/secret.pdf', '/docs/brochures/a%2fb.pdf', '/docs/brochures/a\\b.pdf']) assert.equal(sourceTarget(value), null);
  assert.deepEqual(sourceTarget('/docs/brochures/a.pdf#page=4', 7), { url: '/docs/brochures/a.pdf', page: 7, local: true });
  assert.equal(sourceTarget('/docs/brochures/a.pdf#page=0').page, 1);
  assert.equal(sourceTarget('https://example.com/policy').local, false);
});
test('outside PDF links retain their proven page and other source fragments', () => {
  assert.equal(sourceHref('https://insurer.example/plan.pdf#page=48', 48), 'https://insurer.example/plan.pdf#page=48');
  assert.equal(sourceHref('https://insurer.example/pdf?product=plan#page=62', 62), 'https://insurer.example/pdf?product=plan#page=62');
  assert.equal(sourceHref('https://insurer.example/product#coverage', 2), 'https://insurer.example/product#coverage');
});
test('only a unique normalized literal quotation is highlighted across text runs', () => {
  assert.equal(findQuote(['海外醫療', '費用最高', ' HK$1,000,000'], '海外醫療費用最高 HK$1,000,000').status, 'matched');
  assert.equal(findQuote(['Total indemnity HK$5,000'], 'Maximum HK$5,000').status, 'not-found');
  assert.equal(findQuote(['long quotationlong quotation'], 'long quotation').status, 'ambiguous');
  assert.equal(findQuote([''], 'long quotation').status, 'no-text');
  assert.equal(findQuote(['some words'], '').status, 'no-quote');
});

const textRun = (str, x, y, width = str.length * 9) =>
  ({ str, dir: 'ltr', transform: [9, 0, 0, 9, x, y], width, height: 9 });
const viewport = { scale: 1, userUnit: 1, convertToViewportPoint: (x, y) => [x, y] };

test('coverage labels follow the visible numbered cell without selecting interleaved amounts or descriptions', () => {
  const quote = '賠償在旅程中受保人攜帶及屬於受保人的物品';
  const items = [
    textRun('10.', 50, 594, 12),
    textRun('20,000', 186, 594),
    textRun('行李保障', 68, 594.4),
    textRun(quote, 339, 594.4),
    textRun('9. 行李延誤保障', 50, 565),
  ];
  const anchor = findQuote(items.map(item => item.str), quote);
  assert.equal(anchor.status, 'matched');
  assert.deepEqual(findCoverageHeading({ items }, viewport, anchor, { label: '行李保障（包括手提電話）' }), [
    { start: { run: 0, offset: 0 }, end: { run: 0, offset: 3 } },
    { start: { run: 2, offset: 0 }, end: { run: 2, offset: 4 } },
  ]);
  items[0] = textRun('10.2', 50, 594, 16);
  assert.equal(findCoverageHeading({ items }, viewport, anchor, { label: '行李保障' })[0].end.offset, 4);
  items[0] = textRun('10.', 50, 594, 12);
  items.push(textRun('20. 行李保障', 50, 628));
  assert.equal(findCoverageHeading({ items }, viewport, anchor, { label: '行李保障' }), undefined);
  assert.equal(findCoverageHeading({ items }, viewport, anchor, { label: '行李保障', reviewedText: '10. 行李保障' }).length, 2);
  items.push(textRun('10. 行李保障', 50, 655));
  assert.equal(findCoverageHeading({ items }, viewport, anchor, { label: '行李保障', reviewedText: '10. 行李保障' }), undefined);
});

test('an exact reviewed alert label must be wholly inside a unique quote when it repeats', () => {
  const items = [
    textRun('取消', 48, 56), textRun('「黑色」', 48, 70), textRun('/', 83, 70, 4), textRun('「紅色」外遊警示', 82, 70),
    textRun('100%/50%', 322, 70), textRun('提早結束', 48, 102),
    textRun('「黑色」/「紅色」外遊警示', 48, 116), textRun('100%/50%', 322, 116),
  ];
  const reviewedText = '「黑色」/「紅色」外遊警示';
  const read = (quote, signed = true) => {
    const match = findQuote(items.map(item => item.str), quote);
    assert.equal(match.status, 'matched');
    return findCoverageHeading({items}, viewport, match, {label:reviewedText, reviewedText:signed ? reviewedText : undefined});
  };
  const first = '取消' + reviewedText + '100%/50%';
  const second = '提早結束' + reviewedText + '100%/50%';
  assert.deepEqual(read(first).map(x => x.start.run), [1, 2, 3]);
  assert.deepEqual(read(second).map(x => x.start.run), [6]);
  assert.equal(read(first, false), undefined);
  assert.equal(read(first + second), undefined);
  assert.equal(read('提早結束「黑色」/「紅色」外遊'), undefined);
  assert.equal(read('取消「黑色」/「紅色」'), undefined);
});

test('a smaller numbered marker does not truncate the reviewed S00043 outpatient label', () => {
  const items = [
    { ...textRun('(k)', 43.44, 497, 12), height: 8.04 },
    { ...textRun('入院前或出院後 / 日間手術前後的', 64.68, 498.44, 142), height: 9.48 },
    textRun('每次 $580', 335, 491),
    { ...textRun('門診護理', 64.68, 514.88, 38), height: 9.48 },
    textRun('跟進門診', 299, 523),
  ];
  const anchor = findQuote(items.map(item => item.str), items[2].str);
  const review = {label:'門診護理', reviewedText:'(k)入院前或出院後/日間手術前後的\n門診護理'};
  const get = () => findCoverageHeading({items}, viewport, anchor, review);
  assert.deepEqual(get().map(x => x.start.run), [0, 1, 3]);
  items.push(textRun('另一項', 64.68, 509));
  assert.equal(get(), undefined);
  items.pop();
  items[3] = textRun('門診護理', 299, 514.88);
  assert.equal(get(), undefined);
});

test('explicit wrapping follows only the next lines of one reviewed heading', () => {
  const items = [textRun('(d) 出院後門診輔', 78, 100), textRun('每保單年度 HK$6,000', 235, 100),
    textRun('助保障', 96, 111)];
  const anchor = findQuote(items.map(item => item.str), items[1].str);
  const review = {label:'門診輔助保障', reviewedText:'(d) 出院後門診輔\n助保障'};
  const get = () => findCoverageHeading({items}, viewport, anchor, review);
  assert.deepEqual(get().map(x => x.start.run), [0, 2]);
  items[2] = textRun('助保障', 235, 111);
  assert.equal(get(), undefined);
  items[2] = textRun('助保障', 96, 149);
  assert.equal(get(), undefined);
  items[2] = textRun('助保障', 96, 111);
  items.push(textRun('(d) 出院後門診輔',78,200), textRun('助保障',96,211));
  assert.equal(get(), undefined);
});

test('a wrapped S00035 heading stops at the independently aligned price column', () => {
  const first = '(k) 入院前或出院後 / 日間手術前後的門';
  const items = [
    textRun('每保單年度$80,000', 232, 88),
    textRun(first, 40, 100, 180),
    textRun('診護理', 53, 112),
    textRun('每次', 232, 100),
    textRun('$580', 250, 100),
    textRun('住院前最多1次', 232, 112),
  ];
  const heading = () => findCoverageHeading({ items }, viewport,
    { start: { run: 1, offset: 0 }, end: { run: 5, offset: 7 } },
    { label: '住院或日間手術前後門診', reviewedText: first + '\n診護理' });
  assert.deepEqual(heading().map(s => s.start.run), [1, 2]);
  items[3] = textRun('其他', 232, 100);
  assert.equal(heading(), undefined);
  items[3] = textRun('每次', 232, 100);
  items[0] = textRun('每保單年度$80,000', 243, 88);
  assert.equal(heading(), undefined);
});

test('an otherwise exact label elsewhere on a page is not a coverage anchor', () => {
  const quote = '賠償在旅程中受保人攜帶及屬於受保人的物品';
  const items = [textRun('行李保障', 50, 200), textRun(quote, 339, 594)];
  const anchor = findQuote(items.map(item => item.str), quote);
  assert.equal(anchor.status, 'matched');
  assert.equal(findCoverageHeading({ items }, viewport, anchor, { label: '行李保障' }), undefined);
});
test('reviewed fragments stay inside the exact annual-limit row even if an amount repeats', () => {
  const { products } = JSON.parse(readFileSync(new URL('../public/data/insurance-data.json', import.meta.url)));
  const product = products.find(row => row.id === 'medical-bolttech');
  const entry = evidenceEntries(product).find(row => row.kind === 'coverage' && row.item === '每年保障限額（S00012）');
  assert.equal(entry.page, 31);
  assert.equal(entry.review.coverage_heading, '保障項目(a) – (l) 的每年保障限額');
  assert.match(entry.quote, /每保單年度\s*\$420,000/);
  const runs = ['其他限額', '保障項目', '(a) – (l)', '的', '每年保障', '限', '額', '每保單年度', '$420,000',
    '保障項目(a) – (l) 的終身保障限額', '無', '每保單年度', '$420,000'];
  const chosen = [entry.review.coverage_heading, '每保單年度 $420,000'];
  assert.deepEqual(findQuoteHighlights(runs, entry.quote, chosen), {
    status: 'matched',
    spans: [
      { start: { run: 1, offset: 0 }, end: { run: 6, offset: 1 } },
      { start: { run: 7, offset: 0 }, end: { run: 8, offset: 8 } },
    ],
  });
  const items = runs.map((s, i) => textRun(s, i === 1 ? 40 : 310, 90 + i * 14));
  items[1] = textRun(entry.review.coverage_heading, 40, 104);
  const head = findCoverageHeading({items}, viewport, findQuote(runs, entry.quote),
    {label:entry.item, reviewedText:entry.review.coverage_heading});
  assert.deepEqual(head.map(span => span.start.run), [1]);
  assert.equal(findQuoteHighlights(runs, entry.quote, [runs[9]]).status, 'not-found');
});
test('reviewed scan regions must be finite, non-empty and inside the page', () => {
  const region = { x: 0.1, y: 0.5, width: 0.8, height: 0.03 };
  assert.equal(isScanRegion(region), true);
  for (const invalid of [null, {}, { ...region, x: -0.1 }, { ...region, x: 0.5 }, { ...region, y: Infinity }, { ...region, height: 0 }]) {
    assert.equal(isScanRegion(invalid), false);
  }
});
test('evidence deep links are bound to record content, not arbitrary query text', () => {
  const product = { id: 'test', coverage: [{ item: '醫療', limit: 'HK$1,000', source_url: '/docs/brochures/a.pdf', page: 2, quote: 'Medical expenses HK$1,000' }], citations: [] };
  const entry = evidenceEntries(product)[0];
  const query = new URL(evidenceHref(product.id, entry), 'https://example.test').searchParams;
  assert.equal(resolveEvidence(product, query).entry?.quote, entry.quote);
  product.coverage[0].limit = 'HK$2,000';
  assert.equal(resolveEvidence(product, query).status, 'changed');
  query.set('entry', '-1'); assert.equal(resolveEvidence(product, query).status, 'missing');
});
test('an approved excerpt stops qualifying if its claim, PDF bytes or plan scope change', () => {
  const { products } = JSON.parse(readFileSync(new URL('../public/data/insurance-data.json', import.meta.url)));
  const product = products.find(row => row.id === 'travel-fwd');
  const relevant = row => evidenceEntries(row).find(entry => entry.kind === 'coverage' && entry.index === 1);
  const entry = relevant(product);
  assert.ok(entry.review);
  assert.equal(evidenceEntries(product, { [entry.url.split('#')[0]]: 'a'.repeat(64) }).find(row => row.index === 1 && row.kind === 'coverage').review, undefined);
  assert.ok(!relevant({ ...product, plan_tiers: [...product.plan_tiers, '未核對級別'] }).review);
  const coverage = [...product.coverage];
  coverage[1] = { ...coverage[1], limit: '更新摘要後要再核對' };
  assert.ok(!relevant({ ...product, coverage }).review);
});

test('a page-break co-insurance row needs its unique heading anchor but must not paint the following benefit', () => {
  const runs = ['共同保險', '20%', 'III. 額外保障'];
  const quote = runs.join(' ');
  const row = ['共同保險20%'];
  const result = findQuoteHighlights(runs, quote, row);
  assert.equal(result.status, 'matched');
  assert.deepEqual(result.spans, [{start: {run: 0, offset: 0}, end: {run: 1, offset: 3}}]);
  assert.equal(findQuoteHighlights(runs, row[0], row).status, 'no-quote');
  assert.equal(findQuoteHighlights(runs, quote, ['20%']).status, 'no-quote');
  assert.equal(findQuoteHighlights([...runs, ...runs], quote, row).status, 'ambiguous');
  assert.equal(findQuoteHighlights(['共同保險', '120%', runs[2]], quote, row).status, 'not-found');
});


test('a short percentage needs a complete table anchor, adjoining cells and its selected long label', () => {
  const label = 'The amount is doubled for female insured person';
  const runs = ['Disfigurement of outward appearance.', label, 'Permanent loss of hair due to accident', '15%', '12%', '3%', '2%'];
  const match = (r, parts) => findQuoteHighlights(r, r.join(' '), parts);
  const hit = match(runs, [label, '3%']);
  assert.equal(hit.status, 'matched');
  assert.deepEqual(hit.spans.map(s => s.start.run), [1, 5]);
  assert.equal(match(runs, ['3%']).status, 'no-quote');
  assert.equal(match(runs, [label, '5%']).status, 'no-quote');
  assert.equal(match(runs, [label, '2%']).status, 'no-quote');
  assert.equal(match([...runs, '3%'], [label, '3%']).status, 'ambiguous');
  assert.equal(match([label, '15%', '3%', '2%'], [label, '3%']).status, 'no-quote');
  assert.equal(findQuote(runs, '3%').status, 'no-quote');
});

test('Signed iHome headings can start after a control separator, not after another word or in the wrong passage', () => {
  const items = [
    textRun('12.', 43, 755, 15),
    textRun('\u0003', 58, 755, 3),
    textRun('租客法律責任', 61, 755, 60),
    textRun('為家居財物保障最高賠償額的10%', 195, 755, 150),
  ];
  const review = { label: '租客法律責任', reviewedText: '租客法律責任' };
  const anchor = findQuote(items.map(item => item.str), items[2].str + items[3].str);
  assert.equal(anchor.status, 'matched');
  const heading = () => findCoverageHeading({ items }, viewport, anchor, review);
  assert.deepEqual(heading(), [{ start: { run: 2, offset: 0 }, end: { run: 2, offset: 6 } }]);
  assert.equal(findCoverageHeading({ items }, viewport, { ...anchor, start: { run: 3, offset: 0 } }, review), undefined);
  assert.equal(findCoverageHeading({ items }, viewport, { ...anchor, end: { run: 2, offset: 4 } }, review), undefined);
  items[0] = textRun('不保',43,755,15);
  assert.equal(heading(), undefined);
  items[0] = textRun('12.',43,755,15);
  items[1] = textRun('不',58,755,3);
  assert.equal(heading(), undefined);
});
