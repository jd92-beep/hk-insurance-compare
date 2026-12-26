import test from 'node:test';
import assert from 'node:assert/strict';
import { GUIDES, GLOSSARY } from '../src/components/guides/guides-data.ts';
const tip = (id, title) => GUIDES.find(g => g.id === id).tips.find(t => t.title === title);
const term = name => GLOSSARY.find(t => t.term === name);

test('cooling-off starts after the earlier delivery, with conditional market adjustment', () => {
  const item = term('冷靜期');
  assert.match(item.definition, /較先交付/);
  assert.match(item.definition, /翌日/);
  assert.match(item.definition, /適用時或扣市值調整/);
  assert.equal(new URL(item.source.href).hostname, 'education.ia.org.hk');
});

test('pet coinsurance distinguishes owner share from insurer payment', () => {
  const item = tip('pet', '醫療賠償比例');
  assert.match(item.detail, /投保人.*自行分擔/);
  assert.match(item.detail, /唔等於保險公司賠償比例/);
  assert.equal(new URL(item.source.href).hostname, 'www.prudential.com.hk');
});

test('NCD example is hypothetical and does not confuse discount with payable percentage', () => {
  const item = term('NCD 無索償折扣');
  assert.match(item.example, /假設/);
  assert.match(item.example, /60%折扣.*10,000.*4,000/);
  assert.doesNotMatch(tip('motor', 'NCD 無索償折扣').detail, /最高可達六折/);
});

test('guaranteed renewal and waiting period remain qualified and link to regulator', () => {
  assert.match(tip('life', '續保條款').detail, /條件規限/);
  assert.match(tip('life', '續保條款').detail, /保費和條款未必不變/);
  assert.match(tip('critical-illness', '等候期').detail, /因計劃與疾病而異/);
  for (const [id, title] of [['life', '續保條款'], ['critical-illness', '等候期'], ['domestic-helper', '法定僱主責任']]) {
    assert.ok(tip(id, title).source?.href.startsWith('https://'));
  }
});
