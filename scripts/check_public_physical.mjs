import assert from 'node:assert/strict';

// Deliberately independent of the excerpt index. Cancellation and interruption,
// for example, carry identical amounts in this version of the benefit schedule.
const travelWiseRows = {
  'coverage[0]': ['醫療費用'],
  'coverage[1]': ['緊急醫療運送', '運返費用'],
  'coverage[2]': ['海外住院現金津貼'],
  'coverage[3]': ['乘搭交通工具之意外', '其他意外'],
  'coverage[4]': ['取消旅程'],
  'coverage[5]': ['行李及個人物品'],
  'coverage[6]': ['旅程延誤'],
  'coverage[7]': ['個人責任'],
  'coverage[9]': ['緊急啟程', '子女護送'],
  'coverage[10]': ['緊急入息援助'],
  'coverage[11]': ['旅程中斷'],
  'coverage[12]': ['行李延誤'],
  'coverage[13]': ['個人金錢', '旅遊證件'],
  'coverage[14]': ['信用卡保障'],
  'coverage[15]': ['家居物品保障'],
  'coverage[17]': ['取消旅程', '提早結束旅程'],
};

export function validateTravelWiseRows(entry, product, rows) {
  assert.equal(product.id, 'travel-aig');
  assert.equal(entry.kind, 'citation');
  const field = product.citations[entry.index].claim_field;
  const expected = travelWiseRows[field];
  assert.ok(expected, 'unexpected TravelWise comparison row');
  assert.equal(entry.page, field === 'coverage[17]' ? 3 : 2);
  assert.equal(entry.url, '/docs/brochures/aig-20250604_travelwise_brochure_co-price_tc-v8.pdf#page=' + entry.page);
  assert.deepEqual(rows.map(part => part.row), expected, 'wrong printed row for this benefit');
  for (const part of rows) {
    assert.deepEqual(part.columns, product.plan_tiers);
    for (const value of part.values) {
      if (value !== '不適用') assert.ok(entry.quote.includes(value), 'value must appear in signed excerpt');
    }
  }
}

// Shape validation only. Real PDF.js page coordinates remain a private gate.
export function validatePublicPhysicalRows(rows) {
  assert.ok(Array.isArray(rows) && rows.length > 0, 'physical rows must be a non-empty array');
  for (const row of rows) {
    assert.ok(row && typeof row === 'object' && !Array.isArray(row));
    assert.deepEqual(Object.keys(row).sort(), ['columns', 'row', 'values']);
    assert.ok(typeof row.row === 'string' && row.row.trim());
    for (const name of ['columns', 'values']) {
      assert.ok(Array.isArray(row[name]) && row[name].length === 2);
      assert.ok(row[name].every(v => typeof v === 'string' && v.trim()));
    }
  }
}
