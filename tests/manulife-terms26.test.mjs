import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { comparableTiers, scopePlanText } from '../src/lib/plan-scope.ts';
import { evidenceEntries, findQuoteHighlights, reviewedFragments } from '../src/lib/pdf-evidence.ts';
import { externalCoverageReferences } from '../src/lib/external-coverage.ts';
import { extractItemPrice } from '../src/lib/price-sorting.ts';

const { products } = JSON.parse(readFileSync(new URL('../public/data/insurance-data.json', import.meta.url)));
const get = id => products.find(p => p.id === id);

test('ManuTerm: the HK$800 floor is not a quote; the 20-year entry age stops at 55', () => {
  const p = get('life-manulife');
  const tiers = comparableTiers(p);
  assert.equal(tiers.length, 2);
  for (const [i, tier] of tiers.entries()) {
    const text = index => scopePlanText(p.coverage[index].limit, tier, tiers).text;
    assert.equal(extractItemPrice(p, tier).numericPrice, null);
    assert.match(text(1), /每次調整後10個保單年度內維持不變.*繳至75歲/);
    assert.match(text(9), /身故保障.*不是承諾給付額/);
    assert.match(p.coverage[9].quote, /本計劃於保單轉換日之身故賠償額/);
    assert.match(text(3), i ? /16至55/ : /16至65/);
    assert.match(text(4), /320,000.*最低年費 HK\$800/);
    assert.match(text(5), /取較低/);
  }
  const refs = p.citations.filter(c => c.claim_field === 'coverage[0]');
  assert.ok(refs.some(c => c.quote.includes('31日內仍未繳交保費')));
  assert.ok(refs.some(c => c.quote.includes('已繳交之保費')));
});

test('IncomeShield: distinct conditions and linked external-only page cues survive plan selection', () => {
  const p = get('critical-illness-manulife');
  const entries = evidenceEntries(p);
  const tiers = comparableTiers(p);
  for (let i = 27; i <= 40; i++) {
    const item = p.coverage[i];
    const field = entries.find(e => e.kind === 'coverage' && e.index === i);
    const extra = externalCoverageReferences(p, field, entries);
    assert.ok(extra.length && extra.every(e => e.url.includes('/incomeshield-') && e.page && !e.review));
    const visible = scopePlanText(item.limit, tiers[1], tiers).text;
    assert.equal(scopePlanText(item.limit, tiers[0], tiers), null);
    if (i === 32) assert.match(visible, /預支則至少2年/);
    if (i === 33) assert.match(visible, /白血病/);
    if (i === 38) assert.match(visible, /85歲.*提早終止/);
  }
});
test('IncomeGuard: anchor a repeated percentage block to its own diagnosis row and no adjacent row', () => {
  const p = get('critical-illness-manulife');
  const source = evidenceEntries(p).find(e => e.kind === 'citation' && e.index === 110);
  const parts = source.review.highlight_segments;
  const [label, block] = parts;
  assert.match(label, /^Angioplasty/);
  assert.equal(source.quote.split(block.text).length - 1, 3);
  assert.deepEqual(reviewedFragments(source.quote, source.review), [label, block.text]);
  const before = source.quote.slice(label.length, -block.text.length);
  const runs = [label, before, block.text];
  const cells = runs.map((str, i) => ({str, height: 9, transform: [1,0,0,1,i ? 210 : 36,518]}));
  const match = layout => findQuoteHighlights(runs, source.quote, parts, layout);
  assert.deepEqual(match(cells).spans.map(span => span.start.run), [0, 2]);
  assert.equal(findQuoteHighlights(runs, source.quote, [label, block.text]).status, 'ambiguous');
  assert.equal(findQuoteHighlights(runs, source.quote, [label, {...block,after:'missingcontextanchor'}]).status, 'not-found');
  cells[2].transform[5] = 443;
  assert.equal(match(cells).status, 'not-found');
});

test('IncomeGuard / IncomeShield: label the shared caps, the lock window and each plan’s sources', () => {
  const p = get('critical-illness-manulife'), tiers = comparableTiers(p);
  const entries = evidenceEntries(p);
  assert.match(p.coverage[5].limit, /加護合計另限.*80%.*分開/);
  for (const i of [11, 35]) assert.match(p.coverage[i].limit, /較低者.*2,000,000.*250,000 扣除/);
  assert.match(p.coverage[11].limit, /扣減不計指定早期/);
  assert.doesNotMatch(p.coverage[35].limit, /扣減不計指定早期/);
  for (const i of [19, 42]) assert.match(p.coverage[i].limit, /31日內.*書面.*不可撤回/);
  for (const i of [41, 42, 43]) {
    const term = p.coverage[i];
    assert.equal(scopePlanText(term.limit, tiers[0], tiers), null);
    assert.ok(scopePlanText(term.limit, tiers[1], tiers)?.text);
    const e = entries.find(v => v.kind === 'coverage' && v.index === i);
    const extra = externalCoverageReferences(p, e, entries);
    assert.ok(extra.length > 0 && extra.every(v => v.page && v.url.includes('/incomeshield-') && !v.review));
  }
  assert.match(p.coverage[41].limit, /嚴重危疾獲賠後不再支付/);
  assert.match(p.coverage[43].limit, /發出後首90日內均未發現/);
  assert.match(p.coverage[34].quote, /持續守護保障\+（見註10）/);
});
