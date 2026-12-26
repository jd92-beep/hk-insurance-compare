import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { checkPublicTree, copyPublicAssets } from '../scripts/copy_public_assets.mjs';
import { onRequest } from '../functions/docs/brochures/[file].ts';
import { officialPdfSource } from '../src/lib/pdf-sources.ts';
import { PDF_SOURCE_ENTRIES } from '../src/lib/generated/pdf-sources.ts';

function fixture(context) {
  const d = mkdtempSync(join(tmpdir(), 'hk-assets-test-'));
  context.after(() => rmSync(d, { recursive: true, force: true }));
  const [pub, dist] = ['public', 'dist'].map(s => join(d, s));
  mkdirSync(dist);
  mkdirSync(join(pub, 'docs', 'brochures'), { recursive: true });
  writeFileSync(join(pub, 'docs', 'brochures', 'local.pdf'), '%PDF-1.7');
  writeFileSync(join(pub, 'logo-mark.svg'), '<svg/>');
  return { pub, dist };
}

test('private review documents never reach the public site; allowlist rejects accidental files', context => {
  const { pub, dist } = fixture(context);
  assert.equal(copyPublicAssets(pub, dist), 1);
  assert.equal(readFileSync(join(dist, 'logo-mark.svg'), 'utf-8'), '<svg/>');
  writeFileSync(join(pub, 'private.json'), '{}');
  assert.throws(() => copyPublicAssets(pub, dist), /Unreviewed/);
});
test('a renamed PDF or a symlink cannot bypass the release check', context => {
  const { pub, dist } = fixture(context);
  writeFileSync(join(pub, 'logo-mark.svg'), '   %PDF-1.7');
  assert.throws(() => copyPublicAssets(pub, dist), /PDF found/);
  symlinkSync(join(pub, 'docs'), join(dist, 'linked'));
  assert.throws(() => checkPublicTree(dist), /Non-regular/);
});

test('stale PDF bookmarks show a source handoff, never proxy, redirect or guess an edition', async context => {
  const network = context.mock.method(globalThis, 'fetch', () => assert.fail('no outbound request'));
  const visit = (url, method = 'GET') => onRequest({ request: new Request('https://insurance.example' + url, { method }) });
  for (const pageOnly of [false, true]) {
    const url = Object.keys(PDF_SOURCE_ENTRIES).find(path => officialPdfSource(path)?.sourcePageOnly === pageOnly);
    assert.ok(url);
    const res = visit(url + '?url=https://attacker.invalid');
    assert.equal(res.status, 410);
    assert.equal(res.headers.get('location'), null);
    assert.match(res.headers.get('content-type'), /text\/html/);
    assert.equal(res.headers.get('referrer-policy'), 'no-referrer');
    const html = await res.text();
    assert.doesNotMatch(html, /attacker|<script|%PDF-/);
    assert.ok(html.includes(officialPdfSource(url).url.replaceAll('&', '&amp;')));
    assert.equal(html.includes('並非原檔'), pageOnly);
    assert.equal(await visit(url, 'HEAD').text(), '');
    assert.equal(visit(url, 'POST').status, 405);
  }
  assert.equal(visit('/docs/brochures/unlisted.pdf').status, 404);
  assert.equal(network.mock.callCount(), 0);
});
