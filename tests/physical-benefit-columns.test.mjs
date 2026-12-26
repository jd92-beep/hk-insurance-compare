import { publicPdfScope, requiresPrivatePdf } from './helpers/pdf-test-scope.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { findQuoteHighlights, reviewedFragments } from '../src/lib/pdf-evidence.ts';
import { visiblePdfText } from '../src/lib/pdf-visible-text.ts';

const file = new URL('../public/docs/brochures/liberty-hk-privilege-motor-brochure.pdf', import.meta.url);
const task = publicPdfScope ? null : getDocument({ data: new Uint8Array(readFileSync(file)), verbosity: 0 });
const pdf = task ? await task.promise : null;
const page = pdf ? await pdf.getPage(3) : null;
const layout = page ? (await visiblePdfText(pdf, page)).items.filter(x => typeof x.str === 'string') : [];
const runs = layout.map(x => x.str);
const columns = ["Privilege Policy's Exclusive Benefits", "Standard Comprehensive Policy's Benefits"];
const at = (text, from = 0) => { const i = runs.findIndex((x, j) => j >= from && x === text); assert.ok(i >= 0, text); return i; };
const quoteBetween = (start, end) => runs.slice(start, end + 1).join('');
const mk = (row, values) => ({row,columns:[...columns],values});
const spanText = span => runs.slice(span.start.run, span.end.run + 1).map((s,i,a) =>
  s.slice(i === 0 ? span.start.offset : 0, i === a.length - 1 ? span.end.offset : undefined)).join('').replace(/\s/g, '');
const match = (a, b, rows) => findQuoteHighlights(runs, quoteBetween(a,b), rows, layout);

test('real page 3: rows bind their literal labels to both physical columns', { skip: requiresPrivatePdf }, () => {
  const rows=[mk('BodilyInjury',['HK$100M','HK$100M']),mk('PropertyDamage',['HK$5M','HK$2M'])];
  const a=at('Bodily Injury'), b=at('HK$5M');
  const result=match(a,b,rows); assert.equal(result.status,'matched');
  assert.deepEqual(result.spans.map(spanText),['BodilyInjury','HK$100M','HK$100M','PropertyDamage','HK$5M','HK$2M']);
  assert.deepEqual(reviewedFragments(quoteBetween(a,b),{highlight_segments:rows}),[
    'BodilyInjury',columns[0],'HK$100M',columns[1],'HK$100M',
    'PropertyDamage',columns[0],'HK$5M',columns[1],'HK$2M']);
});

test('real split numeric runs, bullets, ticks and X are whole, distinct cells', { skip: requiresPrivatePdf }, () => {
  for (const [label,values,end] of [
    ["Driver'sLifeProtection",['HK$350,000','HK$100,000'],'0,000'],
    ['PolicyPeriodLimit',['HK$20,000','HK$5,000'],'HK$20,000'],
    ['DailyLimit',['HK$4,000','HK$1,000'],'HK$4,000'],
    ['LossofPersonalEffects',['✓','X'],'✓'],
    ['Uptoor15%ofSumInsuredwhicheveristhelesser',['HK$100,000','HK$60,000'],'HK$100,000'],
  ]) {
    const start = runs.findIndex(s=>s.replace(/\s/g,'')===label);assert.ok(start>=0,label);
    // The desired left-hand value is painted after the right-hand one.
    const last = runs.findLastIndex((s,i)=>i>=start && s===end);
    const out=match(start,last,[mk(label,values)]); assert.equal(out.status,'matched',label);
    assert.deepEqual(out.spans.map(spanText),[label,...values],label);
  }
});

test('no layout, mixed formats, wrong values or swapped columns fail closed', { skip: requiresPrivatePdf }, () => {
  const a=at('Bodily Injury'), b=at('HK$5M'), quote=quoteBetween(a,b);
  const good=mk('PropertyDamage',['HK$5M','HK$2M']);
  assert.notEqual(findQuoteHighlights(runs,quote,[good]).status,'matched');
  for (const rows of [
    [mk('PropertyDamage',['HK$2M','HK$5M'])],
    [mk('PropertyDamage',['HK$100M','HK$100M'])],
    [mk('PropertyDamage',['HK$5','HK$2M'])],
    [mk('PropertyDamage',['HK$5M','HK$2M']), 'BodilyInjury'],
    [{...good,extra:1}], [{...good,columns:[columns[1],columns[0]]}],
    [{...good,columns:['missing header',columns[1]]}],
  ]) assert.notEqual(findQuoteHighlights(runs,quote,rows,layout).status,'matched');
  assert.deepEqual(reviewedFragments(quote,{highlight_segments:[good,'bad']}),[]);
});

test('repeated signed label and altered or repeated whole signed quote do not match', { skip: requiresPrivatePdf }, () => {
  const a=at('Bodily Injury'),b=at('HK$5M'),q=quoteBetween(a,b), row=mk('PropertyDamage',['HK$5M','HK$2M']);
  assert.notEqual(findQuoteHighlights(runs,q+'missing',[row],layout).status,'matched');
  assert.notEqual(findQuoteHighlights(runs,q+q,[row],layout).status,'matched');
  assert.notEqual(findQuoteHighlights([...runs,...runs],q,[row],[...layout,...layout]).status,'matched');
});

test('rotated, missing, shifted, duplicated, extra or invalid geometry cannot pass', { skip: requiresPrivatePdf }, () => {
  const a=at('Bodily Injury'), b=at('HK$5M'), quote=quoteBetween(a,b);
  const row=mk('PropertyDamage',['HK$5M','HK$2M']);
  const label=at('Property Damage'), l=at('HK$5M'), r=at('HK$2M');
  for (const mutate of [
    xs => { xs[label].transform[1] = 1; },
    xs => { xs[l].transform[0] = 0; }, xs => { xs[r].width = 0; },
    xs => { xs[r].transform[5] += 8; }, xs => { xs[l].transform[4] += 150; },
    xs => { xs[label].height = NaN; },
  ]) {
    const xs=structuredClone(layout); mutate(xs);
    assert.notEqual(findQuoteHighlights(runs,quote,[row],xs).status,'matched');
  }
  for (const extra of [
    {...structuredClone(layout[r]),str:'UNEXPECTED',transform:[...layout[r].transform.slice(0,4),layout[r].transform[4]+35,layout[r].transform[5]],width:20},
    structuredClone(layout[at("Privilege Policy's")]),
    {...structuredClone(layout[label]),str:'•',transform:[...layout[label].transform.slice(0,4),layout[label].transform[4]-10,layout[label].transform[5]]},
  ]) {
    const xs=[...layout,extra], rr=[...runs,extra.str];
    assert.notEqual(findQuoteHighlights(rr,quote,[row],xs).status,'matched');
  }
});
