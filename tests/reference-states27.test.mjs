import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const products = JSON.parse(readFileSync('public/data/insurance-data.json')).products;
const get = id => products.find(product => product.id === id);

test('related cards retain unverified and service records with their visible state', async () => {
  const [{ createServer }, { default: React }, { renderToStaticMarkup }, { MemoryRouter }] = await Promise.all([
    import('vite'), import('react'), import('react-dom/server'), import('react-router'),
  ]);
  const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' });
  try {
    const { default: RelatedProducts } = await vite.ssrLoadModule('/src/components/product/RelatedProducts.tsx');
    const { CompareProvider } = await vite.ssrLoadModule('/src/providers/CompareProvider.tsx');
    const render = (current, candidate) => renderToStaticMarkup(React.createElement(MemoryRouter, null,
      React.createElement(CompareProvider, null, React.createElement(RelatedProducts, {
        current, categoryProducts: [current, candidate], catName: '保險',
      }))));
    const unverified = render(get('life-aia'), get('life-blue'));
    assert.match(unverified, /WeCare 定期人壽保障計劃 TL3/);
    assert.match(unverified, /內容最新性：未核實/);
    const service = render(get('high-end-aia-ceo'), get('high-end-axa-global-elite'));
    assert.match(service, /僅核到保單服務；新投保待核/);
    assert.doesNotMatch(service, /已停售/);
    assert.equal(render(get('topup-bowtie-combat'), get('topup-bupa-carepro')), '');
    assert.equal(render(get('pet-bowtie'), get('pet-fwd')), '');
    const active = render(get('life-blue'), get('life-aia'));
    assert.match(active, /守康易定期壽險計劃/);
    assert.doesNotMatch(active, /內容最新性：未核實|僅核到保單服務/);
  } finally { await vite.close(); }
});

test('an obsolete category or unknown policy cannot initiate a new comparison', async () => {
  const { canOfferComparison } = await import('../src/lib/product-availability.ts');
  const { peerProducts } = await import('../src/lib/catalogue-release.ts');
  const alias = get('topup-bowtie-combat');
  const unidentified = get('pet-bowtie');
  for (const record of [alias, unidentified, { ...unidentified, identity_unconfirmed: false }]) {
    assert.equal(canOfferComparison(record), false);
    assert.deepEqual(peerProducts(products, record), []);
  }
  assert.equal(canOfferComparison(get(alias.canonical_product_id)), true);
  assert.equal(canOfferComparison(get('pet-fwd')), true);
});
