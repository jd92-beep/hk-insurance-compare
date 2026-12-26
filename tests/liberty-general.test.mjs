import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evidenceEntries, reviewedFragments } from '../src/lib/pdf-evidence.ts';
import { coverageSupplementLinks } from '../src/components/product/citation/clause-source.ts';

const products = JSON.parse(readFileSync(new URL('../public/data/insurance-data.json', import.meta.url))).products;
const get = id => products.find(x => x.id === id);
const refs = (product, index) => (coverageSupplementLinks(product).get(index) ?? []).map(({ href }) =>
  Number(new URL(href, 'https://site.invalid').searchParams.get('entry')));

test('Liberty Home: annual rates by area, add-on and deductible notes are not one main premium', () => {
  const home = get('home-liberty');
  assert.deepEqual(home.citations.filter(c => c.claim_field === 'premium_range').map(c =>
    Number(c.claim_summary.match(/年繳HK\$([\d,]+)/)[1].replaceAll(',', ''))),
  [500, 600, 1000, 600, 820, 1294, 1060, 1671, 1485, 2176, 1800, 2682, 2180, 3153]);
  assert.match(home.premium_notes, /建築面積.*A年費HK\$200.*B年費HK\$780.*已含徵費.*少於500.*500或以下/);
  assert.deepEqual(refs(home, 0), [0]);
  assert.ok(refs(home, 14).includes(1));
  assert.ok(refs(home, 16).includes(2));
  assert.ok(refs(home, 18).includes(3));
  assert.match(home.coverage[18].limit, /每日HK\$300.*每年HK\$20,000.*每宗自負HK\$300.*家傭A不適用/);
});

test('Liberty Motor: the PDF order is privilege then standard, and neither column is third-party-only', () => {
  const p = get('motor-liberty');
  assert.equal(p.premium_available, false);
  assert.match(p.premium_notes, /第三及第四位.*10%/);
  assert.deepEqual(p.plan_tiers, ['標準第三者保單', '標準綜合保單', '尊貴綜合保單']);
  assert.match(p.coverage[12].limit, /不能照用/);
  assert.ok(!refs(p, 12).length);
  assert.match(p.coverage[3].limit, /保額15%.*保費總額15%.*核對批單/);
  assert.deepEqual(refs(p, 9), [4, 5, 18]);
  assert.match(p.citations[4].claim_summary, /標準.*2970 2003/);
  assert.match(p.citations[5].claim_summary, /尊貴.*3122 2250/);
  const entries = evidenceEntries(p);
  for (const [row, index, amounts] of [
    [0, 19, [['HK$100M', 'HK$100M']]],
    [1, 20, [['HK$5M', 'HK$2M']]],
    [3, 21, [['HK$100,000', 'HK$60,000']]],
    [4, 22, [['HK$20,000', 'HK$5,000']]],
    [5, 23, [['HK$20,000', 'HK$5,000'], ['HK$4,000', 'HK$1,000']]],
    [8, 24, [['HK$350,000', 'HK$100,000']]],
  ]) {
    assert.ok(refs(p, row).includes(index));
    const entry = entries.find(e => e.kind === 'citation' && e.index === index);
    assert.equal(entry.page, 3);
    const pairs = entry.review.highlight_segments;
    assert.deepEqual(pairs.map(v => v.values), amounts);
    for (const part of pairs) assert.deepEqual(part.columns, ["Privilege Policy's Exclusive Benefits", "Standard Comprehensive Policy's Benefits"]);
    const text = reviewedFragments(entry.quote, entry.review).join(' ');
    assert.match(text, /Privilege.*Standard Comprehensive/);
    for (const val of amounts.flat()) assert.ok(text.includes(val));
  }
});
