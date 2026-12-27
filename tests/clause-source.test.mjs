import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { clauseSourceLinks } from '../src/components/product/citation/clause-source.ts';
import { resolveEvidence } from '../src/lib/pdf-evidence.ts';
import { PDF_DOCUMENT_HASHES } from '../src/lib/generated/pdf-manifest.ts';

const query = (link) => new URL(link.href, 'https://example.test').searchParams;

test('cross-page benefit links open the condition, never a different certificate or an unreviewed quote', () => {
  const data = JSON.parse(readFileSync(new URL('../public/data/insurance-data.json', import.meta.url), 'utf8'));
  const product = data.products.find(p => p.id === 'medical-axa');
  const { supplements } = clauseSourceLinks(product);
  assert.ok(supplements.size >= 96);
  const [index, [link]] = supplements.entries().next().value;
  const row = product.coverage[index];
  const { entry } = resolveEvidence(product, query(link));
  assert.equal(entry.kind, 'citation');
  assert.equal(entry.page, link.page);
  assert.equal(entry.url.split('#')[0], row.source_url.split('#')[0]);
  assert.notEqual(link.page, row.page);
  assert.match(link.summary, /24小時|醫療疏忽|跟進門診/);
  const wrong = structuredClone(product);
  wrong.coverage[index].source_url = '/docs/different.pdf';
  assert.equal(clauseSourceLinks(wrong).supplements.has(index), false);
  const edited = structuredClone(product);
  edited.citations[entry.index].quote += 'changed';
  assert.equal(clauseSourceLinks(edited).supplements.has(index), false);
});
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

test('separate tariff and policy with same page number require two exact approvals', () => {
  const data = JSON.parse(readFileSync(new URL('../public/data/insurance-data.json', import.meta.url), 'utf8'));
  const product = data.products.find(p => p.id === 'motor-aig');
  for (const [index, amount, text] of [[6, 'HK$500', 'Rental Car'], [7, 'HK$4,000', 'Windscreen Protection']]) {
    const links = clauseSourceLinks(product).supplements.get(index);
    const link = links.find(s => s.summary.includes(amount));
    const { entry } = resolveEvidence(product, query(link));
    assert.ok(entry.quote.includes(text));
    assert.match(entry.url, /auto-select-brochure/);
    assert.match(product.coverage[index].source_url, /private-motor-policy/);
    assert.equal(product.coverage[index].page, link.page);
    assert.equal(link.page, 3);
    const reject = fn => {
      const mutated = structuredClone(product);
      fn(mutated);
      assert.ok(!clauseSourceLinks(mutated).supplements.get(index)?.some(s => s.summary.includes(amount)));
    };
    reject(p => { p.coverage[index].limit += ' changed'; });
    reject(p => { p.coverage[index].quote += ' changed'; });
    reject(p => { p.coverage[index].source_url = entry.url; });
    reject(p => { p.citations[entry.index].quote += ' changed'; });
    reject(p => { p.citations[entry.index].claim_field = 'coverage[8]'; });
    reject(p => { p.plan_tiers = ['changed']; });
  }
});


test('reviewed clause groups bind a unique location for every passage, including two on the same page', () => {
  const { products } = JSON.parse(readFileSync(new URL('../public/data/insurance-data.json', import.meta.url)));
  const pins = JSON.parse(readFileSync(new URL('../src/lib/generated/reviewed-clause-links.json', import.meta.url)));
  assert.ok(pins['medical-aia']['key_terms[6]']);
  let repeatedPage = false;
  for (const [id, fields] of Object.entries(pins)) {
    const p = products.find(p => p.id === id);
    const rows = clauseSourceLinks(p);
    for (const [field, stamps] of Object.entries(fields)) {
      const [, name, index] = /^(key_terms|exclusions)\[(\d+)\]$/.exec(field);
      const source = rows[name][index];
      assert.ok(source.exact && source.related?.length, id + ':' + field);
      const links = [source, ...source.related];
      assert.equal(links.length, stamps.length);
      assert.equal(new Set(links.map(l => l.href)).size, links.length);
      const pages = new Set();
      for (const link of links) {
        const pos = Number(query(link).get('entry'));
        const ref = p.citations[pos];
        assert.equal(ref.claim_field, field);
        if (link !== source) {
          assert.equal(link.page, ref.page);
          assert.equal(link.document, ref.document);
          assert.equal(link.external, ref.url.startsWith('https:'));
        }
        if (ref.page && pages.has(ref.url)) repeatedPage = true;
        pages.add(ref.url);
      }
    }
  }
  assert.ok(repeatedPage);
});

test('AIA: link the actual deductible, waiver, and both language versions; fail closed on an incomplete group', () => {
  const { products } = JSON.parse(readFileSync(new URL('../public/data/insurance-data.json', import.meta.url)));
  const p = products.find(p => p.id === 'medical-aia');
  const find = product => clauseSourceLinks(product).key_terms[6];
  const main = find(p);
  const entries = [main, ...main.related].map(l => resolveEvidence(p, query(l)).entry);
  assert.deepEqual(entries.map(e => e.page), [44, 20, 38, null, null]);
  assert.match(entries[0].quote, /3,125.*75歲.*書面建議/);
  assert.match(entries[1].quote, /首九十.*已察覺或理應察覺/);
  assert.match(entries[2].quote, /惡性癌及原位癌/);
  assert.match(entries[3].url, /zh-hk/);
  assert.match(entries[3].quote, /3,150/);
  assert.match(entries[4].url, /\/en\//);
  assert.match(entries[4].quote, /3,125/);
  for (const mutate of [
    p => { p.citations[entries[1].index].quote += ' changed'; },
    p => { p.citations[entries[3].index].url = entries[4].url; },
    p => { p.citations[entries[4].index].claim_field = 'key_terms[7]'; },
    p => { p.key_terms[6] = p.key_terms[7]; },
    p => { p.citations.splice(entries[1].index, 1); },
  ]) {
    const changed = structuredClone(p);
    mutate(changed);
    assert.equal(find(changed).exact, false);
    assert.equal(find(changed).related, undefined);
  }
});

test("one verified heading and one verified full cell on the same page stay independently accessible", () => {
  const { products } = JSON.parse(readFileSync(new URL('../public/data/insurance-data.json', import.meta.url), 'utf8'));
  const product = products.find(p => p.id === 'critical-illness-axa');
  const amount = p => clauseSourceLinks(p).supplements.get(2)?.find(link => query(link).get('entry') === '16');
  const link = amount(product);
  assert.ok(link);
  const { entry } = resolveEvidence(product, query(link));
  assert.equal(entry.page, 29);
  assert.equal(entry.kind, 'citation');
  assert.equal(entry.quote, product.coverage[2].quote);
  assert.ok(entry.review && !entry.review.coverage_heading);
  assert.ok(entry.quote.includes("HKD400,000") && entry.quote.includes("livebirth"));
  for (const edit of [
    p => { p.coverage[2].item += 'X'; },
    p => { p.citations[16].quote += 'X'; },
    p => { p.citations[16].page += 1; },
  ]) {
    const changed = structuredClone(product);
    edit(changed);
    assert.equal(amount(changed), undefined);
  }
});
