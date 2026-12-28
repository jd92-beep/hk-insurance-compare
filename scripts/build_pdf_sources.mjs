// Offline provenance index only. A recorded source is not permission to reuse a PDF,
// nor proof the remote URL still serves the same bytes today.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const KNOWN = new Set(['matches-current-official-link', 'distributor-copy-checked-against-issuer', 'superseded-edition', 'historical-product-withdrawn']);
// Explicit publishers, authorised distribution channels and government hosts from
// the reviewed records. Generic shared CDNs are further restricted by path.
const HOSTS = new Set(('www.aia.com.hk www.aig.com.hk ap.bluecross.com.hk www.axa.com.hk bolttechinsurance.hk www.vhis.gov.hk www.chubb.com dahsing.com www.dahsing.com www.fwd.com.hk info.zurich.com.hk www.msig.com.hk www.prudential.com.hk www.sunlife.com.hk insure.msig.hk www.bochk.com www.heyavo.com www.manulife.com.hk www.bowtie.com.hk www.libertyinternational.com www.hsbc.com.hk www.hangseng.com www.starrinsurance.com.hk hk.aonhappytails.com www.qbe.com www.generali.com.hk edocs.chubbtravelinsurance.com www.cignaglobal.com www.ocbc.com.hk www.chinalife.com.hk www.asiainsurance.hk www.cigna.com.hk www.boclife.com.hk www.dahsinginsurance.com www.bupa.com.hk www.dbs.com.hk www.citibank.com.hk www.ia.org.hk www.bupaglobal.com www.cntaiping.com v.icbc.com.cn www.asia.ccb.com www.icbcasia.com tplhk.cntaiping.com www.ctflife.com.hk www.ctflife.hk apac.studio.chubb.com www.cr.gov.hk cms.generali.com.hk www.hklife.com.hk hk-customer.qbe.com www.yflife.com www.fstb.gov.hk www.allianz-travel.com.hk').split(' '));
function officialHost(u) {
  if (HOSTS.has(u.hostname)) return true;
  // This campaign endpoint returns a PDF directly (not a general www page).
  // The offer and its reviewed local file remain date- and digest-bound.
  if (u.href === 'https://www.bluecross.com.hk/ch/ePromotion/IMPromotionTnC/Latest/') return true;
  // Exact leaflet offered by the insurer's BOCHK application. Its repeated
  // path separators are part of the public link. No other endpoint is implied.
  if (u.href === 'https://www5.bocgins.com/FileStatic//Product_Leaflet/_Banking_Agency//HongKong-GuangdongCrossBorderMotorInsuranceUnilateralRecognitionExtendedCoverageLeafletTC.pdf') return true;
  return (u.hostname === 'edge.sitecorecloud.io' && u.pathname.startsWith('/zurichinsurf8c0-zwpshared-prod-d824/')) ||
    (u.hostname === 'hk-axa-web-2024.cdn.prismic.io' && u.pathname.startsWith('/hk-axa-web-2024/')) ||
    (u.hostname === 'odhk.blob.core.windows.net' && u.pathname.startsWith('/')) ||
    // ZA direct product 223030 links this one shared-CDN brochure. Do not
    // mark other /if/ distributor documents as the current direct contract.
    u.href === 'https://cdn.zaticdn.com/if/zaif-cps-seagull-service/20210120/Product%20Brochure%20-%20ZA%20Cancer_ZH_2895.pdf' ||
    (u.hostname === 'cdn.zaticdn.com' && u.pathname.startsWith('/life/')) ||
    (u.hostname === 'allianzprd-2025-wd-h4h7ckehdxgfe8e5.southeastasia-01.azurewebsites.net' && u.pathname.startsWith('/'));
}
function checkedURL(value) {
  if (typeof value !== 'string' || !value || /[\u0000-\u0020\u007f\\]/.test(value)) throw new Error(`Invalid source URL: ${String(value)}`);
  let u; try { u = new URL(value); } catch { throw new Error(`Invalid source URL: ${value}`); }
  if (u.protocol !== 'https:' || u.username || u.password || u.port || u.hash || u.href !== value) throw new Error(`Unsafe source URL: ${value}`);
  for (const key of u.searchParams.keys()) if (/^(url|redirect|redirect_uri|return|returnurl|next|target|dest|destination)$/i.test(key)) throw new Error(`Redirect-like source URL: ${value}`);
  return u;
}
function htmlPage(u) { return !/\.(pdf|csv|xlsx?|zip)$/i.test(u.pathname) && !u.search; }

