import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { comparableTiers, scopePlanText } from '../src/lib/plan-scope.ts';

test('product coverage and the plan matrix keep other plan amounts out of a focused cell', async () => {
  const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
  try {
    const { default: CoverageSection } = await vite.ssrLoadModule('/src/components/product/CoverageSection.tsx');
    const { default: PlanTiersSection } = await vite.ssrLoadModule('/src/components/product/PlanTiersSection.tsx');
    const multi = '經濟計劃：HK$100,000；頭等計劃：HK$300,000';
    const product = {
      id: 'tier-test',
      category: 'travel',
      plan_tiers: ['經濟計劃', '頭等計劃'],
      coverage: [
        { item: '醫療保障', limit: multi },
        { item: '共用保障', limit: '所有計劃：實際費用' },
        { item: '待分類保障', limit: 'HK$999,999' },
      ],
      premium_range: '經濟計劃：HK$100；頭等計劃：HK$300',
      premium_notes: '',
    };
    const tiers = comparableTiers(product);
    assert.equal(tiers.length, 2);
    const { MemoryRouter } = await import("react-router");
    const support = [
      { href: "/documents?ref=first", page: 2, summary: "條款對照：醫療保障 · 受醫療需要限制" },
      { href: "/documents?ref=second", page: 2, summary: "條款對照：醫療保障 · 受醫療需要限制" },
      { href: "/documents?ref=third", page: 5, summary: "條款對照：醫療保障 · 受醫療需要限制" },
    ];
    const withLinks = limit => renderToStaticMarkup(React.createElement(MemoryRouter, null,
      React.createElement(CoverageSection, {
        coverage: [product.coverage[0]],
        supplements: new Map([[0, support]]),
        scopedLimits: [{ kind: "tier", text: limit }],
      })));
    const linked = withLinks("HK$100,000");
    assert.equal((linked.match(/<p\b[^>]*>受醫療需要限制<\/p>/g) ?? []).length, 1);
    for (const [i, link] of support.entries()) {
      assert.ok(linked.includes('href="' + link.href + '"'));
      assert.ok(linked.includes('原文 ' + (i + 1) + ' · 第 ' + link.page + ' 頁'));
    }
    assert.doesNotMatch(withLinks("不適用"), /受醫療需要限制|documents\?ref=/);

    const coverage = renderToStaticMarkup(React.createElement(CoverageSection, { coverage: product.coverage }));
    assert.ok(coverage.includes(multi));
    assert.ok(coverage.includes('HK$999,999'));

    for (const [index, tier] of tiers.entries()) {
      const scopedLimits = product.coverage.map(claim => scopePlanText(claim.limit, tier, tiers));
      const html = renderToStaticMarkup(React.createElement(CoverageSection, {
        coverage: product.coverage,
        scopedLimits,
        scopeName: tier.name,
      }));
      assert.ok(html.includes(index === 0 ? 'HK$100,000' : 'HK$300,000'));
      assert.ok(!html.includes(index === 0 ? 'HK$300,000' : 'HK$100,000'));
      assert.ok(!html.includes('HK$999,999'));
      assert.ok(html.includes('實際費用'));
    }

    const matrix = renderToStaticMarkup(React.createElement(PlanTiersSection, {
      product, tiers, selectedTier: null, onSelectTier() {},
    }));
    assert.match(matrix, /<td[^>]*>HK\$100,000<\/td><td[^>]*>HK\$300,000<\/td>/);
    assert.match(matrix, /<td[^>]*>HK\$100<\/td><td[^>]*>HK\$300<\/td>/);
    assert.ok(!matrix.includes('共用保障'));
    assert.ok(!matrix.includes('HK$999,999'));
  } finally { await vite.close(); }
});
