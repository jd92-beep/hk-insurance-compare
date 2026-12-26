#!/usr/bin/env node
/** Offline release integrity check. It does not query government servers. */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const sha = bytes => createHash('sha256').update(bytes).digest('hex');
function requireThat(condition, message) { if (!condition) throw new Error(message); }
const digestPattern = /^[a-f0-9]{64}$/;
const GOVERNMENT_SOURCES = {
  'standard-plans.csv': 'https://www.vhis.gov.hk/public/data/standard-plans.csv',
  'flexi-plans.csv': 'https://www.vhis.gov.hk/public/data/flexi-plans.csv',
  'premium-male.xlsx': 'https://www.vhis.gov.hk/doc/en/information_centre/Standard_Plan_Premium_Summary_Male.xlsx',
  'premium-female.xlsx': 'https://www.vhis.gov.hk/doc/en/information_centre/Standard_Plan_Premium_Summary_Female.xlsx',
};
// Release anchor derived from independently downloaded government source files.
// Update only after a fresh documented government-source review.
const RELEASE_SOURCE_FINGERPRINTS = {
  'standard-plans.csv': { bytes: 30694, sha256: '5808c9f4ae539795bb23aad1a06e0a430dd30700ea36102c9216ab3f608a9cbf' },
  'flexi-plans.csv': { bytes: 483348, sha256: 'f226d1a8bb2e632932acbcd9d90815a0008e875aef18e2c705fae5ff44a2685f' },
  'premium-male.xlsx': { bytes: 48510, sha256: '39de32b4d80f01c5d20b83d906d269403579b42e3674f536b2a62c09d2d8e2b9' },
  'premium-female.xlsx': { bytes: 50524, sha256: '497cd452725a0515df98fa7071b01789fc816ee1359d5ddb32345694747ccd78' },
};
export function checkSnapshotDigests(baseline, registryRaw, premiumRaw, overrideRaw) {
  const expected = baseline.offline_snapshots ?? {};
  for (const [key, bytes] of [['registry_json_sha256', registryRaw], ['premiums_json_sha256', premiumRaw], ['flexi_overrides_json_sha256', overrideRaw]]) {
    requireThat(digestPattern.test(expected[key] ?? ''), `missing baseline ${key}`);
    requireThat(sha(bytes) === expected[key], `snapshot drift: ${key}`);
  }
}