export function buildIndex(manifest, evidence) {
  const direct = new Map(), blocked = new Set(), historicalHashes = new Set();
  for (const [path, record] of Object.entries(evidence)) {
    if (!Object.hasOwn(manifest, path)) throw new Error(`Evidence missing manifest path: ${path}`);
    if (!/^\/[A-Za-z0-9._\/-]+\.pdf$/i.test(path) || !/^[a-f0-9]{64}$/.test(record.sha256 ?? '') || manifest[path] !== record.sha256) throw new Error(`Invalid or mismatched SHA: ${path}`);
    if (!KNOWN.has(record.status)) throw new Error(`Unknown or revoked source status: ${path}`);
    if (record.status === 'superseded-edition') { blocked.add(path); continue; }
    if (record.status === 'historical-product-withdrawn') {
      historicalHashes.add(record.sha256);
      // Never allow a historical copy to inherit a current URL (or vice versa).
      // Only an explicit, matching, issuer-specific verification enables this path.
      blocked.add(path);
      const link = record.archive_link;
      if (!link || typeof link !== 'object' || Array.isArray(link) ||
          link.url !== record.document_url || link.sha256 !== record.sha256 ||
          link.checked_at !== record.checked_at || link.source !== record.source_url ||
          !/^\d{4}-\d{2}-\d{2}$/.test(record.checked_at ?? '')) continue;
      let doc, page;
      try { doc = checkedURL(link.url); page = checkedURL(link.source); } catch { continue; }
      if (doc.hostname !== 'www.aig.com.hk' || page.hostname !== 'www.aig.com.hk' ||
          doc.search || page.search || !htmlPage(page) ||
          !/^\/content\/dam\/aig\/apac\/hong-kong\/documents\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.pdf$/i.test(doc.pathname) ||
          doc.pathname.split('/').some(segment => segment === '.' || segment === '..')) continue;
      direct.set(path, {url: link.url, sourcePageOnly: false, sha256: record.sha256, historical: true});
      blocked.delete(path);
      continue;
    }
    const doc = checkedURL(record.document_url);
    if (record.source_url) checkedURL(record.source_url);
    if (record.status === 'matches-current-official-link' && officialHost(doc)) {
      direct.set(path, { url: record.document_url, sourcePageOnly: false, sha256: record.sha256 });
    } else if (record.status === 'distributor-copy-checked-against-issuer' && record.source_url) {
      const page = checkedURL(record.source_url);
      // A PDF from the issuer is not an exact copy merely because its text was
      // compared; never attach an old PDF's page number to it.
      if (officialHost(page) && htmlPage(page)) direct.set(path, { url: record.source_url, sourcePageOnly: true, sha256: record.sha256 });
    }
  }
  // Never resolve a URL recorded with incompatible current SHA values.
  const urls = new Map();
  for (const v of direct.values()) if (!v.sourcePageOnly) {
    const existing = urls.get(v.url);
    if (existing && (existing.sha256 !== v.sha256 || !!existing.historical !== !!v.historical)) throw new Error(`Conflicting source bytes or status: ${v.url}`);
    urls.set(v.url, v);
  }
  const byHash = new Map();
  for (const v of direct.values()) if (!v.sourcePageOnly && !v.historical) {
    const old = byHash.get(v.sha256); if (!old || v.url < old.url) byHash.set(v.sha256, v);
  }
  const out = {};
  for (const path of Object.keys(manifest).sort()) {
    const hash = manifest[path];
    if (!/^\/[A-Za-z0-9._\/-]+\.pdf$/i.test(path) || !/^[a-f0-9]{64}$/.test(hash)) throw new Error(`Bad manifest entry: ${path}`);
    if (blocked.has(path)) continue;
    // Alias matching is safe only for exact SHA, not matching names or editions.
    const chosen = direct.get(path) ?? (!Object.hasOwn(evidence, path) && !historicalHashes.has(hash) ? byHash.get(hash) : undefined);
    if (chosen) out[path] = chosen.historical ? {url: chosen.url, sourcePageOnly: false, historical: true} : {url: chosen.url, sourcePageOnly: chosen.sourcePageOnly};
  }
  return out;
}

