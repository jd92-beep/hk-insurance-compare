import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { comparisonBrief } from '../src/lib/comparison-export.ts';
const data = JSON.parse(readFileSync('public/data/insurance-data.json'));
const aia = data.products.find(product => product.id === 'medical-aia');
const options = { origin: 'https://example.test', snapshotDate: data.generated_at, exportedAt: '2026-12-26T12:00:00.000Z', version: 'test' };

test('AIA portable comparison explains conflicting renewal status and links both sources', () => {
  const text = comparisonBrief([aia], options).content;
  assert.match(text, /舊款新單資格待確認/);
  assert.match(text, /F00025、F00053、F00054 只供續保/);
  assert.match(text, /AIA 契約下載頁分別標示適用於新申請/);
  assert.match(text, /新單資格須向 AIA 確認/);
  assert.match(text, /https:\/\/www\.vhis\.gov\.hk\/public\/data\/flexi-plans\.csv/);
  assert.match(text, /vhis-prime-download-policy-contract\.html/);
  assert.match(text, /vhis-privilege-download-policy-contract\.html/);
  assert.match(text, /vhis-privilege-plus-download-policy-contract\.html/);
  assert.match(text, /US\$3,125/);
  assert.match(text, /US\$3,150/);
  assert.doesNotMatch(comparisonBrief([{ ...aia, id: 'unrelated-fixture' }], options).content, /舊款新單資格待確認/);
});

test('mobile comparison offers plan chooser but not a default plan for a series', async () => {
  const [{ createServer }, { default: React }, { renderToStaticMarkup }, { MemoryRouter }] = await Promise.all([
    import('vite'), import('react'), import('react-dom/server'), import('react-router'),
  ]);
  const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' });
  try {
    const { default: MobileCompare } = await vite.ssrLoadModule('/src/components/compare/MobileCompare.tsx');
    const render = product => renderToStaticMarkup(React.createElement(MemoryRouter, null, React.createElement(MobileCompare, { products: [product] })));
    const html = render(aia);
    assert.match(html, /href="\/product\/medical-aia#pd-tiers"[^>]*>\s*分計劃睇官網/);
    assert.doesNotMatch(html, /href="https:\/\/www\.aia\.com\.hk\/zh-hk\/products\/health\/vhis-standard"/);
    assert.match(html, /<summary[^>]*>[^<]*自付費[^<]*<span[^>]*>有官方資料差異/);
    const amounts = html.split('data-certificates="deductible"')[1].split('</ul></div></div>')[0];
    const certs = [...amounts.matchAll(/data-certificate="(F000(?:74|81)-\d{2}-000-01)"/g)].map(m => m[1]);
    assert.equal(certs.length, 26);
    assert.equal(new Set(certs).size, 26);
    const row = id => amounts.split('data-certificate="' + id + '"')[1].split('</li>')[0];
    assert.match(row('F00074-15-000-01'), /全球（美國除外）.*官方資料有差異.*US\$3,125.*US\$3,150/);
    assert.match(row('F00074-11-000-01'), /US\$3,125.*亞洲/);
    assert.doesNotMatch(row('F00074-11-000-01'), /US\$3,150|官方資料有差異/);
    const pending = render({ ...aia, identity_unconfirmed: true });
    assert.doesNotMatch(pending, /分計劃睇官網/);
    assert.doesNotMatch(pending, /href="https:\/\/www\.aia\.com\.hk\/zh-hk\/products\/health\/vhis-standard"/);
  } finally { await vite.close(); }
});
