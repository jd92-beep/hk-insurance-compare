import test from 'node:test';
import assert from 'node:assert/strict';
import { publicSourceLink } from '../src/lib/public-source-link.ts';

test('public links use exact reviewed document and page, private links preserve mirrors', () => {
  const p = '/docs/brochures/aia-ceo-medical-plan-5-tc.pdf#page=4';
  assert.deepEqual(publicSourceLink(p, null, true), { url: 'https://www.aia.com.hk/content/dam/hk/zh-hk/pdf/product-brochure/individuals/ceo-medical-plan-5/CEO5_tc.pdf#page=4', sourcePageOnly: false });
  assert.deepEqual(publicSourceLink(p, null, false), { url: p, sourcePageOnly: false });
});

test('publisher page never inherits a PDF page and unresolved local URL fails closed', () => {
  const p = '/docs/brochures/bupa-global-hk-elite-renewal-notice-202505.pdf#page=4';
  assert.deepEqual(publicSourceLink(p, null, true), { url: 'https://www.bupaglobal.com/en/private-health-insurance/hk', sourcePageOnly: true });
  assert.equal(publicSourceLink('/docs/brochures/unknown.pdf#page=4', null, true), null);
  assert.equal(publicSourceLink('javascript:alert(1)', null, true), null);
  assert.equal(publicSourceLink('https://user:pass@example.org/test.pdf', null, true), null);
});
