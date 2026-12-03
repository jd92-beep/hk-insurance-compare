import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clauseSourceLinks } from '../src/components/product/citation/clause-source.ts';
import { resolveEvidence } from '../src/lib/pdf-evidence.ts';

const query = (link) => new URL(link.href, 'https://example.test').searchParams;
const citation = (claim_field, claim_summary, url = 'https://example.test/policy.pdf#page=7') => ({
  claim_field,
  claim_summary,
  document: 'Policy wording',
  page: 7,
  quote: 'Policy conditions',
  url,
});

test('a unique exact clause citation opens its own source and keeps its physical page', () => {
  const product = {
    id: 'sample',
    key_terms: ['首年自負額：HK$500', '計劃A限香港'],
    exclusions: ['入境限制'],
    citations: [
      citation('key_terms', '首年自負額:HK$500'),
      citation('key_terms[1]', '計劃Ａ限香港'),
      citation('exclusions', '入境限制'),
    ],
  };
  const links = clauseSourceLinks(product);
  for (const [index, link] of [...links.key_terms, ...links.exclusions].entries()) {
    assert.equal(link.exact, true);
    assert.equal(resolveEvidence(product, query(link)).entry?.index, index);
    assert.equal(resolveEvidence(product, query(link)).entry?.page, 7);
  }
});

test('partial, wrong-topic, wrong-index, unsafe and ambiguous references stay pending', () => {
  const claim = '主約 A & B 可續保（指定條件）';
  const product = {
    id: 'sample',
    key_terms: [claim],
    exclusions: [],
    citations: [],
  };
  const sets = [
    [citation('key_terms', '主約 A & B 可續保')],
    [citation('exclusions', claim)],
    [citation('key_terms[1]', claim)],
    [citation('key_terms', claim, 'javascript:alert(1)')],
    [citation('key_terms', claim), citation('key_terms', claim, 'https://example.test/other.pdf#page=7')],
  ];
  for (const citations of sets) {
    const [link] = clauseSourceLinks({ ...product, citations }).key_terms;
    assert.equal(link.exact, false);
    assert.deepEqual(Object.fromEntries(query(link)), { product: 'sample', topic: 'key_terms', claim });
  }
});