export function verifyVhis({ baseline, registry, premiums, overrides, evidence, readMirror, expectedSources = RELEASE_SOURCE_FINGERPRINTS, metadataOnly = false }) {
  requireThat(typeof metadataOnly === 'boolean', 'metadataOnly must be an explicit boolean');
  if (!metadataOnly) requireThat(typeof readMirror === 'function', 'private PDF byte reader is required');
  const sources = baseline.sources ?? {};
  const requiredSources = ['standard-plans.csv', 'flexi-plans.csv', 'premium-male.xlsx', 'premium-female.xlsx'];
  for (const key of requiredSources) {
    const item = sources[key];
    requireThat(item && digestPattern.test(item.sha256 ?? '') && Number.isSafeInteger(item.bytes) && item.bytes > 0, `invalid government source metadata: ${key}`);
    requireThat(item.sha256 === expectedSources[key]?.sha256 && item.bytes === expectedSources[key]?.bytes, `government source fingerprint drift: ${key}`);
    requireThat(item.url === GOVERNMENT_SOURCES[key] && registry.source_urls?.[key] === item.url, `registry source URL mismatch: ${key}`);
    if (key.startsWith('premium-')) {
      requireThat(premiums.source?.urls?.[key] === item.url && premiums.source?.workbook_sha256?.[key] === item.sha256, `workbook metadata mismatch: ${key}`);
    }
  }
  requireThat(premiums.source?.as_of === baseline.as_of, 'government as-of mismatch');
  requireThat(registry.fetched_at === baseline.checked_hk && premiums.source?.fetched_at === baseline.checked_hk, 'snapshot date mismatch');
  const standards = registry.standard_plans ?? [], flexis = registry.flexi_products ?? [];
  requireThat(standards.length === baseline.registry.standard_plan_count && flexis.length === baseline.registry.flexi_product_count, 'registry plan count mismatch');
  requireThat(isDeepStrictEqual(registry.summary, baseline.registry), 'registry summary mismatch');
  const bases = new Set(), certs = new Map(), urls = new Set();
  const targetList = [];
  for (const plan of [...standards, ...flexis]) {
    requireThat(typeof plan.cert_base === 'string' && /^[SF]\d{5}$/.test(plan.cert_base) && !bases.has(plan.cert_base), `duplicate/missing base: ${plan.cert_base}`);
    requireThat(plan.levels ? plan.cert_base.startsWith('F') : plan.cert_base.startsWith('S'), `wrong base type: ${plan.cert_base}`);
    bases.add(plan.cert_base);
    const levels = plan.levels ?? [plan];
    requireThat(Array.isArray(levels) && levels.length > 0, `missing levels: ${plan.cert_base}`);
    for (const level of levels) {
      const cert = level.cert_no;
      requireThat(typeof cert === 'string' && new RegExp(`^${plan.cert_base}-\\d{2}-\\d{3}-\\d{2}$`).test(cert), `invalid certificate: ${cert}`);
      requireThat(!certs.has(cert), `duplicate certificate: ${cert}`);
      requireThat(['active', 'renewal-only', 'withdrawn'].includes(level.status), `unknown status: ${cert}`);
      certs.set(cert, level);
      for (const [field, suffixes] of [['plan_doc_url', ['PlanDoc-c.pdf']], ['premium_doc_url', ['StandardPremium-c.pdf', 'StandardPremium-Bilingual.pdf']]]) {
        const url = level[field];
        const type = cert.startsWith('S') ? 'sp' : 'fp';
        const prefix = `https://www.vhis.gov.hk/doc/certifiedplan/${type}/${plan.cert_base}/${cert}-`;
        requireThat(typeof url === 'string' && suffixes.some(suffix => url === prefix + suffix), `wrong certificate URL: ${cert} ${field}`);
        requireThat(!urls.has(url), `duplicate certificate URL: ${url}`);
        urls.add(url); targetList.push({ cert, field, url });
      }
    }
  }
  requireThat(bases.size === baseline.registry.total_cert_bases && certs.size - standards.length === baseline.registry.flexi_level_count, 'registry level count mismatch');
  requireThat(targetList.length === baseline.pdf_check.count, 'PDF count mismatch');
  const byUrl = new Map();
  for (const [path, record] of Object.entries(evidence)) {
    if (!urls.has(record.document_url) || record.status !== 'matches-current-official-link') continue;
    requireThat(/^\/docs\/brochures\/[a-zA-Z0-9._-]+\.pdf$/i.test(path) && !path.includes('..'), `unsafe mirror path: ${path}`);
    requireThat(digestPattern.test(record.sha256 ?? ''), `invalid mirror hash: ${path}`);
    const entries = byUrl.get(record.document_url) ?? [];
    entries.push({ path, hash: record.sha256 }); byUrl.set(record.document_url, entries);
  }
  const tuples = [];
  let mirrors = 0;
  for (const target of targetList) {
    const entries = byUrl.get(target.url) ?? [];
    requireThat(entries.length > 0, `missing mirror mapping: ${target.cert} ${target.field}`);
    const hash = entries[0].hash;
    requireThat(entries.every(entry => entry.hash === hash), `conflicting mirror mappings: ${target.url}`);
    for (const entry of entries) {
      if (!metadataOnly) {
        let bytes;
        try { bytes = readMirror(entry.path); } catch { throw new Error(`missing mirror file: ${entry.path}`); }
        requireThat(Buffer.isBuffer(bytes) && bytes.subarray(0, 5).toString('ascii') === '%PDF-' && sha(bytes) === hash, `mirror SHA/PDF mismatch: ${entry.path}`);
      }
      mirrors++;
    }
    tuples.push([target.cert, target.field, target.url, hash]);
  }
  tuples.sort((a, b) => { for (let i = 0; i < a.length; i++) { if (a[i] < b[i]) return -1; if (a[i] > b[i]) return 1; } return 0; });
  requireThat(sha(Buffer.from(JSON.stringify(tuples), 'utf8')) === baseline.pdf_check.ordered_json_sha256, 'sorted PDF tuple digest mismatch');

  const rates = premiums.flexi ?? {}, standardRates = premiums.standard ?? {};
  requireThat(isDeepStrictEqual(rates, overrides), 'published flexi tariff or age/rider metadata differs from validated overrides');
  const standardBases = new Map(standards.map(plan => [plan.cert_base, plan]));
  for (const [base, plan] of standardBases) requireThat(Boolean(standardRates[base]) || plan.status === 'withdrawn', `active standard tariff missing: ${base}`);
  for (const base of Object.keys(standardRates)) requireThat(standardBases.has(base), `unknown standard tariff: ${base}`);
  const flexiCerts = new Set(flexis.flatMap(plan => plan.levels.map(level => level.cert_no)));
  for (const cert of flexiCerts) requireThat(Boolean(rates[cert]) || certs.get(cert)?.status === 'withdrawn', `active flexi tariff missing: ${cert}`);
  for (const [cert, rate] of Object.entries(rates)) {
    requireThat(flexiCerts.has(cert), `unknown flexi tariff: ${cert}`);
    const target = certs.get(cert);
    requireThat(rate.source === target.premium_doc_url && (byUrl.get(rate.source) ?? []).some(entry => entry.hash === rate.document_sha256), `tariff source/hash mismatch: ${cert}`);
    requireThat(['attained', 'next_birthday', 'nearest_birthday'].includes(rate.basis), `invalid age basis: ${cert}`);
    requireThat(Number.isSafeInteger(rate.start) && rate.start >= 0, `invalid start age: ${cert}`);
    requireThat(!(rate.rider_only && rate.policy_rates), `conflicting rider/policy metadata: ${cert}`);
  }
  for (const [id, rate] of [...Object.entries(standardRates), ...Object.entries(rates)]) {
    for (const name of ['new_application_ages', 'renewal_only_ages']) if (rate[name] != null) {
      const range = rate[name];
      requireThat(Array.isArray(range) && range.length === 2 && range.every(Number.isSafeInteger) && range[0] >= 0 && range[0] <= range[1], `invalid ${name}: ${id}`);
    }
  }
  const stdRows = Object.values(standardRates).reduce((n, rate) => n + rate.male.length + rate.female.length, 0);
  const ageRows = Object.values(rates).reduce((n, rate) => n + (rate.annual ?? rate.monthly).length, 0);
  requireThat(stdRows === baseline.standard_rows && ageRows === baseline.flexi_age_rows, 'tariff age row count mismatch');
  requireThat(Object.values(rates).filter(rate => 'policy_rates' in rate).length === baseline.flexi_both_forms, 'policy/rider form count mismatch');
  requireThat(Object.values(rates).filter(rate => rate.rider_only === true).length === baseline.flexi_rider_only, 'rider-only count mismatch');
  return { certificates: certs.size, pdfs: tuples.length, mirrors, standardRates: Object.keys(standardRates).length, flexiRates: Object.keys(rates).length, standardRows: stdRows, flexiAgeRows: ageRows };
}

export function checkRepository(root, { metadataOnly = false } = {}) {
  const read = path => readFileSync(resolve(root, path));
  const parse = path => JSON.parse(read(path));
  const baseline = parse('docs/maintenance/vhis-baseline.json');
  const registryRaw = read('public/data/vhis-plans.json'), premiumRaw = read('public/data/vhis-premiums.json'), overrideRaw = read('public/data/vhis-flexi-premium-overrides.json');
  checkSnapshotDigests(baseline, registryRaw, premiumRaw, overrideRaw);
  return verifyVhis({ baseline, registry: JSON.parse(registryRaw), premiums: JSON.parse(premiumRaw), overrides: JSON.parse(overrideRaw), evidence: parse('docs/review/pdf-version-evidence.json'), readMirror: path => read(`public${path}`), metadataOnly });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { console.log('VHIS offline baseline OK', JSON.stringify(checkRepository(resolve(dirname(fileURLToPath(import.meta.url)), '..')))); }
  catch (error) { console.error('VHIS offline baseline FAILED:', error.message); process.exitCode = 1; }
}
