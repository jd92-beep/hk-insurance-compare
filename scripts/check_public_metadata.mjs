// Prototype: public metadata consistency only, never a substitute for checking source PDFs.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

export function checkMetadata({bytes, audit, manifest, versions}) {
  assert.equal(audit.schema_version, 1, 'unsupported evidence ledger schema');
  assert.equal(audit.source_dataset_sha256, createHash('sha256').update(bytes).digest('hex'), 'ledger is stale for catalogue bytes');
  const data = JSON.parse(bytes);
  const docs = new Map();
  for (const d of audit.documents) {
    assert.match(d.path, /^\/docs\/brochures\/[^/\\]+\.pdf$/i);
    assert.match(d.sha256, /^[a-f0-9]{64}$/);
    assert.ok(!docs.has(d.path), `duplicate document ${d.path}`);
    assert.ok(Number.isSafeInteger(d.bytes) && d.bytes > 0 && Number.isInteger(d.pages) && d.pages > 0, `invalid recorded metadata ${d.path}`);
    docs.set(d.path, d);
  }
  assert.ok(docs.size && Object.keys(manifest).length === docs.size, 'manifest/ledger size mismatch');
  for (const [path, hash] of Object.entries(manifest)) assert.equal(docs.get(path)?.sha256, hash, `manifest/ledger hash mismatch ${path}`);
  const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value ?? '') && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
  const https = value => { try { const u = new URL(value); return u.protocol === 'https:' && !!u.hostname && !u.username && !u.password; } catch { return false; } };
  assert.ok(validDate(audit.audited_at), 'invalid audit date');
  const statuses = ['matches-current-official-link','historical-product-withdrawn','superseded-edition','distributor-copy-checked-against-issuer'];
  for (const [path, v] of Object.entries(versions)) {
    const d = docs.get(path);
    assert.ok(d, `version metadata points to unrecorded document ${path}`);
    assert.equal(d.sha256, v.sha256, `version/ledger hash mismatch ${path}`);
    assert.ok(statuses.includes(v.status), `invalid version status ${path}`);
    assert.ok(validDate(v.checked_at) && v.checked_at <= audit.audited_at, `invalid version date ${path}`);
    assert.ok(typeof v.scope === 'string' && v.scope.trim(), `missing version scope ${path}`);
    const required = v.status === 'matches-current-official-link' ? v.document_url : v.source_url;
    assert.ok(https(required) && [v.source_url,v.document_url].every(u => u === '' || https(u)), `invalid source URL ${path}`);
    if (v.status === 'distributor-copy-checked-against-issuer') assert.notEqual(new URL(v.source_url).hostname, new URL(v.document_url).hostname, `distributor and issuer must differ ${path}`);
    if (v.status === 'superseded-edition') {
      const seen = new Set([path]); let current = v;
      while (current.status === 'superseded-edition') {
        const target = current.replaced_by;
        assert.ok(typeof target === 'string' && versions[target] && !seen.has(target), `missing or cyclic replacement ${path}`);
        seen.add(target); current = versions[target];
      }
    }
    assert.equal(d.latest_version_status, v.status, `version/ledger status mismatch ${path}`);
    for (const key of ['source_url','document_url','scope','checked_at']) assert.equal(d.version_evidence?.[key], v[key], `version/ledger ${key} mismatch ${path}`);
    if (v.replaced_by !== undefined) assert.equal(d.version_evidence?.replaced_by, v.replaced_by);
  }
  for (const [path,d] of docs) if (!Object.hasOwn(versions,path)) {
    assert.equal(d.latest_version_status,'unverified', `unbacked document status ${path}`);
    assert.equal(d.version_evidence,undefined, `unbacked document evidence ${path}`);
  }
  const products = new Map();
  for (const p of audit.products) { assert.ok(!products.has(p.id), `duplicate ledger product ${p.id}`); products.set(p.id,p); }
  assert.equal(data.products.length, products.size, 'ledger/catalogue product count mismatch');
  const seenProducts = new Set();
  for (const p of data.products) {
    assert.ok(!seenProducts.has(p.id), `duplicate catalogue product ${p.id}`); seenProducts.add(p.id);
    assert.ok(products.has(p.id), `missing ledger product ${p.id}`);
    const audited = products.get(p.id);
    assert.equal(audited.category,p.category, `ledger category differs ${p.id}`);
    assert.equal(audited.name,p.product_name_zh ?? p.id, `ledger name differs ${p.id}`);
    const rows = [
      ...(p.coverage ?? []).map((r,index) => ({kind:'coverage',index,item:r.item ?? '',source:r.source_url || '',page:r.page ?? null})),
      ...(p.citations ?? []).map((r,index) => ({kind:'citation',index,item:r.claim_summary ?? '',source:r.url || '',page:r.page ?? null})),
    ];
    assert.equal(audited.entries?.length,rows.length, `ledger row count differs ${p.id}`);
    const counts = {};
    for (const [i,row] of rows.entries()) {
      const actual = audited.entries[i];
      for (const field of ['kind','index','item','source']) assert.equal(actual?.[field],row[field], `ledger ${field} differs ${p.id}[${i}]`);
      const doc = docs.get(row.source.split('#')[0]);
      let page = row.page;
      if (doc && page === null) {
        const fragment = row.source.includes('#') ? row.source.split('#',2)[1] : '';
        const match = fragment.match(/(?:^|[&#])page=(\d+)/);
        if (match) page = Number(match[1]);
      }
      assert.equal(actual.page,page, `ledger page differs ${p.id}[${i}]`);
      if (!row.source) assert.equal(actual.status,'missing-source');
      else if (!row.source.startsWith('/')) assert.equal(actual.status,'external-only');
      else if (!doc) assert.equal(actual.status,'missing-mirror');
      else if (!Number.isInteger(page) || page < 1 || page > doc.pages) assert.equal(actual.status,'invalid-or-missing-page');
      else {
        assert.ok(['no-quote','no-text','literal-match','ambiguous','not-found','visual-row-match'].includes(actual.status), `invalid recorded text status ${p.id}[${i}]`);
        assert.ok(!(doc.latest_version_status === 'superseded-edition' && p.record_status === 'active'), `active product uses superseded document ${p.id}`);
      }
      counts[actual.status] = (counts[actual.status] ?? 0) + 1;
    }
    assert.deepEqual(audited.counts,counts, `ledger status counts differ ${p.id}`);
  }
  assert.equal(audit.summary?.products, data.products.length, 'ledger product summary mismatch');
  assert.equal(audit.summary?.pdfs, docs.size, 'ledger PDF summary mismatch');
  return {catalogueProducts: data.products.length, documents: docs.size, versions: Object.keys(versions).length};
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const root = resolve(process.argv[2] ?? fileURLToPath(new URL('../', import.meta.url)));
  try {
    const get = async p => readFile(resolve(root,p));
    const [bytes, audit, versions, module] = await Promise.all([
      get('public/data/insurance-data.json'),
      get('public/data/evidence-audit.json').then(JSON.parse),
      get('docs/review/pdf-version-evidence.json').then(JSON.parse),
      import(pathToFileURL(resolve(root,'src/lib/generated/pdf-manifest.ts')).href),
    ]);
    console.log('Public metadata only:', checkMetadata({bytes, audit, versions, manifest:module.PDF_DOCUMENT_HASHES}));
    console.log('NOT checked: PDF bytes, page text, layouts, actual validity or present availability.');
  } catch(e) {console.error('PUBLIC METADATA FAIL:', e.message);process.exitCode=1;}
}
