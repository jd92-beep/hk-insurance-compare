import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { comparableTiers, scopePlanText } from '../src/lib/plan-scope.ts';

const { products } = JSON.parse(readFileSync(new URL('../public/data/insurance-data.json', import.meta.url)));

// Each set is intentionally limited to eligible plans. The full series
// disclosure isn't a substitute for conditions missing after selection.
const clauses = [
  ['travel-starr', 'coverage', 10, '最多連續7晚', [0, 1, 2]],
  ['travel-starr', 'coverage', 11, '最多連續5晚', [0, 1, 2]],
  ['accident-zurich', 'coverage', 2, '工具起計2小時內', [0]],
  ['domestic-helper-qbe', 'key_terms', 5, '按新家傭批註另核生效日', [0]],
  ['home-zurich', 'coverage', 26, '09:00至21:00', [1]],
  ['critical-illness-sun-life', 'coverage', 4, '400,000', [0]],
  ['critical-illness-sun-life', 'coverage', 19, '27種兒童疾病', [1, 2]],
  ['critical-illness-sun-life', 'coverage', 19, '50,000', [1, 2]],
  ['travel-allianz', 'coverage', 17, '不含第12.3節', [1, 2]],
  ['critical-illness-axa', 'key_terms', 1, '其他貨幣及條款', [0, 1]],
  ['motor-boc-group-insurance', 'coverage', 9, '500萬', [0, 1]],
  ['domestic-helper-boc-group-insurance', 'coverage', 9, '指定疾病等除外', [1, 2]],
  ['domestic-helper-boc-group-insurance', 'coverage', 14, '最高額全數賠付後終止此項', [1, 2]],
  ['travel-bolttech', 'coverage', 13, '臨時與永久證件只賠一種', [1, 2]],
  ['travel-bolttech', 'key_terms', 30, '6月檔舊址勿用', [0, 1, 2]],
  ['motor-dah-sing', 'key_terms', 12, '非己方過失', [0, 1]],
  ['travel-fwd', 'coverage', 13, '臨時與永久證件只賠一種', [1, 2]],
  ['travel-fwd', 'key_terms', 42, '6月檔舊址勿用', [0, 1, 2]],
  ['motor-fwd', 'key_terms', 13, '另購商業第三者責任', [0, 1]],
  ['motor-aig', 'key_terms', 5, '首年全損', [1]],
  ['topup-axa-smart-excess', 'key_terms', 12, '另受100歲', [1]],
  ['critical-illness-axa', 'key_terms', 4, '否則保單', [1]],
  ['critical-illness-boc-life', 'key_terms', 2, '51至60歲', [0]],
  ['motor-fwd', 'coverage', 6, '修妥或失車尋回', [0]],
  ['life-hsbc-life', 'coverage', 17, '與末期疾病保障以較早者為準', [2]],
];

for (const [id, kind, index, qualifier, applicable] of clauses) {
  test(id + ': keep “' + qualifier + '” only in its own plan(s)', () => {
    const p = products.find(p => p.id === id);
    const tiers = comparableTiers(p);
    const value = p[kind][index];
    const field = kind === 'coverage' ? 'coverage' : 'term';
    const text = value.limit ?? value;
    assert.ok(text.includes(qualifier));
    assert.deepEqual(tiers.flatMap((tier, j) =>
      scopePlanText(text, tier, tiers, field)?.text.includes(qualifier) ? [j] : []), applicable);
  });
}

test('do not carry bare amounts, a premium or a new plan into a disease qualifier', () => {
  const tiers = comparableTiers(products.find(p => p.id === 'critical-illness-sun-life'));
  const own = tiers[0];
  const start = own.name + '：承保至18歲。';
  const scope = (text, field = 'coverage') => scopePlanText(start + text, own, tiers, field)?.text ?? '';
  assert.match(scope('27種兒童疾病合計最多 HK$20,000。'), /20,000/);
  for (const other of ['27,000港元', 'US$27,000', '27.5%', '27種兒童疾病只適用於' + tiers[2].name]) {
    assert.doesNotMatch(scope(other), /27/);
  }
  assert.doesNotMatch(scope('27種兒童疾病合計最多 HK$20,000。', 'premium'), /27/);
});

