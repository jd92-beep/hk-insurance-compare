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
    const active = render(get('life-blue'), get('life-aia'));
    assert.match(active, /守康易定期壽險計劃/);
    assert.doesNotMatch(active, /內容最新性：未核實|僅核到保單服務/);
  } finally { await vite.close(); }
});
