import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const all = JSON.parse(readFileSync('public/data/insurance-data.json')).products;
const home = all.find(x => x.id === 'home-onedegree');
const pet = all.find(x => x.id === 'pet-onedegree');
const cited = (p, field, page) => p.citations.find(c => c.claim_field === field && c.page === page);

test('OneDegree Home: weather carve-back does not imply cover outdoors', () => {
  assert.match(home.exclusions[0], /三號.*黃色.*住所內.*較窄/);
  assert.match(home.coverage[5].limit, /界線內.*通常放在露天.*住所內/);
  for (const f of ['coverage[5]', 'exclusions[0]']) {
    assert.match(cited(home, f, 50).quote, /1.1.1anyproperty/);
  }
});

test('OneDegree Home: distinguish optional extensions and the preselected versus unbundled quote', () => {
  assert.match(home.coverage[22].limit, /尊尚佔用者另購.*3,000–30,000.*60個月.*保修/);
  assert.match(home.coverage[25].limit, /7個上課日.*未滿12歲.*18至65歲.*24小時/);
  const base = home.premium_sample.rows.find(row => row.plan === '500呎 · 標準計劃 · 原價');
  const preselected = home.premium_trials.flatMap(s => s.rows).find(row => row.plan === '結構＋停課及住院 · 標準計劃 · 原價');
  assert.deepEqual([base.noAge, preselected.noAge], [1086, 1706]);
});

test('OneDegree Pet: cash benefit, renewal-age ambiguity and optional FIP treatment stay qualified', () => {
  assert.match(pet.coverage[9].limit, /180天.*切片.*不保病況相關的癌症不賠/);
  assert.match(pet.coverage[10].limit, /4歲或以前初保、5歲或以後才升級.*原保障額.*新增額.*未明示/);
  for (const page of [35, 36, 53]) assert.ok(cited(pet, 'coverage[10]', page)?.quote);
  assert.match(pet.coverage[13].limit, /1至11歲.*28天.*GS-441524.*84日.*承保表/);
  assert.deepEqual(pet.premium_sample.rows.slice(0, 2).map(row => row.noAge), [2942, 273]);
  const firstYear = pet.premium_trials.find(t => t.scenario.startsWith('2歲') && t.trialOffer);
  assert.equal(firstYear.trialOffer.validUntil, '2026-12-31');
  assert.deepEqual(firstYear.rows.slice(0, 2).map(row => row.noAge), [2500, 232]);
});
