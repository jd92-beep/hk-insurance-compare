import test from 'node:test';
import assert from 'node:assert/strict';
import { featuredLines, featuredMatrix } from '../src/lib/featured-lines.ts';

test('named age-band plans transpose without losing separate conditions', () => {
  const value = '經濟計劃：60日至70歲HK$500,000，71至80歲HK$250,000；特選計劃：60日至70歲HK$1,000,000，71至80歲HK$500,000；適用條件：180天內；病房每日HK$3,000。';
  assert.deepEqual(featuredLines(value), ['60日至70歲', '經濟 HK$500,000', '特選 HK$1,000,000', '71至80歲', '經濟 HK$250,000', '特選 HK$500,000', '適用條件：180天內', '病房每日HK$3,000。']);
  const rows = featuredMatrix([value, '尊尚 HK$1,200,000／智選 HK$600,000']);
  assert.deepEqual(rows.slice(1, 3).map(row => row.map(cell => cell[0]?.label)), [['經濟', '尊尚'], ['特選', '智選']]);
  assert.match(rows.at(-1)[0].map(cell => 'note' in cell ? cell.note : `${cell.label} ${cell.value}`).join(' '), /71至80歲.*250,000.*500,000.*180天內.*3,000/);
});

test('different bands and incomplete additional plan are not transposed', () => {
  const unequal = '經濟計劃：60日至70歲HK$5，71至80歲HK$2；特選計劃：60日至69歲HK$10，70至80歲HK$5';
  const incomplete = '經濟計劃：60日至70歲HK$5，71至80歲HK$2；特選計劃：60日至70歲HK$10，71至80歲HK$5；頭等計劃：條件待核';
  assert.deepEqual(featuredLines(unequal), unequal.split('；'));
  assert.deepEqual(featuredLines(incomplete), incomplete.split('；'));
});
