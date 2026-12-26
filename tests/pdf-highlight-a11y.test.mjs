import test from 'node:test';
import assert from 'node:assert/strict';
import { accessibleMeasuredSelection, accessibleScanExcerpt } from '../src/components/documents/pdf-highlight-a11y.ts';

const span=(a,b,c,d)=>({start:{run:a,offset:b},end:{run:c,offset:d}});
test('only measured heading or selected spans are exposed, never surrounding page text',()=>{
  const runs=['before ', '保障項目', '：醫療', ' unrelated ', '500', ' tail'];
  assert.deepEqual(accessibleMeasuredSelection(runs,[span(1,0,2,3)],'heading'),{kind:'heading',text:'保障項目：醫療',truncated:false});
  assert.deepEqual(accessibleMeasuredSelection(runs,[span(1,0,1,4),span(4,0,4,3)],'text'),{kind:'text',text:'保障項目 … 500',truncated:false});
});
test('invalid or empty spans fail closed rather than reading the page',()=>{
  const runs=['some text'];
  for(const spans of [[],[span(0,0,1,2)],[span(0,5,0,3)],[span(0,-1,0,2)],[span(0,0,0,99)]])assert.equal(accessibleMeasuredSelection(runs,spans,'text'),undefined);
});
test('long content is explicitly truncated without splitting Unicode characters',()=>{
  const text='🐶'.repeat(601),result=accessibleMeasuredSelection([text],[span(0,0,0,text.length)],'text');
  assert.equal(result.kind,'text');assert.equal(Array.from(result.text).length,600);assert.equal(result.truncated,true);assert.equal(result.text,'🐶'.repeat(600));
});
test('scanned regions identify saved excerpt separately from matched PDF text',()=>{
  assert.deepEqual(accessibleScanExcerpt(' 原先收錄摘錄 '),{kind:'scan',text:'原先收錄摘錄',truncated:false});
  assert.equal(accessibleScanExcerpt('  '),undefined);
});
