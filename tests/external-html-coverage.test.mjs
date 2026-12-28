import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evidenceEntries } from '../src/lib/pdf-evidence.ts';
import { htmlPage, externalCoverageGroup, externalCoverageReferencesWithRecord } from '../src/lib/external-coverage.ts';

const catalogue = JSON.parse(readFileSync(new URL('../public/data/insurance-data.json', import.meta.url))).products;
test('TL3 website extracts have a reachable source without inventing a PDF page', () => {
  const entries = evidenceEntries(catalogue.find(p => p.id === 'life-blue'));
  const rows = entries.filter(e => e.kind === 'coverage' && htmlPage(e));
  assert.deepEqual(rows.map(e => e.index), [5, 6]);
  for (const row of rows) {
    assert.equal(htmlPage(row), 'https://www.blue.com.hk/en/wecare-term-life-protection-plan-3');
    assert.equal(htmlPage({ ...row, quote: '  ' }), undefined);
    assert.equal(htmlPage({ ...row, url: row.url + '.pdf' }), undefined);
    assert.equal(htmlPage({ ...row, url: row.url + '#page=3' }), undefined);
    assert.equal(htmlPage({ ...row, page: 1 }), undefined);
  }
});

function fixture() {
  const p = structuredClone(catalogue.find(x => x.id === 'motor-boc-group-insurance'));
  p.id = 'test-html'; p.source_document_version = 'v1'; p.plan_tiers = ['A', 'B'];
  p.coverage = [{ item: '保障', limit: 'A: 10; B: 20', document_name: 'Company page',
    source_url: 'https://insurer.example/product?lang=zh', page: null, quote: '保障條款原文。' }];
  p.citations = [{ claim_field: 'coverage[0]', claim_summary: '額外條件', document: 'Company page',
    url: 'https://insurer.example/product?lang=zh#terms', page: null, quote: '實際原文及條件。' },
  { claim_field: 'coverage[0]', claim_summary: '第二條件', document: 'Company page',
    url: 'https://insurer.example/product?lang=zh', page: null, quote: '其他實際條件。' }];
  p.source_urls = []; return p;
}
function resolve(p, record) {
  const entries = evidenceEntries(p); const row = entries.find(x => x.kind === 'coverage' && x.index === 0);
  return row ? externalCoverageReferencesWithRecord(p, row, entries, record) : [];
}
function sign(p) {
  const entries = evidenceEntries(p); const row = entries.find(x => x.kind === 'coverage');
  const group = externalCoverageGroup(p, row, entries); assert.ok(group);
  return { version: p.source_document_version, tiers: [...p.plan_tiers], groups: { 0: group.stamps } };
}

test('manually signed HTML on one HTTPS page resolves as external, not a PDF review', () => {
  const p = fixture(); const record = sign(p); const refs = resolve(p, record);
  assert.ok(record.groups[0][0].startsWith('html:'));
  assert.equal(refs.length, 2);
  assert.ok(refs.every(x => x.page === null && !x.review && !x.reviewKey));
  assert.equal(resolve(p, undefined), undefined);
});

test('edited primary or reference content, link, grouping, version and tiers fail closed', () => {
  const original = fixture(); const record = sign(original);
  for (const mutate of [
    p => p.coverage[0].item += 'x', p => p.coverage[0].limit += 'x',
    p => p.coverage[0].quote += 'x', p => p.coverage[0].document_name += 'x',
    p => p.coverage[0].source_url += '&other=1', p => p.coverage[0].page = 1,
    p => p.citations[0].quote += 'x', p => p.citations[0].claim_summary += 'x',
    p => p.citations[0].document += 'x', p => p.citations[0].url += '&other=1',
    p => p.citations[0].claim_field = 'coverage[1]', p => p.citations.reverse(),
    p => p.citations.push({ ...p.citations[0] }),
    p => p.citations.push({ ...p.citations[0], url: 'javascript:alert(1)' }),
    p => p.source_document_version += 'x',
    p => p.plan_tiers.reverse(), p => p.plan_tiers.push('C'),
  ]) {
    const p = structuredClone(original); mutate(p); assert.deepEqual(resolve(p, record), []);
  }
});

test('review cannot sign invalid HTML, disguised PDFs, synthetic page fragments or different pages', () => {
  for (const mutate of [
    p => p.coverage[0].source_url = 'http://insurer.example/product',
    p => p.coverage[0].source_url += '#page=None',
    p => p.coverage[0].source_url = 'https://insurer.example/policy.pdf',
    p => p.coverage[0].source_url = 'https://insurer.example/download?file=policy.pdf',
    p => p.coverage[0].source_url = 'https://insurer.example/download?format=pdf',
    p => p.coverage[0].quote = '  ', p => p.coverage[0].page = 2,
    p => p.citations[0].url = 'https://insurer.example/other',
    p => p.citations[0].url += '#page=None',
    p => p.citations[0].url = 'https://insurer.example/policy.pdf',
    p => p.citations[0].url = 'http://insurer.example/product',
    p => p.citations[0].quote = ' ', p => p.citations[0].page = 2,
  ]) {
    const p = fixture(); mutate(p); const entries = evidenceEntries(p);
    const row = entries.find(x => x.kind === 'coverage');
    assert.equal(row && externalCoverageGroup(p, row, entries), undefined);
  }
});

test('archived HTML quotations cannot be reused as active policy proof', () => {
  const p = fixture();
  p.record_status = 'archived';
  const record = sign(p);
  assert.equal(resolve(p, record).length, 2);
  p.record_status = 'active';
  assert.deepEqual(resolve(p, record), []);
});

test('secondary pages need explicit review, the same active insurer origin and the full registered set', () => {
  const p = fixture();
  p.record_status = 'active';
  p.citations[1].url = 'https://insurer.example/claims/example';
  p.source_urls = [p.coverage[0].source_url, p.citations[1].url];
  const pair = (p, related) => {
    const entries = evidenceEntries(p);
    return externalCoverageGroup(p, entries.find(x => x.kind === 'coverage'), entries, related);
  };
  assert.equal(pair(p, false), undefined);
  const { stamps } = pair(p, true);
  assert.match(stamps[0], /^html:related:/);
  const record = { version: p.source_document_version, tiers: [...p.plan_tiers], groups: { 0: stamps } };
  assert.equal(resolve(p, record).length, 2);
  assert.deepEqual(resolve(p, { ...record, groups: { 0: [stamps[0].replace('related:', ''), ...stamps.slice(1)] } }), []);
  for (const edit of [
    x => x.record_status = 'archived',
    x => x.source_urls.shift(),
    x => x.source_urls.pop(),
    x => x.source_urls[1] = x.citations[1].url = 'https://other.example/claims/example',
    x => x.source_urls[1] = x.citations[1].url = 'https://insurer.example/terms.pdf',
    x => x.citations[1].quote = ' ',
  ]) {
    const copy = structuredClone(p);
    edit(copy);
    assert.equal(pair(copy, true), undefined);
    assert.deepEqual(resolve(copy, record), []);
  }
  p.citations[1].quote += ' changed';
  assert.deepEqual(resolve(p, record), []);
});
