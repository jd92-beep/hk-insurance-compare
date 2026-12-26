import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'vite';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { comparableTiers, scopePlanText } from '../src/lib/plan-scope.ts';

test('certificate filters and selected plan examples state their actual scope', async () => {
  const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
  try {
    const [{ default: Coverage }, { default: Rail }] = await Promise.all([
      vite.ssrLoadModule('/src/components/product/CoverageSection.tsx'),
      vite.ssrLoadModule('/src/components/product/ProductSideRail.tsx'),
    ]);
    const product = JSON.parse(await readFile('public/data/insurance-data.json', 'utf8')).products.find(p => p.id === 'medical-aia');
    const tiers = comparableTiers(product);
    const tier = tiers.find(t => t.id === 'f00074');
    const scopedLimits = product.coverage.map(c => scopePlanText(c.limit, tier, tiers));
    const scopedCoverage = product.coverage.flatMap((c, i) => scopedLimits[i] ? [{ ...c, limit: scopedLimits[i].text }] : []);
    const render = element => renderToStaticMarkup(React.createElement(MemoryRouter, null, element));
    const html = render(React.createElement(Coverage, { coverage: product.coverage, scopedLimits, scopeName: tier.name }));
    assert.match(html, /全部已列摘要嘅級別（\d+）/);
    assert.match(html, /並非認可級別完整名單/);
    assert.doesNotMatch(html, /全部級別（/);
    const rail = render(React.createElement(Rail, { product, color: '#000', selectedTier: tier, scopedCoverage }));
    assert.match(rail, /已列認可級別示例/);
    assert.match(rail, /F00074-01-000-01/);
    assert.match(rail, /HK\$12,000,000/);
    assert.match(rail, /F00074-15-000-01 來源數字有差異/);
    assert.match(rail, /href="#pd-terms"/);
    const unrelated = tiers.find(t => t.id === 's00013');
    const other = render(React.createElement(Rail, { product, color: '#000', selectedTier: unrelated, scopedCoverage: [] }));
    assert.doesNotMatch(other, /F00074-15-000-01/);
    assert.doesNotMatch(other, /HK\$12,000,000/);
  } finally { await vite.close(); }
});
