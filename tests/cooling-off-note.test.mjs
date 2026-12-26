import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { mentionsLifeCoolingOff } from '../src/lib/cooling-off.ts';

test('conditional regulatory context requires displayed life terms mentioning a 21-day cooling-off period', () => {
  assert.equal(mentionsLifeCoolingOff('life', '冷靜期通知交付後緊接21個曆日'), true);
  assert.equal(mentionsLifeCoolingOff('life', '21 calendar days cooling-off period'), true);
  assert.equal(mentionsLifeCoolingOff('life', '冷靜期通知交付後'), false);
  assert.equal(mentionsLifeCoolingOff('life', '21個曆日內提交資料'), false);
  assert.equal(mentionsLifeCoolingOff('medical', '冷靜期21個曆日'), false);
  assert.equal(mentionsLifeCoolingOff('life', '冷靜期30日'), false);
});

test('context is explicitly separate and links only to the two cited official sections', () => {
  const source = fs.readFileSync('src/components/common/CoolingOffNote.tsx', 'utf8');
  assert.match(source, /並非此保單條文/);
  assert.match(source, /翌日起計 21 個曆日/);
  assert.match(source, /下一個工作日/);
  assert.match(source, /不適用於按現有保單行使轉換權或為現有保單加入附加保障/);
  assert.match(source, /個別合約權利須另核對/);
  assert.match(source, /GL29\.pdf#page=6/);
  assert.match(source, /GL29\.pdf#page=7/);
  assert.equal((source.match(/rel="noopener noreferrer"/g) ?? []).length, 2);
  assert.doesNotMatch(source, /data-pdf-highlight/);
});
