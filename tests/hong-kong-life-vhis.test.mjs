import { clauseSourceLinks } from '../src/components/product/citation/clause-source.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { vhisLevelRows, levelOf } from '../src/lib/vhis-levels.ts';
import { premiumAnchor } from '../src/lib/vhis-premium-anchors.ts';
import { standardPremiumAgeNote } from '../src/components/product/vhis-utils.ts';

const read = f => JSON.parse(readFileSync(f));
const p = read('public/data/insurance-data.json').products.find(x => x.id==='medical-hong-kong-life');
const rates = read('public/data/vhis-premiums.json');
const levels = vhisLevelRows(p);
const amount = v => Number(v.slice(3).replaceAll(',', ''));

test('Hong Kong Life: standalone limit, SMM, ward adjustment and coinsurance stay with the proper certificate', () => {
  assert.equal(levels.length, 7);
  for (const [i,r] of levels.entries()) {
    assert.match(r.cert,/-02$/);
    const claims = p.coverage.filter(c => levelOf(c) === r.cert);
    const smm = r.cert.includes('-001-');
    const plan = Number(r.cert.slice(7,9))-1;
    const cap = i ? ['550,000','850,000','1,200,000'][plan] : '420,000';
    assert.ok(r.limit.includes('HK$'+cap));
    const text = prefix => claims.find(c=>c.item.startsWith(prefix))?.limit;
    assert.ok(text('每年保障限額').includes('HK$'+cap));
    assert.ok(text('深切治療').includes(i ? '40日' : '25日'));
    assert.ok(text('手術室費').includes(i ? '40%' : '35%'));
    assert.match(text('訂明診斷成像檢測'), /30%共同保險/);
    assert.equal(!!text('額外醫療保障'), smm);
    assert.equal(!!text('額外醫療病房調整'), smm);
    if (smm) {
      assert.ok(text('額外醫療保障').includes('HK$'+['100,000','200,000','400,000'][plan]));
      assert.ok(text('額外醫療保障').includes(['指定普通房','指定半私家房','指定私家房'][plan]));
      assert.match(text('額外醫療保障'), /85%.*15%/);
    }
  }
  assert.match(p.key_terms.join(' '), /2個保單年度10%.*5年16%/);
  assert.doesNotMatch(p.key_terms.join(' '), /3年12%/);
});
test('Hong Kong Life: both sexes and sides of the actual-age tariff; no extra SMM charge', () => {
  assert.match(standardPremiumAgeNote('S00037',0),/15日/);
  for (const [i,{cert}] of levels.entries()) {
    const proof = read('src/lib/generated/vhis-anchors/'+cert.slice(0,6)+'.json');
    const at = (age,monthly=false) => premiumAnchor(proof,cert,proof[cert].officialUrl,age,undefined,false,monthly);
    assert.equal(at(30).effectiveDate,'2025-09-29');
    assert.equal(amount(at(30).rates[0]), [2568,2901,4397,5296,7299,8405,11431][i]);
    for (let age=0;age<100;age++) {
      const yr=at(age), mo=at(age,true);
      assert.equal(yr.page,1);
      assert.equal(mo.page,4);
      assert.equal(yr.renewalOnly,age>=81);
      assert.equal(mo.renewalOnly,age>=81);
      assert.equal(yr.ageLabel,String(age));
      assert.equal(mo.ageLabel,String(age));
      if (i) {
        const band = rates.flexi[cert].annual[age];
        assert.deepEqual(yr.rates.map(amount).sort((a,b)=>a-b), Array.isArray(band)?band:[band,band]);
      } else {
        const row=rates.standard.S00037;
        assert.deepEqual(yr.rates.map(amount), [row.male[age],row.female[age]]);
      }
      if ([30,60].includes(age)) {
        for (const row of [yr,mo]) {
          const ref=p.citations.find(c=>c.document.includes(cert)&&c.page===row.page&&c.quote===row.quote);
          assert.ok(ref);
          assert.ok(ref.claim_summary.includes('男 '+row.rates[0].replace(/\.00$/, '')+'／女 '+row.rates[1].replace(/\.00$/, '')));
        }
      }
    }
  }
});

test('Hong Kong Life: benefits and no-claim conditions open the corresponding certificate, not just the first plan', () => {
  const links = clauseSourceLinks(p);
  for (const {cert} of levels.slice(1)) {
    const at = name => p.coverage.findIndex(row => levelOf(row) === cert && row.item.startsWith(name));
    const pages = index => links.supplements.get(index).map(x => x.page);
    const tcm = at('中醫指定癌症');
    assert.match(p.coverage[tcm].limit, /非入侵性原位癌/);
    const rehab = at('復康保障');
    const nurse = at('手術後家中看護');
    assert.match(p.coverage[rehab].limit, /合法註冊.*不包括醫院/);
    for (const i of [nurse, tcm]) assert.match(p.coverage[i].limit, /獨立人士.*事先.*書面批准.*直系親屬/);
    for (const i of [rehab, nurse, tcm]) assert.ok(pages(i).includes(36));
    if (cert.includes('-001-')) {
      const extra = at('額外醫療保障');
      assert.match(p.coverage[extra].limit, /180日.*40日.*90日.*15次/);
      for (const page of [33,35,42,43]) assert.ok(pages(extra).includes(page));
      const room = at('額外醫療病房調整');
      assert.match(p.coverage[room].limit, /半私家房共用浴室/);
      for (const page of [34,35,36,42]) assert.ok(pages(room).includes(page));
    }
  }
  const joint = p.key_terms.findIndex(text => text.includes('F00039：同一合資格費用'));
  const refs = p.citations.filter(c => c.claim_field === 'key_terms[' + joint + ']');
  assert.equal(new Set(refs.map(c => c.url)).size, 6);
  for (const ref of refs) assert.equal(ref.page, ref.url.includes('-001-') ? 43 : 42);
  for (const [i,term] of p.key_terms.entries()) {
    if (!term.includes('F00039') || !term.includes('無索償')) continue;
    const support = p.citations.filter(c=>c.claim_field==='key_terms['+i+']');
    assert.equal(new Set(support.map(c=>c.url)).size,6);
    assert.equal(links.key_terms[i].related.length,5);
    assert.ok(support.every(c=>c.page===40));
  }
});
