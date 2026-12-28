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

test('Prudential: all 39 product levels look up next birthday, keep renewal rates out of new entry ranges', () => {
  let count = 0;
  for (const base of ['S00026', 'F00013', 'F00050', 'F00068']) {
    const p = proofs(base);
    const plan = [...registry.standard_plans, ...registry.flexi_products].find(v => v.cert_base === base);
    assert.equal(Object.keys(p).length, ({ S00026: 1, F00013: 16, F00050: 16, F00068: 6 })[base]);
    for (const { cert_no: c, plan_doc_url: url, premium_doc_url: tariff } of plan.levels || [plan]) {
      const w = wordingAnchor(c, url);
      assert.ok(w.quote.includes('每年保障限額'));
      if (base === 'S00026') assert.match(w.quote, /420,000$/);
      else if (base === 'F00050') assert.ok(w.quote.endsWith(p[c].currency === 'HKD' ? '12,000,000港元' : '1,500,000美元'));
      else assert.match(w.quote, /每年保障限額無$/);
      assert.equal(wordingSupplements(c, url).length, 2);
      for (let age = 0; age < p[c].rows.length; age++) {
        const x = premiumAnchor(p, c, tariff, age);
        assert.equal(x.ageLabel, String(age + 1) + (age === 120 ? '+' : ''));
        assert.equal(x.effectiveDate, '2026-10-01');
        assert.equal(x.renewalOnly, age > 80);
        const amounts = x.rates.map(n);
        assert.ok(amounts.every(v => Number.isFinite(v) && v > 0));
        if (base === 'S00026') {
          assert.deepEqual(amounts.slice(0, 2), [grid.standard[base].male[age], grid.standard[base].female[age]]);
        } else {
          const available = base === 'F00013' ? amounts.slice(2) : amounts;
          assert.equal(!!x.basicRenewalOnly, base === 'F00013');
          const lo = Math.min(...available), hi = Math.max(...available);
          assert.deepEqual(grid.flexi[c].annual[age], lo === hi ? lo : [lo, hi]);
          assert.equal(grid.flexi[c].currency, p[c].currency);
        }
        count++;
      }
      assert.equal(premiumAnchor(p, c, tariff + '?changed', 30), null);
    }
  }
  assert.equal(count, 4698);
});

test('Prudential: verify column order from visual source, including repeated age bands and a scan transcription trap', () => {
  const lookup = (c, age) => {
    const p = proofs(c.slice(0, 6));
    return premiumAnchor(p, c, p[c].officialUrl, age);
  };
  assert.deepEqual(lookup('S00026-01-000-02', 30).rates.map(n), [2646.63, 3506.72, 2206.97, 2923.61]);
  assert.deepEqual(lookup('F00013-01-000-06', 60).rates.map(n), [12822.92, 12446.81, 10687.1, 10373.76]);
  assert.deepEqual(lookup('F00050-01-000-04', 60).rates, ['HK$54,226.40']);
  assert.deepEqual(lookup('F00050-01-000-04', 60).selection, { firstCell: 2, cellCount: 2 });
  assert.equal(lookup('F00050-01-000-04', 102).selection.firstCell, 4);
  assert.equal(lookup('F00068-01-000-01', 54).rates[1], 'HK$10,817.61');
  assert.equal(lookup('F00068-01-000-01', 101).page, 1);
  assert.equal(lookup('F00068-01-000-01', 102).page, 2);
  const c = 'F00050-01-000-04', p = proofs('F00050');
  p[c].rows[60][1] = p[c].rows[60][1].replace('54,226.40', '55,226.40');
  assert.equal(premiumAnchor(p, c, p[c].officialUrl, 60), null);
});

test('Prudential: each summary for ages 30 and 60 matches its own certificate, schedule and printed amounts', () => {
  const p = read('public/data/insurance-data.json').products.find(x => x.id === 'medical-prudential');
  for (const [field, age] of [['premium_range', 30], ['premium_notes', 60]]) {
    const examples = p.citations.filter(c => c.claim_field === field);
    assert.equal(examples.length, 39);
    for (const base of ['S00026', 'F00013', 'F00050', 'F00068']) {
      const book = proofs(base);
      for (const [code, source] of Object.entries(book)) {
        const rows = examples.filter(c => c.claim_summary.includes(code));
        assert.equal(rows.length, 1, code);
        const cite = rows[0];
        const price = premiumAnchor(book, code, source.officialUrl, age);
        assert.ok(p[field].includes(cite.claim_summary));
        assert.ok(cite.claim_summary.includes('實歲' + age + '（下次生日' + (age + 1) + '歲）'));
        assert.deepEqual(cite.claim_summary.match(/(?:HK|US)\$[\d,]+\.\d{2}/g), price.rates, code);
        assert.equal(cite.page, price.page);
        assert.equal(cite.url, source.localUrl + '#page=' + price.page);
        if (price.basicRenewalOnly) assert.match(cite.claim_summary, /基本計劃（只供續保）/);
      }
    }
  }
});
