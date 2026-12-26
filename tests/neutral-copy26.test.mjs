import test from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORY_PERSONA_PRESETS } from '../src/lib/feature-filters.ts';
import { GLOSSARY, FAQS } from '../src/components/guides/guides-data.ts';
import { HOME_SCENARIOS } from '../src/lib/homeRanking.ts';

test('scenario shortcuts do not claim a winner or unmeasured value', () => {
  for (const presets of Object.values(CATEGORY_PERSONA_PRESETS)) {
    for (const preset of presets) {
      assert.doesNotMatch(preset.label, /首選|性價比|之王|無憂|全方位|全包/);
      assert.doesNotMatch(preset.description, /平玩|高端全保|全包/);
    }
  }
  const selected = CATEGORY_PERSONA_PRESETS['critical-illness'].find(p => p.id === 'young-budget-pure-protection');
  assert.equal(selected.label, '🚀 年輕人：早期危疾及心血管');
  assert.deepEqual(selected.featureIds, ['simplified-exam-free', 'early-stage-cis', 'premium-waiver', 'stroke-cardio-extra']);
  assert.equal(selected.icon, '🚀');
  assert.deepEqual(HOME_SCENARIOS.map(s => s.id), ['tenant', 'owner', 'landlord', 'pet', 'helper', 'leaks']);
});

test('guide does not infer instant quote from missing premium', () => {
  const glossary = GLOSSARY.find(item => item.term === '即時報價');
  const faq = FAQS.find(item => item.q === '點解有啲產品冇保費？');
  assert.ok(glossary && faq);
  assert.match(faq.a, /唔代表可以即時報價/);
  assert.doesNotMatch(faq.a, /會標示「官網即時報價」/);
  assert.doesNotMatch(glossary.example, /多數.*即時報價/);
  assert.match(glossary.definition, /按渠道確認/);
});

test('the operator disclosure is a dated statement rather than a permanent promise', async () => {
  const { OPERATOR_DISCLOSURE: disclosure } = await import('../src/lib/operator-disclosure.ts');
  assert.equal(disclosure.asOf, '2026-12-26');
  assert.match(disclosure.purpose, /資料比較.*唔向使用者收費/);
  assert.match(disclosure.payments, /冇收取.*點擊費、轉介費、成交佣金或贊助/);
  assert.match(disclosure.scope, /將來可能改變/);
  assert.doesNotMatch(JSON.stringify(disclosure), /永不|永遠|從不|持牌|保證/);
});
