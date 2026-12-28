import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { premiumAnchor } from '../src/lib/vhis-premium-anchors.ts';
import { wordingAnchor, wordingClauses, wordingSupplements } from '../src/lib/vhis-wording.ts';

const read = file => JSON.parse(readFileSync(file, 'utf8'));
const { products } = read('public/data/insurance-data.json');

for (const [type, code] of [['life', '223035'], ['cancer', '223030']]) {
  test('ZA ' + type + ': preserve each calculator input independently, including monthly estimates', () => {
    const date = '2026-12-28';
    const evidence = read('docs/review/' + date + '-za-' + type + '-quotes.json');
    const product = products.find(p => p.id === evidence.product);
    assert.equal(evidence.source, 'https://insure.za.group/v2/hk/product-detail/' + code);
    assert.equal(evidence.prices.length, 48);
    const seen = new Set();
    const samples = [product.premium_sample, ...product.premium_trials];
    assert.equal(samples.length, 2);
    for (const sample of samples) {
      assert.equal(sample.method, 'official-calculator');
      assert.equal(sample.source, evidence.source);
      assert.equal(sample.checked, date);
      assert.equal(sample.currency, 'HKD');
      assert.match(sample.scenario, /1,000,000/);
      assert.equal(sample.rows.length, 12);
      for (const row of sample.rows) {
        const [tier, sex, smoking, period] = row.plan.split(' · ');
        assert.equal(row.tier, tier);
        assert.equal(period, sample === product.premium_sample ? '年繳' : '月繳');
        for (const age of ['30', '60']) {
          const inputs = [
            { 男: 'MALE', 女: 'FMAIL' }[sex], { 吸煙: 'YES', 非吸煙: 'NO' }[smoking],
            '1_' + parseInt(tier, 10), period === '年繳' ? '2_1_1' : '5_1_0.083333',
          ];
          const quote = evidence.prices.find(r => r.age === age && r.inputs.join(':') === inputs.join(':'));
          assert.ok(quote, row.plan + ' ' + age);
          assert.equal(quote.cover, '1000000');
          assert.equal(row['age' + age], quote.value);
          assert.equal(Number(quote.price.split('/')[0].replace(/HK\$|,/g, '')), quote.value);
          assert.match(quote.screenshot_sha256, /^[0-9a-f]{64}$/);
          assert.equal(new Date(Date.parse(quote.checked) + 8 * 3600000).toISOString().slice(0, 10), sample.checked);
          seen.add(quote.shot);
        }
      }
    }
    assert.equal(seen.size, 48);
    assert.ok(product.exclusions.some(t => /兩年內.*自殺/.test(t)));
    if (type === 'cancer') assert.match(product.coverage.find(c => c.item === '癌症保障').limit, /減已付原位癌或初期癌症/);
  });
}

test('S00045: only archived, age- and sex-bound fees, not a current comparison price', () => {
  const cert = 'S00045-01-000-01';
  const plan = read('public/data/vhis-plans.json').standard_plans.find(p => p.cert_no === cert);
  assert.equal(plan.status, 'withdrawn');
  assert.match(plan.remarks_zh, /2026年7月17日.*現有保單.*停止更新/);
  assert.equal(read('public/data/vhis-premiums.json').standard.S00045, undefined);
  assert.equal(read('src/lib/generated/vhis-price-examples.json').S00045, undefined);
  const proofs = read('src/lib/generated/vhis-anchors/S00045.json');
  for (let age = 0; age <= 99; age++) {
    const row = premiumAnchor(proofs, cert, plan.premium_doc_url, age);
    assert.equal(row.renewalOnly, true);
    assert.equal(row.effectiveDate, null);
    assert.equal(row.ageLabel, String(age));
    assert.equal(row.page, age < 54 ? 1 : 2);
    if (age === 30) assert.deepEqual(row.rates, ['HK$1,485', 'HK$1,895']);
    if (age === 60) assert.deepEqual(row.rates, ['HK$5,315', 'HK$5,110']);
  }
  const url = plan.plan_doc_url;
  assert.match(wordingAnchor(cert, url).quote, /每年保障限額每保單年度\$420,000/);
  assert.deepEqual(wordingSupplements(cert, url).map(r => r.effectiveDate).sort(), ['2022-03-01', '2023-04-01']);
  const clauses = wordingClauses(cert, url);
  for (const [page, phrase] of [[12, '終止與政府註冊'], [46, '300,000'], [47, '不適用於標準計劃'], [48, '手腕或足踝']]) {
    assert.ok(clauses.some(c => c.page === page && c.quote.includes(phrase)), phrase);
  }
});

test('ZA life: do not attach an English grace period to proof of claim', () => {
  const product = products.find(p => p.id === 'life-za-insure');
  for (const [label, pattern, page] of [
    [/身故索償須提交/, /proofofclaim.*causeofdeath/i, 2],
    [/30日寬限/, /4\.2GracePeriod.*firstunpaidpremium.*unpaidpremiums/i, 4],
  ]) {
    const index = product.key_terms.findIndex(text => label.test(text));
    assert.ok(index >= 0);
    const en = product.citations.filter(row => row.claim_field === 'key_terms[' + index + ']' && row.url.includes('-en-hk.pdf'));
    assert.equal(en.length, 1);
    assert.equal(en[0].page, page);
    assert.match(en[0].quote.replaceAll(/\s/g, ''), pattern);
    assert.equal(en[0].claim_summary, product.key_terms[index]);
  }
});

test('ZA life: a fixed premium during a term does not imply free extra cover', () => {
  const p = products.find(p => p.id === 'life-za-insure');
  const index = p.coverage.findIndex(row => row.item === '續保及保費');
  assert.match(p.coverage[index].limit, /固定.*減保.*加保.*按新保額調整/);
  const amounts = p.citations.filter(c => c.claim_field === 'coverage[' + index + ']' && c.page === 3);
  assert.equal(amounts.length, 2);
  for (const row of amounts) assert.match(row.quote.replaceAll(/\s/g, ''), /新保額進行調整/);
  const faq = p.citations.find(c => c.url === p.official_buy_url && /非永久性居民/.test(c.quote));
  assert.match(faq.claim_summary, /印度.*菲律賓.*泰國.*永久/);
});

test('ZA Cancer: the policyholder and death beneficiary are not interchangeable', () => {
  const p = products.find(p => p.id === 'critical-illness-za-insure');
  assert.match(p.coverage[0].limit, /向保單持有人賠償/);
  assert.match(p.coverage[1].limit, /向保單持有人預支/);
  assert.match(p.coverage[3].limit, /付受益人/);
  assert.match(p.coverage[6].limit, /減保後按新保額調整/);
  for (const i of [0,1]) assert.ok(p.citations.some(c => c.page === 8 &&
    c.claim_field === 'coverage[' + i + ']' && c.quote.replaceAll(/\s/g, '').includes('指保單持有人')));
  assert.ok(p.citations.some(c => c.url === p.official_buy_url && /永久性居民/.test(c.quote)));
});