// Optional secondary source, never an issuer URL. Keep this map separate:
// a distributor copy does not inherit a page number by similarity or hash alias.
// The cross-check may be an insurer page OR a different, separately
// catalogued issuer PDF. In the latter case it is never the source of
// the excerpt's page number. Only a reviewed distributor copy can be.
function comparisonHost(doc, source) {
  if (doc.search) return false;
  const publisher = source.hostname;
  if (doc.hostname === 'mhgprod.blob.core.windows.net') {
    return publisher === 'www.allianz-travel.com.hk' &&
      /^\/moneyhero\/strapi-uploads\/[A-Za-z0-9_-]+\.pdf$/i.test(doc.pathname);
  }
  if (publisher === 'www.generali.com.hk') {
    // Nova's first page is the reviewed helper leaflet, not the policy.
    return source.href === 'https://www.generali.com.hk/ZH_HK/home-and-domestic-helper/domestic-helper-insurance' &&
      doc.href === 'https://www.nova-insure.com/uploads/file/202502/DHI_Leaflet__Website_.pdf';
  }
  if (publisher === 'www.chubb.com') {
    // Only the reviewed MyHomeGuard pair: this is the distributor's
    // September 2022 specimen, not the policy for a new application.
    return source.href === 'https://www.chubb.com/content/dam/chubb-sites/chubb-com/hk-en/personal/home-insurance/documents/pdf/mhg-brochure-2022-revamp-agent-version_20220928.pdf' &&
      doc.href === 'https://www.sunflowervip.com/uploads/20221102/fe1c86713bab9ecfd8a61868d555b0c9.pdf';
  }
  if (publisher === 'www.bupaglobal.com') {
    return ['docs.navigator-insurance.com', 'www.insudoc.com'].includes(doc.hostname) && /^\/dl\/\d+\.pdf$/.test(doc.pathname);
  }
  if (publisher === 'www.cntaiping.com' || publisher === 'www.asia.ccb.com') {
    if (doc.hostname === 'insudoc.com') return /^\/dl\/\d+\.pdf$/.test(doc.pathname);
    return publisher === 'www.cntaiping.com' && doc.hostname === 'hkyingtak.com.hk' &&
      /^\/wp-content\/uploads\/2025\/02\/(?:%[A-F0-9]{2})+-((?:%[A-F0-9]{2})+)\.pdf$/.test(doc.pathname);
  }
  return false;
}

export function buildComparisonCopies(index, evidence) {
  const copies = {};
  for (const [path, record] of Object.entries(evidence)) {
    const link = record.comparison_link;
    if (!link || record.status !== 'distributor-copy-checked-against-issuer' ||
        link.sha256 !== record.sha256 || link.url !== record.document_url ||
        link.source !== record.source_url || link.checked_at !== record.checked_at ||
        !/^\d{4}-\d{2}-\d{2}$/.test(record.checked_at ?? '')) continue;
    const u = checkedURL(link.url), source = checkedURL(link.source);
    if (!comparisonHost(u, source)) continue;
    const bound = index[path];
    if (htmlPage(source)) {
      if (!bound?.sourcePageOnly || bound.url !== link.source) continue;
    } else if (bound || !source.pathname.endsWith('.pdf') ||
        !Object.values(index).some(x => !x.sourcePageOnly && !x.historical && x.url === link.source)) continue;
    copies[path] = { url: u.href, sha256: record.sha256, checked: record.checked_at };
  }
  return copies;
}

export function renderIndex(index, copies = {}) {
  const prefixes = [...new Set(Object.values(index).map(({url}) => url.slice(0, url.lastIndexOf('/') + 1)))].sort();
  const id = new Map(prefixes.map((x, i) => [x, i]));
  const entries = Object.entries(index).map(([path, v]) => {
    const prefix = v.url.slice(0, v.url.lastIndexOf('/') + 1);
    return [path, `${id.get(prefix).toString(36)}${v.historical ? 'h' : v.sourcePageOnly ? 'p' : 'd'}:${v.url.slice(prefix.length)}`];
  });
  // Lowercase p/d/h are delimiters following a base36 id; parse from last character.
  return '// Generated by scripts/build_pdf_sources.mjs. Provenance at review time; not a reuse licence or a current-byte guarantee.\n' +
    'export const PDF_SOURCE_PREFIXES: readonly string[] = ' + JSON.stringify(prefixes) + ';\n' +
    'export const PDF_SOURCE_ENTRIES: Readonly<Record<string, string>> = ' + JSON.stringify(Object.fromEntries(entries)) + ';\n' +
    'export const PDF_COMPARISON_COPIES: Readonly<Record<string, { url: string; sha256: string; checked: string }>> = ' + JSON.stringify(copies) + ';\n';
}
function run() {
  const read = path => readFileSync(new URL(path, root), 'utf8');
  const text = read('src/lib/generated/pdf-manifest.ts');
  const manifest = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
  const evidence = JSON.parse(read('docs/review/pdf-version-evidence.json'));
  const index = buildIndex(manifest, evidence);
  const generated = renderIndex(index, buildComparisonCopies(index, evidence));
  const destination = new URL('src/lib/generated/pdf-sources.ts', root);
  if (process.argv.includes('--check')) {
    if (readFileSync(destination, 'utf8') !== generated) throw new Error('pdf-sources.ts is stale; run node scripts/build_pdf_sources.mjs');
  } else writeFileSync(destination, generated);
  console.log(`PDF sources: ${Object.keys(index).length}/${Object.keys(manifest).length}; missing ${Object.keys(manifest).length-Object.keys(index).length}`);
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) run();
