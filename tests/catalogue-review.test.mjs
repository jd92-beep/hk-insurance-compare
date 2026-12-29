import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { promoDisplay } from '../src/lib/premium-display.ts';
import { purchaseUrl } from '../src/lib/product-availability.ts';
const data = JSON.parse(readFileSync(new URL('../public/data/insurance-data.json', import.meta.url)));
const get = id => data.products.find(p => p.id === id);
test('every changed product traces back to the frozen round-two snapshot without redating other records', () => {
  const round = JSON.parse(readFileSync(new URL('../docs/review/2026-12-26-round-2.json', import.meta.url)));
  const history = JSON.parse(readFileSync(new URL('../docs/review/catalogue-updates.json', import.meta.url)));
  const audits = JSON.parse(readFileSync(new URL('../docs/maintenance/policy-audits.json', import.meta.url))).products;
  assert.equal(history.baseline, '2026-12-26-round-2.json');
  const decisions = { ...round.decisions };
  let cutoff = round.snapshot_date;
  const valid = (entry, date, id) => {
    assert.ok(entry.note?.trim() && entry.review_date <= date, id);
    assert.match(entry.review_date, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(entry.catalogue_sha256, /^[a-f0-9]{64}$/);
  };
  for (const [id, entry] of Object.entries(decisions)) valid(entry, cutoff, id);
  for (const update of history.updates) {
    const date = update.snapshot_date;
    assert.ok(update.scope?.trim() && Object.keys(update.decisions).length);
    assert.match(date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(date >= cutoff);
    for (const [id, entry] of Object.entries(update.decisions)) {
      assert.ok(Object.hasOwn(decisions, id), id);
      assert.equal(entry.previous_sha256, decisions[id].catalogue_sha256, id + ' previous version');
      assert.notEqual(entry.previous_sha256, entry.catalogue_sha256, id + ' no change');
      assert.ok(entry.review_date >= decisions[id].review_date, id);
      valid(entry, date, id);
      decisions[id] = entry;
    }
    cutoff = date;
  }
  assert.equal(data.generated_at, cutoff);
  assert.equal(data.products.length, 162);
  assert.equal(new Set(data.products.map(p => p.insurer)).size, 40);
  assert.equal(Object.keys(audits).length, data.products.length);
  assert.deepEqual(Object.keys(decisions).sort(), data.products.map(p => p.id).sort());
  for (const product of data.products) {
    const decision = decisions[product.id];
    const audit = audits[product.id];
    assert.equal(audit.catalogue_sha256, decision.catalogue_sha256, product.id);
    assert.ok(audit.changes && audit.limits && audit.checked_at <= cutoff, product.id);
    if (product.identity_unconfirmed) {
      assert.ok(!product.last_verified_at && !product.premium_available, product.id);
    } else {
      assert.equal(product.last_verified_at, audit.checked_at, product.id);
      assert.equal(audit.checked_at, decision.review_date, product.id);
    }
  }
  assert.equal(data.products.filter(p => p.last_verified_at === '2026-09-18').length, 0);
});
test('Manulife annual and lifetime limits open each correct certified wording, not a general brochure', () => {
  const p = get('medical-manulife');
  for (const [cert, year, life] of [
    ['F00041-06-000-03', '5,000,000', '20,000,000'],
    ['F00041-01-000-06', '12,000,000', '60,000,000'],
    ['F00041-10-000-01', '30,000,000', '120,000,000'],
  ]) {
    for (const [title, amount] of [['每年保障限額', year], ['終身保障限額', life]]) {
      const row = p.coverage.find(c => c.item === title + '（' + cert + '）');
      assert.ok(row.limit.includes('HK$' + amount) && row.quote.includes('$' + amount));
      assert.equal(row.source_url, '/docs/brochures/vhis-' + cert.toLowerCase() + '-zh.pdf#page=54');
      assert.equal(row.page, 54);
    }
  }
  const annual = p.coverage.filter(c => c.item.startsWith('每年保障限額（'));
  assert.equal(annual.length, 48);
  assert.equal(annual.filter(c => c.item.includes('F00019') && c.limit.includes('不設每年總限額')).length, 9);
  assert.equal(annual.filter(c => c.item.includes('F00071') && c.limit.includes('US$') && c.limit.includes('附加保障')).length, 12);
  assert.equal(p.coverage.some(row => row.source_url?.includes('manumaster')), false);
  assert.ok(p.key_terms.some(v => v.includes('F00041') && v.includes('香港及澳門') && v.includes('精神科')));
  assert.ok(p.key_terms.some(v => v.includes('F00071') && v.includes('香港及澳門') && v.includes('精神科')));
  assert.equal(p.key_terms.some(v => v.includes('F00071') && v.includes('健康折扣')), false);
});
test('Manulife private nursing windows and annual days agree with each room and currency schedule', () => {
  const p = get('medical-manulife');
  const nursing = p.coverage.filter(c => /^(?:出院後)?私家看護/.test(c.item) && /晉[悅逸]/.test(c.item));
  assert.equal(nursing.length, 18);
  for (const row of nursing) {
    const deluxe = row.item.includes('優選');
    const days = deluxe ? '90' : '30';
    assert.ok([row.limit, row.quote].every(t => t.includes('每保單年度最多' + days + '日') && t.includes('每日最多2次')), row.item);
    if (row.item.startsWith('出院後')) {
      const window = deluxe ? '180日內' : '120日內';
      assert.ok([row.limit, row.quote].every(t => t.includes(window)), row.item);
    }
  }
  for (const row of p.coverage) {
    assert.doesNotMatch(row.limit, /,，/);
    for (const amount of row.limit.matchAll(/(?:HK|US)\$([\d,]+)/g)) {
      assert.ok(row.quote.includes('$' + amount[1]), row.item + ' ' + amount[1]);
    }
  }
  for (const b of ['S00034', 'F00019', 'F00041', 'F00071']) {
    assert.ok(p.key_terms.some(v => v.includes(b) && v.includes('每月乘0.09')));
    assert.ok(p.key_terms.some(v => v.includes(b) && v.includes('保費徵費')));
  }
});
test('malformed travel record is preserved for investigation but cannot be purchased', () => {
  const p = get('travel-manulife');
  assert.equal(p.record_status, 'archived'); assert.equal(p.premium_available, false);
  assert.equal(purchaseUrl(p), undefined); assert.equal(p.promo, undefined);
  assert.equal(p.identity_unconfirmed, true);
  assert.match(p.note, /昆士蘭聯保承保/);
  assert.match(p.note, /世聯承保/);
  for (const k of ['coverage', 'plan_tiers', 'exclusions']) assert.deepEqual(p[k], [], k);
  assert.equal(p.citations.length, 2);
  for (const ref of p.citations) {
    assert.equal(ref.claim_field, 'key_terms[0]');
    assert.equal(ref.page, null);
    assert.equal(ref.url, 'https://www.qbe.com/hk/en/qtouch/promotions/qnect-travel-july-2026');
  }
  assert.equal(p.citations[0].claim_summary, p.key_terms[0]);
  assert.match(p.citations[0].quote, /underwritten by QBE/);
  assert.match(p.citations[1].quote, /licensed insurance agents of Manulife/);
  assert.ok(!p.source_urls.some(url => url.endsWith('travel-insurance-and-others.html')));
  for (const k of ['trip_type', 'destination_scope', 'premium_sample', 'premium_trials', 'official_buy_url']) assert.equal(p[k], undefined, k);
  assert.doesNotMatch(JSON.stringify(p), /HK\$|全項免自負額|宏利旅遊保障計劃小冊子/);
});
test('catalogue MSIG campaign has a verified window and stops at HK midnight', () => {
  const p = get('travel-msig');
  assert.equal(promoDisplay(p, new Date('2026-11-30T15:59:59Z')).present, false);
  assert.equal(p.promo.reviewed_at, '2026-12-28');
  assert.equal(promoDisplay(p, new Date('2026-12-27T15:59:59Z')).present, false);
  assert.equal(promoDisplay(p, new Date('2026-12-27T16:00:00Z')).present, true);
  assert.equal(promoDisplay(p, new Date('2026-12-31T15:59:59Z')).present, true);
  assert.equal(promoDisplay(p, new Date('2026-12-31T16:00:00Z')).present, false);
  assert.equal(p.original_price, undefined);
});

test('Manulife: all six SMM variants point to their own imaging exception, not the base wording', () => {
  const product = get('medical-manulife');
  const eligible = product.coverage.flatMap((item, index) =>
    /vhis-f00019-0[123]-00[12]-07-zh/.test(item.source_url) && item.limit.includes('成像超額') ? [index] : []);
  assert.equal(eligible.length, 6);
  for (const index of eligible) {
    const row = product.coverage[index];
    assert.match(row.limit, /住院或接受訂明非手術癌症治療期間/);
    const refs = product.citations.filter(c => c.claim_field === 'coverage[' + index + ']');
    assert.ok(refs.some(c => c.page === 56 && c.quote.includes('(18)僅適用於住院期間') &&
      c.url.split('#')[0] === row.source_url.split('#')[0]));
  }
});
test('second opinion service: certification exclusion is not an exclusion from the contract', () => {
  const product = get('medical-manulife');
  const terms = product.key_terms.filter(t => t.includes('美國專科醫生網絡第二醫療意見'));
  assert.equal(terms.length, 2);
  for (const t of terms) {
    assert.match(t, /單張曾列.*不屬自願醫保認可計劃保障.*未能確認現時是否仍由該網絡提供.*服務費/);
    const claim = product.citations.find(c => c.claim_field === 'key_terms[' + product.key_terms.indexOf(t) + ']'
      && c.quote.includes('美國著名專科醫生網絡'));
    assert.equal(claim.claim_summary, t);
    assert.equal(claim.page, t.includes('F00041') ? 15 : 14);
    assert.doesNotMatch(t, /非合約/);
  }
  const sample = product.key_terms.findIndex(t => t.includes('F00041-10-000-01') && t.includes('第二醫療意見補充文件'));
  assert.ok(sample >= 0);
  const refs = product.citations.filter(c => c.claim_field === 'key_terms[' + sample + ']');
  assert.equal(refs.length, 4);
  assert.ok(refs.every(c => c.url.includes('deluxe-0-ded-policy-provision-current.pdf') && c.page === 72));
  assert.ok(refs.some(c => c.quote.includes('支付服務費用')));
});
test('Manulife: supplementary samples, isolation bills, follow-up care and exceptions stay with their groups', () => {
  const p = get('medical-manulife');
  const sample = p.key_terms.findIndex(t => /F00071-01-000-03.*第二醫療意見.*服務費/.test(t));
  assert.ok(sample >= 0);
  const refs = p.citations.filter(c => c.claim_field === 'key_terms[' + sample + ']');
  assert.equal(refs.length, 4);
  assert.ok(refs.every(c => c.url.endsWith('/advance-hkd0-ded-sup-bnf-provision-current.pdf#page=74') && c.page === 74));
  assert.ok(refs.some(c => c.quote.includes('支付服務費用')));
  for (const i of [30, 56, 82]) assert.match(p.coverage[i].limit, /F00019.*確診.*隔離病房.*只賠超出.*非定額/);
  for (const i of [8, 23, 49, 75, 100, 144, 184, 228, 269, 310, 350, 390, 431]) {
    assert.match(p.coverage[i].limit, /手術室另收.*雜項/);
    assert.match(p.coverage[i + 1].limit, /書面建議.*住院.*日症/);
    assert.match(p.coverage[i + 2].limit, /指定專科門診.*診斷成像另按/);
  }
  for (const i of [113, 156, 197, 241, 282, 322, 362, 403, 444]) {
    const conditions = [/註冊護士家訪.*不足一天/, /書面建議.*先用盡/, /推拿/, /12個月內/, /復康中心.*不與/,
      /捐贈者手術併發症/, /善終院舍/, /12個月後首次確診/, /醫院門診部/, /牙冠/, /傳統治療.*贊助部分/];
    conditions.forEach((re, j) => assert.match(p.coverage[i + j].limit, re, String(i + j)));
  }
  for (const i of [25, 36]) assert.match(p.exclusions[i], /癌症重建手術例外/);
  for (const i of [20, 31, 42]) assert.match(p.exclusions[i], /監管機構批准.*適應症.*不受此項排除.*8歲前/);
  for (const i of [31, 42]) assert.match(p.exclusions[i], /第15節.*癌症非傳統治療/);
});

test('Manulife critical illness: different advisor rates, deadlines and no automatic net price', () => {
  const p = get('critical-illness-manulife');
  const active = promoDisplay(p, new Date('2026-12-31T15:59:59Z'));
  assert.equal(active.present, true);
  assert.match(active.sourceUrl, /manulife\.com\.hk.*promotions\/critical-illness\.pdf$/);
  assert.match(active.note, /宏健守護.*均減 6%.*4%／12%／16%.*宏伴護航.*只限首年.*6%／12%／15%/);
  assert.match(active.note, /2027-03-31.*基本保費.*徵費.*六個月.*追回/);
  assert.equal(active.code, undefined);
  assert.equal(promoDisplay(p, new Date('2026-12-31T16:00:00Z')).present, false);
});
