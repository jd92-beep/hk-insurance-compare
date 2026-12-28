import test from 'node:test';
import assert from 'node:assert/strict';
import { displayWithReviewedSpacing, reviewedQuoteDisplay } from '../src/lib/reviewed-quote-display.ts';
import { pdfDisplayFingerprint } from '../src/lib/pdf-fingerprint.ts';
import { detectQuoteSpacing, spacingAfterScannedTitle } from '../scripts/build_pdf_display_spacing.mjs';
import { readFileSync } from 'node:fs';
import { PDF_DOCUMENT_HASHES } from '../src/lib/generated/pdf-manifest.ts';
import { evidenceEntries } from '../src/lib/pdf-evidence.ts';

const source='/docs/brochures/example.pdf',sha='a'.repeat(64),page=8;
const quote='😀Age31-405,000or10%2next';
const offsets=[quote.indexOf('5,000'),quote.indexOf('2next')];
const key=pdfDisplayFingerprint(source,sha,page,quote);
const record={version:1,source,sha256:sha,page,quote,offsets};
const index={[key]:[record]},hashes={[source]:sha};
const display=(text=quote,doc=source,p=page,raw=quote,idx=index,h=hashes)=>displayWithReviewedSpacing(text,doc,p,raw,idx,h);

test('exact pinned identity adds only non-overlapping spaces at UTF-16 positions',()=>{
  const out=display();assert.equal(out,'😀Age31-40 5,000or10% 2next');
  assert.equal(out.replaceAll(' ',''),quote);assert.equal(quote,'😀Age31-405,000or10%2next');
  assert.equal(display(quote,source+'#page=8'),out);
  assert.equal(display('31-405,000'),'31-40 5,000');
  assert.equal(display('10%2next'),'10% 2next');
});
test('source, document hash, page, version, quote and lookup collisions fail closed',()=>{
  assert.equal(display(quote,'/docs/brochures/other.pdf'),quote);
  assert.equal(display(quote,source,9),quote);
  assert.equal(display(quote,source+'#page=9',page),quote);
  assert.equal(display(quote,source+'#other',page),quote);
  assert.equal(display(quote,source,page,quote+'x'),quote);
  assert.equal(display(quote,source,page,quote,index,{[source]:'b'.repeat(64)}),quote);
  assert.equal(display(quote,source,page,quote,{[key]:[{...record,quote:quote+'x'}]}),quote);
  assert.equal(display(quote,source,page,quote,{[key]:[{...record,version:2}]}),quote);
  assert.equal(display(quote,source,page,quote,{[key]:[record,record]}),quote);
  assert.equal(display(quote,source,page,quote,{[key]:[null]}),quote);
  assert.equal(display(quote,source,page,quote,{[key]:'invalid'}),quote);
});
test('bad offsets, surrogate splits and repeated or changed fragments are untouched',()=>{
  for(const bad of [[0],[quote.length],[1],[offsets[1],offsets[0]],[offsets[0],offsets[0]],[1.5]]){
    assert.equal(display(quote,source,page,quote,{[key]:[{...record,offsets:bad}]}),quote);
  }
  const repeated='12x12',k=pdfDisplayFingerprint(source,sha,page,repeated),r={...record,quote:repeated,offsets:[1]};
  assert.equal(display('12',source,page,repeated,{[k]:[r]}),'12');
  assert.equal(display('not a quote'), 'not a quote');
  assert.equal(reviewedQuoteDisplay('unchanged',source,page,'unchanged'),'unchanged');
});
function item(str,x,y,width,height=10){return {str,width,height,dir:'ltr',transform:[height,0,0,height,x,y]}}
test('detector requires unique evidence and real run geometry, not digit adjacency alone',()=>{
  assert.deepEqual(detectQuoteSpacing('1234',[item('12',0,10,10),item('34',10,10,10)]),[]);
  assert.deepEqual(detectQuoteSpacing('1234',[item('1234',0,10,20)]),[]);
  assert.deepEqual(detectQuoteSpacing('1234',[item('12',0,10,10),item('34',80,10,10)]),[2]);
  assert.deepEqual(detectQuoteSpacing('100%2',[item('100%',0,10,20),item('2',80,10,5)]),[4]);
  assert.equal(detectQuoteSpacing('1234',[item('12',0,10,10),item('34',80,10,10),item('12',0,0,10),item('34',80,0,10)]),null);
  assert.equal(detectQuoteSpacing('999',[item('123',0,0,10)]),null);
});

