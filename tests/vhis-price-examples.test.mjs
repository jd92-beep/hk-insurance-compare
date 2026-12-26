import { PDF_DOCUMENT_HASHES } from '../src/lib/generated/pdf-manifest.ts';
import { requiresPrivatePdf } from './helpers/pdf-test-scope.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { buildExamples } from '../scripts/build_vhis_price_examples.mjs';
import { wordingAnchor } from '../src/lib/vhis-wording.ts';
import { premiumAnchor } from '../src/lib/vhis-premium-anchors.ts';
import { flattenProductsForPriceSort, extractItemPrice } from '../src/lib/price-sorting.ts';
import { comparableTiers } from '../src/lib/plan-scope.ts';
const read = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const examples = read('src/lib/generated/vhis-price-examples.json');
const registry = read('public/data/vhis-plans.json');
const products = read('public/data/insurance-data.json').products;
const axa = products.find(p => p.id === 'medical-axa');

test('generated index is deterministic and every example is an active exact certificate with integrity-bound source', () => {
  const records = [...registry.standard_plans, ...registry.flexi_products.flatMap(p => p.levels.map(l => ({...l, parent:p})))];
  for (const [base, e] of Object.entries(examples)) {
    const p = records.find(x => x.cert_no === e.cert); assert.ok(p, e.cert);
    assert.equal(p.status, 'active'); if (p.parent) assert.equal(p.parent.status, 'active');
    assert.equal(e.cert.slice(0,6),base);
    assert.equal(e.planDocUrl,p.plan_doc_url);
    const wording = wordingAnchor(e.cert, p.plan_doc_url, undefined, 30);
    assert.ok(wording?.page && wording.quote, e.cert);
    assert.equal(wording.officialUrl, p.plan_doc_url);
    assert.equal(PDF_DOCUMENT_HASHES[wording.localUrl], wording.sha256);
    assert.equal(wordingAnchor(e.cert, p.premium_doc_url), null);
    const proofs = read(`src/lib/generated/vhis-anchors/${base}.json`), proof=proofs[e.cert];
    assert.equal(proof.officialUrl,p.premium_doc_url); assert.equal(e.officialUrl,p.premium_doc_url);
    assert.equal(PDF_DOCUMENT_HASHES[proof.localUrl], e.sha256);
    assert.equal(proof.period,e.period ?? 'annual'); assert.equal(proof.currency,'HKD'); assert.notEqual(proof.policyForm,'rider');
    const a=premiumAnchor(proofs,e.cert,p.premium_doc_url,30);assert.ok(a);
    assert.equal(Number(a.rates[0].slice(3).replaceAll(',','')),e.amount);
    if (e.femaleAmount != null) {
      assert.match(e.cert, /^S/);
      assert.equal(proof.period, "annual");
      assert.equal(Number(a.rates[1].slice(3).replaceAll(',','')), e.femaleAmount);
    }
    assert.equal(premiumAnchor(proofs,e.cert,p.premium_doc_url,30,{[proof.localUrl]:'0'.repeat(64)}),null);
  }
  for (const excluded of ['S00030','F00033','F00025','F00053','F00054']) assert.equal(examples[excluded],undefined);
});

test('AXA tier prices are basic rather than rider, USD or a misleading aggregate', () => {
  const cards=flattenProductsForPriceSort([axa]);
  assert.equal(cards.length,6);
  assert.deepEqual(cards.map(x=>x.numericPrice),[1996,1996,1996,2737,2737,3573]);
  for (const c of cards) {
    assert.ok(c.priceDisplay.includes('30歲')); assert.ok(c.priceDisplay.includes('基本計劃'));
    assert.ok(c.priceSource.startsWith('https://www.vhis.gov.hk/'));
    assert.equal((c.title.match(new RegExp(c.tier.code,'g'))||[]).length,1);
    assert.ok(c.priceDisplay.includes(examples[c.tier.code].cert));
  }
  const f34=cards.find(x=>x.tier.code==='F00034');
  assert.match(f34.priceDisplay,/50,000 港元自付費/);
  assert.equal(examples.F00017.cert,'F00017-01-000-04');
  assert.equal(examples.F00017.amount,2737); // not 2637 rider
  assert.match(f34.priceDisplay,/不分性別/);
  assert.equal(extractItemPrice(axa).numericPrice,1996); // first eligible standard
  assert.equal(comparableTiers(axa).length,6);
});

test('Bowtie monthly-only examples are labelled, linked and excluded from annual sorting', () => {
  const p = products.find(p => p.id === 'medical-bowtie');
  const cards = flattenProductsForPriceSort([p]);
  assert.equal(cards.length, 3);
  assert.deepEqual(cards.map(c => c.priceDisplay.split(' ')[0]), ['HK$138','HK$254','HK$213']);
  for (const c of cards) {
    assert.equal(c.numericPrice, null);
    assert.equal(c.isQuoteOnly, false);
    assert.match(c.priceDisplay, /\/月/);
    assert.equal(c.priceSource, examples[c.tier.code].officialUrl);
  }
  assert.equal(cards.find(c => c.tier.code === 'F00060').tier.roomType, '普通房／半私家房／私家房');
});

test('VHIS price examples: private generator and signed PDF bytes match', { skip: requiresPrivatePdf }, () => {
  assert.deepEqual(examples, buildExamples());
  const records = [...registry.standard_plans, ...registry.flexi_products.flatMap(p => p.levels)];
  for (const [base, e] of Object.entries(examples)) {
    const p = records.find(x => x.cert_no === e.cert); assert.ok(p);
    const wording = wordingAnchor(e.cert, p.plan_doc_url, undefined, 30);
    assert.equal(createHash('sha256').update(fs.readFileSync('public' + wording.localUrl)).digest('hex'), wording.sha256);
    const proof = read(`src/lib/generated/vhis-anchors/${base}.json`)[e.cert];
    assert.equal(createHash('sha256').update(fs.readFileSync(`public${proof.localUrl}`)).digest('hex'), e.sha256);
  }
});
