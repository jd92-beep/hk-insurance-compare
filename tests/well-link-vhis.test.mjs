import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { premiumAnchor } from '../src/lib/vhis-premium-anchors.ts';
import { wordingAnchor, wordingClauses, wordingSupplements } from '../src/lib/vhis-wording.ts';
import { vhisLevelRows, levelOf } from '../src/lib/vhis-levels.ts';

const read = path => JSON.parse(readFileSync(path));
const product = read('public/data/insurance-data.json').products.find(p => p.id === 'medical-well-link-life');
const grid = read('public/data/vhis-premiums.json');
const prices = base => read('src/lib/generated/vhis-anchors/' + base + '.json');
const entries = Object.entries({ ...prices('S00040'), ...prices('F00042') });
const amounts = rows => rows.map(t => Number(t.slice(3).replaceAll(',', '')));

test('Well Link: 400 age rows have two annual and two monthly amounts in the correct order', () => {
  const samples = [
    [[1956,2323,172.13,204.42], [7221,7022,635.45,617.94]],
    [[3168,3925,278.78,345.40], [11049,10813,972.31,951.54]],
    [[5337,6125,469.66,539], [18212,18515,1602.66,1629.32]],
    [[8272,9807,727.94,863.02], [31667,31911,2786.70,2808.17]],
  ];
  assert.equal(entries.length,4);
  for (const [i,[cert,proof]] of entries.entries()) {
    const find = age => premiumAnchor({ [cert]:proof },cert,proof.officialUrl,age);
    assert.match(cert, /-000-02$/);
    for (let age=0; age<=99; age++) {
      const m = find(age);
      assert.equal(m.page,age<=60 ? 1 : 2);
      assert.equal(m.effectiveDate,i ? '2020-02' : '2019-10-31');
      assert.equal(m.renewalOnly,age>80);
      assert.equal(m.bySex,true);
      const annual = amounts(m.rates);
      const all = [...annual,...amounts(m.monthlyRates)];
      assert.deepEqual(all,amounts(m.quote.split(' ').slice(1).map(s=>'HK$'+s)));
      if (!i) assert.deepEqual(annual,[grid.standard.S00040.male[age],grid.standard.S00040.female[age]]);
      else assert.deepEqual([Math.min(...annual),Math.max(...annual)], Array.isArray(grid.flexi[cert].annual[age])
        ? grid.flexi[cert].annual[age] : Array(2).fill(grid.flexi[cert].annual[age]));
      if (age===30 || age===60) {
        assert.deepEqual(all,samples[i][age===30 ? 0 : 1]);
        const source = product.citations.find(t=>t.claim_summary.includes(cert+'，') && t.claim_summary.includes(age+'歲年繳'));
        assert.equal(source.quote,m.quote);
        assert.equal(source.url,m.localUrl+'#page='+m.page);
        assert.deepEqual(amounts(source.claim_summary.match(/HK\$[\d,]+\.\d{2}/g)),all);
      }
    }
    assert.equal(find(100),null);
    const copy = structuredClone(proof);
    copy.rows[30]=copy.rows[60];
    assert.equal(premiumAnchor({[cert]:copy},cert,proof.officialUrl,30),null);
  }
});

test('Well Link: per-level basic annual cap is not the SMM aggregate; amendments and cooling-off text are current', () => {
  const compact = vhisLevelRows(product);
  assert.equal(compact.length,4);
  for (const [i,row] of compact.entries()) {
    const group = product.coverage.filter(c=>levelOf(c)===row.cert);
    assert.equal(group.length,i ? 34 : 15);
    const url = entries[i][1].officialUrl.replace('StandardPremium-Bilingual','PlanDoc-c');
    const cap = wordingAnchor(row.cert,url);
    assert.equal(cap.quote,group[0].quote);
    assert.equal(cap.page,i ? 36 : 34);
    assert.ok(row.limit.includes('HK$'+['420,000','600,000','800,000','1,200,000'][i]));
    assert.match(row.limit,/\(a\)至\(l\)/);
    assert.deepEqual(wordingSupplements(row.cert,url).map(v=>v.effectiveDate),['2022-03-01','2023-01-01']);
    const smm = wordingClauses(row.cert,url).find(c=>c.label==='額外醫療附加保障');
    if (!i) assert.equal(smm,undefined);
    else {
      assert.ok(smm.caption.includes(['','120,000','220,000','450,000'][i]));
      assert.equal(smm.page,35);
      const items = group.filter(c=>c.item.startsWith('額外醫療・'));
      assert.equal(items.length,12);
      assert.ok(items.every(r=>r.limit.includes('80%')));
    }
  }
  const rules = product.citations.filter(c=>c.claim_summary.includes('新單冷靜期'));
  assert.equal(rules.length,2);
  assert.ok(rules.every(r=>r.page===4 && r.quote.includes('交付') && r.quote.includes('工作天')));
  assert.match(product.note,/18至60歲.*15日至80歲/);
});