test('scoped temporary real-PDF index preserves every character and the eight known cases', { skip: !process.env.PDF_SPACING_INDEX }, () => {
  const generated = JSON.parse(readFileSync(process.env.PDF_SPACING_INDEX, 'utf8'));
  let count = 0;
  for (const [key, bucket] of Object.entries(generated)) for (const row of bucket) {
    assert.equal(key, pdfDisplayFingerprint(row.source, row.sha256, row.page, row.quote));
    let expected = row.quote, added = 0;
    for (const offset of row.offsets) { expected = expected.slice(0, offset + added) + ' ' + expected.slice(offset + added); added++; }
    assert.equal(displayWithReviewedSpacing(row.quote, row.source, row.page, row.quote, generated, PDF_DOCUMENT_HASHES), expected);
    count++;
  }
  assert.ok(count > 0);
  const products = JSON.parse(readFileSync('public/data/insurance-data.json', 'utf8')).products;
  for (const [id, kind, n] of [['life-hsbc-life','coverage',16], ['home-qbe','coverage',40], ['home-qbe','coverage',41],
    ['home-qbe','citation',116], ['travel-bolttech','citation',60], ['travel-fwd','citation',78],
    ['critical-illness-prudential','citation',15], ['critical-illness-prudential','coverage',6]]) {
    const entry = evidenceEntries(products.find(p => p.id === id)).find(e => e.kind === kind && e.index === n);
    assert.ok(entry?.review, `${id} ${kind}[${n}] missing review`);
    assert.notEqual(displayWithReviewedSpacing(entry.quote, entry.url, entry.page, entry.quote, generated, PDF_DOCUMENT_HASHES), entry.quote, `${id} ${kind}[${n}]`);
  }
});

test('prose restoration requires a printed space or physical wrap, not a word split across equal-baseline runs', () => {
  const runs = [item('otherwise', 145, 80, 45), item('no refund', 60, 69, 51)];
  assert.deepEqual(detectQuoteSpacing('otherwisenorefund', runs), []);
  assert.deepEqual(detectQuoteSpacing('otherwisenorefund', runs, true), [9, 11]);
  assert.deepEqual(detectQuoteSpacing('otherwise no refund', runs, true), []);
  assert.deepEqual(detectQuoteSpacing('otherwise', [item('other', 0, 80, 28), item('wise', 28, 80, 20)], true), []);
  assert.deepEqual(detectQuoteSpacing('1234', [item('12 34', 0, 80, 30)], true), []);
  assert.equal(detectQuoteSpacing('otherwisenorefund', [...runs, ...runs], true), null);
});

test('TRS01 display restores the critical refund qualifier without changing the underlying local reference', () => {
  const p = JSON.parse(readFileSync('public/data/insurance-data.json')).products.find(x => x.id === 'travel-avo');
  const rows = evidenceEntries(p).filter(e => e.review && e.kind === 'citation');
  for (const [selector, expected] of [
    [/more than six \(6\) months/, /otherwise no refund/],
    [/immigration departure/, /immigration departure clearance/],
    [/automatic.*extended/i, /owing to an unexpected/],
    [/BlackAlert100%/, /Red Alert 50% Black Alert 100%/],
  ]) {
    const sourceRow = rows.find(e => selector.test(e.quote));
    assert.ok(sourceRow, String(selector));
    const {quote, url, page} = sourceRow;
    const value = reviewedQuoteDisplay(quote, url, page, quote);
    assert.match(value, expected);
    assert.equal(value.replaceAll(' ', ''), quote.replaceAll(' ', ''));
    assert.equal(reviewedQuoteDisplay(quote, url, page + 1, quote), quote);
  }
});

test('ZA Cancer: keep the verified title separate from the literal body and its amount', () => {
  const products = JSON.parse(readFileSync('public/data/insurance-data.json')).products;
  const p = products.find(item => item.id === 'critical-illness-za-insure');
  const entries = evidenceEntries(p);
  for (const [index, title, amount] of [[1, '2.4原位癌或初期癌症保障', '300,000'], [3, '2.2恩恤身故賠償', '5,000']]) {
    const entry = entries.find(e => e.kind === 'coverage' && e.index === index);
    const source = entry.url.split('#')[0], hash = PDF_DOCUMENT_HASHES[source];
    const body = [{str:entry.quote.slice(title.length)}];
    const check = (row, items = body, sha = hash) => spacingAfterScannedTitle(row, source, sha, items);
    assert.deepEqual(check(entry), [3, title.length, entry.quote.indexOf('港元') + 2]);
    assert.equal(check(entry, body, '0'.repeat(64)), null);
    assert.equal(check({...entry, review:{}}), null);
    assert.equal(check({...entry, page:99}), null);
    assert.equal(check(entry, []), null);
    assert.equal(check(entry, body.concat(body)), null);
    const display = reviewedQuoteDisplay(entry.quote, entry.url, entry.page, entry.quote);
    assert.ok(display.startsWith(title.slice(0, 3) + ' ' + title.slice(3) + ' '));
    assert.ok(display.includes('港元 ' + amount));
    assert.equal(display.replaceAll(' ', ''), entry.quote);
  }
});
