import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { comparableTiers, scopePlanText } from '../src/lib/plan-scope.ts';

const product = JSON.parse(readFileSync('public/data/insurance-data.json')).products.find(p => p.id === 'life-hsbc-life');
const tiers = comparableTiers(product);
const covers = (i) => product.coverage.filter(c => scopePlanText(c.limit, tiers[i], tiers));
const notes = (i) => scopePlanText(product.premium_notes, tiers[i], tiers, 'premium-note')?.text ?? '';

test('HSBC Life: different contracts and mortgage underwriting paths are not interchangeable', () => {
  assert.equal(tiers.length, 5);
  for (const row of product.coverage) {
    assert.equal(tiers.filter(t => scopePlanText(row.limit, t, tiers)).length, 1, row.item);
  }
  const amounts = i => covers(i).find(c => c.item.startsWith('投保年齡及保額'));
  assert.match(amounts(0).source_url, /privileged-term-202102\.pdf#page=7$/);
  assert.match(amounts(0).limit, /5,000,001/);
  assert.match(amounts(1).limit, /25,000美元/);
  assert.match(amounts(3).limit, /19至60歲/);
  assert.match(amounts(4).limit, /19至55歲.*1,000萬元/);
  assert.ok(!covers(3).some(c => c.limit.includes('1,000萬元')));
  assert.ok(covers(3).some(c => c.limit.includes('附加保障預支')));
  assert.ok(!covers(4).some(c => c.limit.includes('附加保障預支')));
});

test('HSBC Family Goal: brochure illustration is not a live quote and the A4 inconsistency stays traceable', () => {
  assert.equal(product.premium_available, false);
  assert.match(notes(2), /35歲非吸煙男.*180,018美元.*年繳6,000美元供10年.*並非個人報價/);
  for (const i of [0, 1, 3, 4]) assert.doesNotMatch(notes(i), /6,000美元/);
  const conflict = product.citations.filter(c => c.claim_summary.includes('自殺') && c.url.includes('family-goal'));
  assert.ok(conflict.some(c => c.page === 25 && c.quote.includes('所支付給閣下')));
  assert.ok(conflict.some(c => c.page === 13 && c.quote.includes('已向受益人支付')));
  assert.match(covers(2).find(c => c.item.includes('年度後身故')).limit, /2,500美元.*較高者/);
});


import { premiumSample } from '../src/lib/premium-sample.ts';
import { premiumSourceLinks } from '../src/lib/premium-source-links.ts';
import { evidenceEntries } from '../src/lib/pdf-evidence.ts';
const ci = JSON.parse(readFileSync('public/data/insurance-data.json')).products.find(p => p.id === 'critical-illness-hsbc-life');
const variants = comparableTiers(ci);
const benefits = n => ci.coverage.filter(c => scopePlanText(c.limit, variants[n], variants));

test('滙達保 uses different bases for diagnosis, death, surrender, and maturity', () => {
  const find = name => benefits(0).find(c => c.item.startsWith(name));
  assert.match(find('危疾賠償').limit, /14日.*保額100%.*只賠一次/);
  assert.match(find('身故賠償').limit, /已繳總保費100%/);
  assert.match(find('期滿利益').limit, /第10個保單年度結束後.*已繳總保費101%/);
  assert.match(find('提早退保').limit, /80%、85%/);
  assert.match(find('保額及供款').limit, /供2或5年/);
  assert.doesNotMatch(ci.product_name_zh, /迅衛/);
  assert.ok(benefits(1).some(c => /名義金額50%.*最多三次/.test(c.limit)));
  assert.ok(benefits(2).some(c => /4\(d\).*一次/.test(c.limit)));
  for (const c of ci.coverage) assert.equal(variants.filter(x => scopePlanText(c.limit, x, variants)).length, 1);
});

test('滙家保 PDF image cells: actual age 30 uses row 31; age 60 and other plans have no sample', () => {
  for (const t of variants.slice(0, 2)) assert.equal(premiumSample(ci, t.name), null);
  const s = premiumSample(ci, variants[2].name);
  const link = premiumSourceLinks(ci, s);
  const expected = [
    [2, 65.10, 92.60, 55.90, 79.20],
    [4, 50.50, 71.70, 82.60, 123, 100.90, 143.40, 165.10, 246, 151.40, 215.20, 247.70, 369],
    [5, 47.10, 66.70, 79.60, 118.80, 94.20, 133.40, 159.30, 237.70, 141.40, 200.20, 238.90, 356.50],
  ];
  assert.equal(s.rows.length, 28);
  assert.equal(new Set(s.rows.map(r => r.evidence.age30)).size, 28);
  const entries = evidenceEntries(ci);
  for (const [page, ...prices] of expected) {
    const rows = s.rows.filter(r => link(r, 'age30')?.page === page);
    assert.deepEqual(rows.map(r => r.age30), prices);
    for (const [index, row] of rows.entries()) {
      assert.equal(row.age60, undefined);
      const e = entries.find(x => x.reviewKey === row.evidence.age30);
      assert.equal(e.review.scan_rate_cell, index);
      assert.match(e.quote, /^31 /);
      const [age, amount] = e.review.scan_regions;
      assert.ok(age.x < amount.x && Math.abs(age.y - amount.y) < .003);
      const swapped = { ...row, age30: prices[(index + 1) % prices.length] };
      assert.equal(link(swapped, 'age30'), undefined);
      assert.equal(link({ ...row, age60: row.age30, evidence: { age60: row.evidence.age30 } }, 'age60'), undefined);
    }
  }
});