// A product-specific paragraph marked with exactly one plan name must
// survive selection in full, including a condition after punctuation or
// starting with a number. Multi-plan legends are tested separately above.
test('a single named plan keeps every condition and limit after selection', () => {
  const compact = text => text.normalize('NFKC').toLowerCase().replace(/[。\s;.:,]/gu, '');
  const misses = [];
  let checks = 0;
  for (const product of products) {
    const tiers = comparableTiers(product);
    if (tiers.length < 2) continue;
    const labels = tier => [tier.isVhis ? tier.name + ' ' + tier.code : tier.name, tier.fullName]
      .filter(Boolean).map(s => s + '：');
    for (const kind of ['coverage', 'key_terms', 'exclusions']) {
      for (const [index, row] of (product[kind] ?? []).entries()) {
        const text = typeof row === 'string' ? row : row.limit;
        if (!text) continue;
        const marked = tiers.filter(tier => labels(tier).some(label => text.includes(label)));
        if (marked.length !== 1) continue;
        const tier = marked[0];
        const label = labels(tier).find(label => text.startsWith(label));
        if (!label) continue;
        const selected = scopePlanText(text, tier, tiers, kind === 'coverage' ? 'coverage' : 'term');
        checks++;
        if (!compact(selected?.text ?? '').includes(compact(text.slice(label.length)))) {
          misses.push(product.id + ' ' + kind + '[' + index + '] ' + tier.name);
        }
      }
    }
  }
  assert.ok(checks > 0, 'expected the full single-plan audit, got ' + checks);
  assert.deepEqual(misses, []);
});

// Verify explicitly named paragraphs in a multi-plan row too. Do not
// assign a shared tail to a tier, or demand a term marked not applicable.
test('a multi-plan row keeps each named qualification with the right tier', () => {
  const compact = s => s.normalize('NFKC').replace(/[\s;,，:：。、；]/gu, '').toLowerCase();
  const misses = [];
  let count = 0;
  for (const product of products) {
    const tiers = comparableTiers(product);
    if (tiers.length < 2) continue;
    const titles = tiers.flatMap(tier => [
      tier.isVhis ? tier.name + ' ' + tier.code : tier.name,
      tier.fullName, tier.fullName.split(/[（(]/)[0].trim(),
    ].filter(Boolean).map(title => [title + '：', tier])).sort(([a], [b]) => b.length - a.length);
    for (const key of ['coverage', 'key_terms', 'exclusions']) {
      for (const [index, row] of (product[key] ?? []).entries()) {
        const text = row.limit ?? row;
        const parts = [];
        let part;
        for (const block of text.split(/(?<=[。；\n])/)) {
          const title = titles.find(([name]) => block.trim().startsWith(name));
          if (title) {
            part = { tier: title[1], value: block.trim().slice(title[0].length) };
            parts.push(part);
          } else if (/^(適用條件|所有計劃均適用)：/.test(block.trim())) {
            part = undefined;
          } else if (part) {
            part.value += block;
          }
        }
        if (parts.length < 2) continue;
        for (const { tier, value } of parts) {
          if (key !== 'coverage' && /^(不適用|不包括)$/.test(compact(value))) continue;
          const scoped = scopePlanText(text, tier, tiers, key === 'coverage' ? 'coverage' : 'term');
          count++;
          if (!compact(scoped?.text ?? '').includes(compact(value))) {
            misses.push([product.id, key, index, tier.name]);
          }
        }
      }
    }
  }
  assert.ok(count > 0);
  assert.deepEqual(misses, []);
});
