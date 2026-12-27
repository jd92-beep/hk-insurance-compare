import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { externalCoverageReferences } from '../src/lib/external-coverage.ts';
import { evidenceEntries, evidenceHref, resolveEvidence } from '../src/lib/pdf-evidence.ts';
import { productEvidence } from '../src/components/product/citation/clause-source.ts';
import { comparisonBrief } from '../src/lib/comparison-export.ts';

const { products } = JSON.parse(readFileSync(new URL('../public/data/insurance-data.json', import.meta.url), 'utf8'));
const selected = ['life-blue','critical-illness-blue','accident-blue'].map(id => {
  const p = products.find(row => row.id === id); assert.ok(p, id); return p;
});
const options = { origin: 'https://site.example', snapshotDate: '2026-12-26', exportedAt: '2026-12-26T00:00:00.000Z', version: 'test' };
const sources = (p, index) => {
  const entries = evidenceEntries(p);
  const primary = entries.find(e => e.kind === 'coverage' && e.index === index);
  assert.ok(primary, `${p.id} coverage[${index}]`);
  return externalCoverageReferences(p, primary, entries);
};
const grouped = selected.flatMap(p => evidenceEntries(p).filter(e => e.kind === 'coverage').flatMap(row => {
  const related = sources(p, row.index);
  return related?.length ? [{ p, index: row.index, related }] : [];
}));
const failClosed = (p, index, label) => {
  assert.deepEqual(sources(p, index), [], `${p.id} coverage[${index}]: ${label}`);
  assert.equal(productEvidence(p).clauses.supplements.has(index), false, `${p.id}: ${label}`);
};

test('Reviewed Blue associations resolve within their own group without PDF review/highlight', () => {
  // Keep a per-product control: a new reference for one policy must not
  // mask a lost reference (or an entire missing group) for another.
  assert.deepEqual(selected.map(product => {
    const groups = grouped.filter(g => g.p === product);
    return [product.id, groups.length, groups.reduce((n, g) => n + g.related.length, 0)];
  }), [
    ['life-blue', 4, 8],
    ['critical-illness-blue', 7, 79],
    ['accident-blue', 8, 46],
  ]);
  for (const { p, index, related } of grouped) {
    const emitted = productEvidence(p).clauses.supplements.get(index);
    assert.equal(emitted.length, related.length, `${p.id}:${index}`);
    for (const [i, entry] of related.entries()) {
      assert.equal(p.citations[entry.index].claim_field, `coverage[${index}]`);
      assert.ok(entry.url.startsWith('https://')); assert.ok(entry.quote.trim());
      assert.equal(entry.review, undefined, 'external index is not a reviewed PDF highlight');
      assert.equal(entry.reviewKey, undefined);
      assert.equal(emitted[i].external, true);
      assert.equal(emitted[i].href, evidenceHref(p.id, entry));
      assert.notEqual(emitted[i].href, entry.url, 'evidence drawer differs from raw asset');
      const resolved = resolveEvidence(p, new URL(emitted[i].href, options.origin).searchParams);
      assert.equal(resolved.status, 'matched');
      assert.equal(resolved.entry.quote, entry.quote, 'verbatim excerpt retained');
      assert.equal(resolved.entry.url, entry.url, 'raw source retained separately');
    }
  }
});

test('each reviewed group fails closed on primary, edition, tier and entry-order changes', () => {
  for (const { p, index, related } of grouped) {
    for (const [label, change] of [
      ['primary item', q => { q.coverage[index].item += ' altered'; }],
      ['primary claim', q => { q.coverage[index].limit += ' altered'; }],
      ['primary quote', q => { q.coverage[index].quote += ' altered'; }],
      ['primary URL', q => { q.coverage[index].source_url += '&changed=1'; }],
      ['primary page', q => { q.coverage[index].page += 1; }],
      ['primary document', q => { q.coverage[index].document_name += ' altered'; }],
      ['document version', q => { q.source_document_version += ' altered'; }],
      ['tier', q => { q.plan_tiers.push('different plan'); }],
      ['group addition', q => { q.citations.push({...q.citations[related[0].index]}); }],
    ]) {
      const q = structuredClone(p); change(q); failClosed(q, index, label);
    }
    if (related.length > 1) {
      const q = structuredClone(p);
      [q.citations[related[0].index], q.citations[related[1].index]] = [q.citations[related[1].index], q.citations[related[0].index]];
      failClosed(q, index, 'reorder support');
    }
  }
});

test('each supporting citation is bound by claim field and exact excerpt, summary, page, URL and document', () => {
  for (const { p, index, related } of grouped) for (const entry of related) {
    for (const [field, value] of [
      ['claim_field', 'coverage[999]'], ['claim_summary', 'modified summary'],
      ['quote', 'modified verbatim excerpt'], ['page', (entry.page ?? 1) + 1],
      ['url', 'https://example.test/unrelated.pdf#page=1'], ['document', 'different document'],
    ]) {
      const q = structuredClone(p); q.citations[entry.index][field] = value;
      failClosed(q, index, `citation ${entry.index} ${field}`);
    }
  }
});

test('comparison export confines supplemental links to the correct product and coverage row', () => {
  const output = comparisonBrief(selected, options).content;
  for (const { p, index, related } of grouped) {
    const section = output.split(`產品ID：${p.id}`)[1]?.split('\n## ')[0];
    assert.ok(section, p.id);
    const table = section.split('### 保障資料（網站摘要）')[1].split('### 重要條款')[0];
    const rows = table.split('\n').filter(line => line.startsWith('| ')).slice(1);
    assert.equal(rows.length, p.coverage.length, p.id);
    const expected = related.map(e => new URL(evidenceHref(p.id, e), options.origin).href);
    const actual = [...rows[index].matchAll(/\[補充原文 \d+\]\(([^)]+)\)/g)].map(m => m[1]);
    assert.deepEqual(actual, expected, `${p.id}:${index}`);
    for (const url of expected) {
      assert.equal(rows.filter(row => row.includes(url)).length, 1, `${p.id}: link must not leak`);
      const target = new URL(url);
      assert.equal(target.searchParams.get('product'), p.id);
      assert.equal(target.searchParams.get('kind'), 'citation');
    }
    for (const entry of related) assert.ok(!actual.includes(entry.url), 'drawer link is not raw asset URL');
  }
});


test('export removes the affected group after mutation rather than emitting stale supplemental links', () => {
  for (const { p, index, related } of grouped) {
    for (const mutate of [q => { q.coverage[index].quote += ' changed'; },
      q => { q.citations[related[0].index].claim_field = 'coverage[999]'; },
      q => { q.source_document_version += ' changed'; }]) {
      const q = structuredClone(p); mutate(q);
      const section = comparisonBrief([q], options).content.split('### 保障資料（網站摘要）')[1].split('### 重要條款')[0];
      const rows = section.split('\n').filter(line => line.startsWith('| ')).slice(1);
      assert.doesNotMatch(rows[index], /\[補充原文 \d+\]/, `${p.id}:${index}`);
    }
  }
});

test('an unrelated product is not silently enrolled in the Blue external registry', () => {
  const q = structuredClone(selected[0]); q.id = 'unrelated-example';
  const entries = evidenceEntries(q);
  const row = entries.find(e => e.kind === 'coverage');
  assert.equal(externalCoverageReferences(q, row, entries), undefined);
});
