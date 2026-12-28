import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('homepage renders only a verified published sample, with periods, source and non-quote label', async () => {
  const [{ createServer }, { default: React }, { renderToStaticMarkup }, { MemoryRouter }] = await Promise.all([
    import('vite'), import('react'), import('react-dom/server'), import('react-router'),
  ]);
  const data = JSON.parse(readFileSync('public/data/insurance-data.json'));
  const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' });
  try {
    const { FeaturedPremium } = await vite.ssrLoadModule('/src/pages/home/FeaturedCompare.tsx');
    const render = p => renderToStaticMarkup(React.createElement(MemoryRouter, null, React.createElement(FeaturedPremium, { product: p })));
    const fwd = data.products.find(p => p.id === 'travel-fwd');
    const html = render(fwd);
    assert.equal(fwd.premium_sample.checked, '2026-12-28');
    for (const value of ['單次7日日本', '全年亞洲', 'HK$207', 'HK$1,403', fwd.premium_sample.checked, '唔係你嘅即時報價', '查保費表']) assert.ok(html.includes(value), value);
    assert.ok(html.includes(`href="${fwd.premium_sample.source}"`));
    assert.doesNotMatch(html, /此比較示例未列參考保費/);
    const changed = structuredClone(fwd);
    changed.premium_sample.rows[0].noAge = 999999;
    const rejected = render(changed);
    assert.doesNotMatch(rejected, /999,999/);
    assert.match(rejected, /此比較示例未列參考保費/);
    const bc = render(data.products.find(p => p.id === 'travel-blue-cross'));
    assert.match(bc, /尊尚/); assert.match(bc, /HK\$462/); assert.match(bc, /2024年11月/);
  } finally { await vite.close(); }
});
