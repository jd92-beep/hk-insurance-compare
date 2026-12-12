import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clauseSourceLinks } from '../src/components/product/citation/clause-source.ts';
import { resolveEvidence } from '../src/lib/pdf-evidence.ts';
import { PDF_DOCUMENT_HASHES } from '../src/lib/generated/pdf-manifest.ts';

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

test('row-indexed citations disambiguate repeated wording without borrowing a sibling or generic source', () => {
  const claim = '計劃Ａ限香港';
  const product = {
    id: 'sample', key_terms: [claim, '計劃A限香港'], exclusions: [],
    citations: [citation('key_terms', claim), citation('key_terms[1]', claim)],
  };
  const [pending, exact] = clauseSourceLinks(product).key_terms;
  assert.equal(pending.exact, false);
  assert.equal(exact.exact, true);
  assert.equal(resolveEvidence(product, query(exact)).entry?.index, 1);
});

test('incomplete or conflicting matching indexed citations stay pending even with a complete generic citation', () => {
  const claim = '受保地域限制';
  const generic = citation('exclusions', claim);
  const indexed = citation('exclusions[0]', claim);
  const cases = [
    [{ ...indexed, url: 'javascript:alert(1)' }],
    [{ ...indexed, quote: '  ' }],
    [{ ...indexed, page: null }],
    [indexed, { ...indexed, page: 9 }],
    [indexed, { ...indexed, quote: '' }],
  ];
  for (const matching of cases) {
    const product = { id: 'sample', key_terms: [], exclusions: [claim], citations: [generic, ...matching] };
    const [link] = clauseSourceLinks(product).exclusions;
    assert.equal(link.exact, false);
    assert.equal(query(link).get('topic'), 'exclusions');
    assert.equal(query(link).get('claim'), claim);
  }
});

test('a mirrored citation with a missing legacy quote keeps the clause pending', () => {
  const claim = '指定保單條款';
  const [mirror] = Object.keys(PDF_DOCUMENT_HASHES);
  assert.ok(mirror);
  for (const quote of [undefined, null]) {
    const product = {
      id: 'sample', key_terms: [claim], exclusions: [],
      citations: [citation('key_terms', claim), { ...citation('key_terms[0]', claim, mirror), quote }],
    };
    const [link] = clauseSourceLinks(product).key_terms;
    assert.equal(link.exact, false);
    assert.equal(query(link).get('claim'), claim);
  }
});

test('a PDF needs its explicit physical page while an HTML reference can have no page', () => {
  const claim = '指定條件更新';
  const product = { id: 'sample', key_terms: [claim], exclusions: [] };
  for (const url of ['/docs/brochures/example.pdf#page=7', 'https://example.test/a.PDF?lang=zh#page=7']) {
    for (const page of [null, 0, -1, 3.5, 100001]) {
      const citations = [{ ...citation('key_terms', claim, url), page }];
      assert.equal(clauseSourceLinks({ ...product, citations }).key_terms[0].exact, false);
    }
  }
  const web = { ...citation('key_terms', claim, 'https://example.test/terms#conditions'), page: null };
  assert.equal(clauseSourceLinks({ ...product, citations: [web] }).key_terms[0].exact, true);
});
