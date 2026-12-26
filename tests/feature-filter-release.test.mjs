import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getCategoryFeatureTags, matchSingleFeature } from '../src/lib/feature-filters.ts';
const tag = (category, id) => getCategoryFeatureTags(category).find(x => x.id === id);
const p = (category, item, limit) => ({category, coverage:[{item,limit}], key_terms:[], exclusions:[]});
const matched = (category,id,item,limit) => matchSingleFeature(p(category,item,limit),tag(category,id)).matched;

test('deductible search does not turn unrelated benefits or larger amounts into deductibles', () => {
  for (const n of ['16,000','20,000','25,000','30,000','50,000','420,000','120,000']) {
    assert.equal(matched('medical','corporate-gap-deductible','造影保障',`每年 HK$${n}`),false,n);
  }
  assert.equal(matched('medical','corporate-gap-deductible','自付費','HK$20,000'),true);
  assert.equal(matched('medical','corporate-gap-deductible','每年保障額','20,000港元自付費；保障上限HK$120,000'),true);
  assert.equal(matched('medical','corporate-gap-deductible','每年保障額','0港元自付費，保障上限HK$420,000'),false);
  assert.equal(matched('medical','corporate-gap-deductible','自付費','不適用 HK$20,000'),false);
  const r=matchSingleFeature(p('medical','自付費','HK$30,000；保障限額HK$120,000'),tag('medical','corporate-gap-deductible'));
  assert.equal(r.matchedKeyword,'30,000');
});

test('private-room search does not mistake a semi-private room for a private room', () => {
  for(const room of ['半私家房','半私家病房','Semi-Private Room'])
    assert.equal(matched('medical','private-ward-tier','病房及膳食',room),false,room);
  for(const room of ['私家房','標準私家房','Private Room','半私家房及私家房'])
    assert.equal(matched('medical','private-ward-tier','病房及膳食',room),true,room);
  assert.equal(matched('medical','semi-private-tier','病房及膳食','半私家房'),true);
});

test('zero deductible recognises explicit synonyms without turning reimbursement into zero deductible', () => {
  for (const word of ['零自付費','0自付費','零墊底','零自負額'])
    assert.equal(matched('medical','zero-deductible-plan',word,'按條款適用'),true,word);
  assert.equal(matched('medical','zero-deductible-plan','醫療費用','全數賠償'),false);
  assert.equal(matched('medical','zero-deductible-plan','零自付費','不適用'),false);
});

test('generic numbers or ages alone do not establish unrelated specialised benefits', () => {
  assert.equal(matched('travel','schengen-compliant','醫療費用','HK$1,200,000'),false);
  assert.equal(matched('travel','schengen-compliant','申根簽證醫療','HK$1,200,000'),true);
  assert.equal(matched('high-end-medical','deductible-waiver-at-retirement','投保年齡','18至65歲'),false);
  assert.equal(matched('high-end-medical','deductible-waiver-at-retirement','轉換權','指定年齡可免核保調低自付費'),true);
  assert.equal(matched('top-up-medical','smm-excess','身故賠償','原有保額80%'),false);
  assert.equal(matched('top-up-medical','smm-excess','額外醫療','合資格超額醫療80%'),true);
  assert.equal(matched('accident','accidental-disability','身故保障','身故賠償100%'),false);
  assert.equal(matched('accident','accidental-disability','永久傷殘','按傷殘表賠償'),true);
  assert.equal(matched('life','guaranteed-renewable','投保年齡','18至80歲'),false);
  assert.equal(matched('life','guaranteed-renewable','保證續保','至80歲'),true);
  assert.equal(matched('domestic-helper','statutory-ec','公眾責任','HK$100,000,000'),false);
  assert.equal(matched('domestic-helper','statutory-ec','僱員補償','HK$100,000,000'),true);
});

test('catalogue examples retain genuine deductibles and exclude unrelated medical amounts', () => {
 const d=JSON.parse(readFileSync('public/data/insurance-data.json','utf8')); const by=id=>d.products.find(x=>x.id===id);
 assert.equal(matchSingleFeature(by('medical-avo'),tag('medical','corporate-gap-deductible')).matched,false);
 assert.equal(matchSingleFeature(by('medical-aia'),tag('medical','corporate-gap-deductible')).matched,true);
});
