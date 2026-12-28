import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { buildComparisonCopies, buildIndex, renderIndex } from '../scripts/build_pdf_sources.mjs';
import { comparisonPdfCopy, officialPdfSource, decodePdfSource } from '../src/lib/pdf-sources.ts';

const a = 'a'.repeat(64), b = 'b'.repeat(64);
const path = '/docs/brochures/example.pdf';
const make = (extra = {}) => ({sha256:a,status:'matches-current-official-link',document_url:'https://www.aia.com.hk/terms.pdf',source_url:'https://www.aia.com.hk/product',...extra});

test('generated index is deterministic and valid without reading PDFs', () => {
  execFileSync(process.execPath, ['scripts/build_pdf_sources.mjs', '--check'], {stdio:'pipe'});
  const x = buildIndex({[path]:a}, {[path]:make()});
  assert.equal(renderIndex(x),renderIndex(buildIndex({[path]:a}, {[path]:make()})));
});
test('preserves explicit PDF page only for byte-matched documents', () => {
  assert.deepEqual(officialPdfSource('/docs/brochures/aia-ceo-medical-plan-5-tc.pdf#page=4'), {url:'https://www.aia.com.hk/content/dam/hk/zh-hk/pdf/product-brochure/individuals/ceo-medical-plan-5/CEO5_tc.pdf#page=4',sourcePageOnly:false});
  assert.deepEqual(officialPdfSource('/docs/brochures/bupa-global-hk-elite-renewal-notice-202505.pdf#page=4'), {url:'https://www.bupaglobal.com/en/private-health-insurance/hk',sourcePageOnly:true});
  for (const input of ['/docs/brochures/aia-ceo-medical-plan-5-tc.pdf#page=0','/docs/brochures/aia-ceo-medical-plan-5-tc.pdf#page=None','/docs/brochures/aia-ceo-medical-plan-5-tc.pdf?x=1','https://evil.test/docs/brochures/aia-ceo-medical-plan-5-tc.pdf','/docs/brochures/unknown.pdf']) assert.equal(officialPdfSource(input),null);
});
test('rejects changed hash, malformed or insecure URLs, unknown status', () => {
  assert.throws(() => buildIndex({[path]:b},{[path]:make()}),/SHA/);
  for (const url of ['http://www.aia.com.hk/terms.pdf','https://user@www.aia.com.hk/a.pdf','https://www.aia.com.hk/a.pdf#page=2','https://www.aia.com.hk/a.pdf?next=https%3A%2F%2Fevil.test']) assert.throws(() => buildIndex({[path]:a},{[path]:make({document_url:url})}),/URL/);
  assert.throws(() => buildIndex({[path]:a},{[path]:make({status:'revoked'})}),/status/);
  assert.deepEqual(buildIndex({[path]:a},{[path]:make({document_url:'https://untrusted.example/a.pdf'})}),{});
});
test('never substitutes superseded editions or historical withdrawn URLs, including hash aliases', () => {
  const alias='/docs/brochures/alias.pdf', history='/docs/brochures/old.pdf';
  const result=buildIndex({[path]:a,[alias]:a,[history]:a},{[path]:make(),[history]:make({status:'superseded-edition'})});
  assert.deepEqual(result[alias], result[path]);
  assert.equal(result[history],undefined);
  assert.deepEqual(buildIndex({[path]:a},{[path]:make({status:'historical-product-withdrawn'})}),{});
});
test('distributor comparisons cannot claim byte identity; only directly relevant official HTML can be fallback', () => {
  const v=make({status:'distributor-copy-checked-against-issuer',document_url:'https://broker.example/a.pdf'});
  assert.deepEqual(buildIndex({[path]:a},{[path]:v})[path],{url:'https://www.aia.com.hk/product',sourcePageOnly:true});
  assert.deepEqual(buildIndex({[path]:a},{[path]:{...v,source_url:'https://www.aia.com.hk/other.pdf'}}),{});
  assert.deepEqual(buildIndex({[path]:a},{[path]:{...v,source_url:'https://broker.example/product'}}),{});
});
test('conflicting current bytes for an official URL fail closed', () => {
  const other='/docs/brochures/other.pdf';
  assert.throws(() => buildIndex({[path]:a,[other]:b},{[path]:make(),[other]:make({sha256:b})}),/Conflicting/);
});

test('ZA 223030: resolve only the confirmed brochure on the shared distributor path', () => {
  const brochure = 'https://cdn.zaticdn.com/if/zaif-cps-seagull-service/20210120/Product%20Brochure%20-%20ZA%20Cancer_ZH_2895.pdf';
  assert.deepEqual(officialPdfSource('/docs/brochures/za-hk-cancer-protection-summary-tc.pdf#page=3'),
    {url:brochure + '#page=3',sourcePageOnly:false});
  for (const url of [brochure + '?copy=1',brochure.replace('2895','2894'),brochure.replace('20210120','20210119')]) {
    assert.deepEqual(buildIndex({[path]:a},{[path]:make({document_url:url})}),{});
  }
});

const archiveUrl = 'https://www.aig.com.hk/content/dam/aig/apac/hong-kong/documents/brochure/travelwise.pdf';
const archivePage = 'https://www.aig.com.hk/zh/personal/travel-insurance';
const archive = (extra = {}) => ({sha256:a,status:'historical-product-withdrawn',document_url:archiveUrl,source_url:archivePage,checked_at:'2026-12-27',archive_link:{url:archiveUrl,sha256:a,checked_at:'2026-12-27',source:archivePage},...extra});

test('historical AIG link requires explicit four-way matched evidence and carries an h marker', () => {
  const result=buildIndex({[path]:a},{[path]:archive()});
  assert.deepEqual(result[path],{url:archiveUrl,sourcePageOnly:false,historical:true});
  const ts=renderIndex(result);
  assert.match(ts,/0h:travelwise\.pdf/);
  const prefix=archiveUrl.slice(0,archiveUrl.lastIndexOf('/')+1);
  const out=decodePdfSource(path+'#page=3',{[path]:'0h:travelwise.pdf'},[prefix]);
  assert.deepEqual(out,{url:archiveUrl+'#page=3',sourcePageOnly:false,historical:true});
  assert.deepEqual(decodePdfSource(path,{[path]:'0d:travelwise.pdf'},[prefix]),{url:archiveUrl,sourcePageOnly:false});
  assert.deepEqual(decodePdfSource(path+'#page=3',{[path]:'0p:travelwise.pdf'},[prefix]),{url:archiveUrl,sourcePageOnly:true});
  assert.equal(decodePdfSource(path,{[path]:'0x:travelwise.pdf'},[prefix]),null);
});

test('historical links fail closed on mismatches, unsafe publisher, paths, queries, and superseded status', () => {
  const valid=archive();
  for (const patch of [{url:archiveUrl+'?v=1'},{sha256:b},{checked_at:'2026-12-26'},{source:archivePage+'/other'}, {url:undefined}]) {
    assert.deepEqual(buildIndex({[path]:a},{[path]:archive({archive_link:{...valid.archive_link,...patch}})}),{});
  }
  for (const [url,source] of [
    [archiveUrl.replace('www.aig.com.hk','evil.example'),archivePage],
    [archiveUrl,archivePage.replace('www.aig.com.hk','evil.example')],
    [archiveUrl+'?v=1',archivePage], [archiveUrl,archivePage+'?v=1'],
    [archiveUrl.replace('/documents/','/other/'),archivePage],
    [archiveUrl.replace('travelwise.pdf','%2Ftravelwise.pdf'),archivePage],
    [archiveUrl,archiveUrl],
  ]) {
    const v=archive({document_url:url,source_url:source,archive_link:{url,sha256:a,checked_at:'2026-12-27',source}});
    assert.deepEqual(buildIndex({[path]:a},{[path]:v}),{});
  }
  assert.deepEqual(buildIndex({[path]:a},{[path]:archive({archive_link:null})}),{});
  assert.deepEqual(buildIndex({[path]:a},{[path]:archive({status:'superseded-edition'})}),{});
});

test('historical links never propagate to aliases or accept current hash fallback and reject URL conflicts', () => {
  const alias='/docs/brochures/alias.pdf',old='/docs/brochures/old.pdf';
  assert.deepEqual(buildIndex({[path]:a,[alias]:a},{[path]:archive()}),{[path]:{url:archiveUrl,sourcePageOnly:false,historical:true}});
  const current=make();
  const mixed=buildIndex({[path]:a,[old]:a,[alias]:a},{[path]:current,[old]:archive()});
  assert.equal(mixed[alias],undefined);
  assert.equal(mixed[old].historical,true);
  assert.equal(buildIndex({[path]:a,[old]:a},{[path]:current,[old]:archive({archive_link:null})})[old],undefined);
  assert.throws(()=>buildIndex({[path]:a,[old]:b},{[path]:archive(),[old]:make({sha256:b,document_url:archiveUrl})}),/Conflicting/);
  assert.throws(()=>buildIndex({[path]:a,[old]:a},{[path]:archive(),[old]:make({document_url:archiveUrl})}),/Conflicting/);
});

test('Allianz schedule: distributor file is opt-in, separate from the issuer and bound to the reviewed edition', () => {
  const key = '/docs/brochures/allianz-hk-travel-b2c-brochure-20251216.pdf';
  const sha = '580656d57488b5bafec92ef419f5e94d34933aa6f143d7af6977be7f4bf47ec9';
  const source = 'https://www.allianz-travel.com.hk/zh_HK/products/single-trip.html';
  const url = 'https://mhgprod.blob.core.windows.net/moneyhero/strapi-uploads/20251023_R2_AZTI_2_1_A_B2_C_Travel_Brochure_6a7bc53dde.pdf';
  assert.deepEqual(officialPdfSource(key + '#page=4'), {url:source, sourcePageOnly:true});
  const target = {url:url + '#page=4', checked:'2026-12-27'};
  assert.deepEqual(comparisonPdfCopy(key + '#page=4', 4, sha), target);
  assert.deepEqual(comparisonPdfCopy(key, 4, sha), target);
  for (const args of [[key, 0, sha], [key, 4, a], [key, 4], [key+'#page=3', 4, sha],
    [key+'#page=4#page=3', 4, sha], ['/docs/brochures/allianz-hk-travel-policy-azti21a-20250919.pdf', 4, sha]]) {
    assert.equal(comparisonPdfCopy(...args), null);
  }
  const link = {sha256:a, source, url, checked_at:'2026-12-27'};
  const record = make({status:'distributor-copy-checked-against-issuer', source_url:source, document_url:url,
    checked_at:link.checked_at, comparison_link:link});
  const build = r => {
    const lookup = {[path]:r};
    return buildComparisonCopies(buildIndex({[path]:a, '/docs/brochures/copy.pdf':a}, lookup), lookup);
  };
  assert.deepEqual(Object.keys(build(record)), [path]);
  for (const field of ['sha256', 'source', 'url', 'checked_at']) {
    assert.deepEqual(build({...record, comparison_link:{...link, [field]:'changed'}}), {});
  }
  assert.deepEqual(build({...record, comparison_link:undefined}), {});
  for (const other of ['https://example.test/copy.pdf', url.replace('/moneyhero/', '/other/'), url+'?key=1']) {
    assert.deepEqual(build({...record, document_url:other, comparison_link:{...link, url:other}}), {});
  }
});

test('Blue Cross offer is an exact PDF endpoint, not a blanket rule for www or similarly named paths', () => {
  const url = 'https://www.bluecross.com.hk/ch/ePromotion/IMPromotionTnC/Latest/';
  const official = officialPdfSource('/docs/brochures/blue-cross-vhis-202607-202612-offer.pdf#page=1');
  assert.equal(official?.url, url + '#page=1');
  assert.equal(official?.sourcePageOnly, false);
  for (const other of [url+'extra', url+'?extra=true', url.replace('Latest', 'Other')]) {
    assert.deepEqual(buildIndex({[path]:a}, {[path]:make({document_url:other})}), {});
  }
});

test("secondary policy copy uses its own pages, not the companion official brochure's", () => {
  const companion = "/docs/brochures/china-taiping-ccb-motor-072019.pdf";
  const key = "/docs/brochures/china-taiping-hk-private-motor-policy-specimen.pdf";
  const sha = "ed8ae78e0c5397eea759717b360a38a4297f6f1e9b687b0455f7f01a0e0c5418";
  const source = "https://www.asia.ccb.com/hongkong_tc/personal/insurance/doc/motor_insurance.pdf";
  const url = "https://insudoc.com/dl/7002.pdf";
  const link = { sha256:sha, source, url, checked_at:"2026-12-28" };
  const record = make({ sha256:sha, status:"distributor-copy-checked-against-issuer",
    source_url:source, document_url:url, checked_at:link.checked_at, comparison_link:link });
  const check = (row, withSource = true) => {
    const records = { [key]:row, ...(withSource ? { [companion]:make({ document_url:source }) } : {}) };
    return buildComparisonCopies(buildIndex({[key]:sha,[companion]:a},records),records);
  };
  assert.equal(officialPdfSource(key + "#page=3"), null);
  assert.equal(check(record)[key]?.url, url);
  assert.equal(comparisonPdfCopy(key, 3, sha)?.url, url + "#page=3");
  assert.equal(comparisonPdfCopy(key + "#page=3#page=4", 3, sha), null);
  assert.equal(comparisonPdfCopy(key + "#page=2", 3, sha), null);
  assert.equal(comparisonPdfCopy(key, 3, b), null);
  assert.deepEqual(check(record, false), {});
  assert.deepEqual(check({...record, comparison_link:undefined}), {});
  assert.deepEqual(check({...record, checked_at:"2026-12-27"}), {});
  for (const other of [url + "?key=1", url.replace("/dl/", "/path/"), url.replace(".com", ".com.example.org")]) {
    assert.deepEqual(check({...record,document_url:other,comparison_link:{...link,url:other}}), {});
  }
});

test("Chubb: a verified MyHomeGuard comparison PDF is neither a current policy nor an issuer source", () => {
  const key = "/docs/brochures/chubb-hk-mhg-wording-092022-distributor.pdf";
  const companion = "/docs/brochures/chubb-mhg-brochure-2022-revamp.pdf";
  const sha = "85a602a5746814fbd0b3f89644ed8e2d2e8591052e2bddf399ef48a01758f5a1";
  const source = "https://www.chubb.com/content/dam/chubb-sites/chubb-com/hk-en/personal/home-insurance/documents/pdf/mhg-brochure-2022-revamp-agent-version_20220928.pdf";
  const url = "https://www.sunflowervip.com/uploads/20221102/fe1c86713bab9ecfd8a61868d555b0c9.pdf";
  const check = (copy, official, matching = true) => {
    const link = { sha256:sha, source:official, url:copy, checked_at:"2026-12-28" };
    const records = {
      [key]:make({ sha256:sha, status:"distributor-copy-checked-against-issuer", source_url:official, document_url:copy, checked_at:link.checked_at, comparison_link:link }),
      ...(matching ? { [companion]:make({ document_url:official }) } : {}),
    };
    return buildComparisonCopies(buildIndex({[key]:sha,[companion]:a},records),records);
  };
  assert.equal(officialPdfSource(key), null);
  assert.equal(check(url, source)[key]?.url, url);
  assert.equal(comparisonPdfCopy(key, 8, sha)?.url, url + '#page=8');
  assert.equal(comparisonPdfCopy(key + '#page=6', 8, sha), null);
  assert.equal(comparisonPdfCopy(key, 8, b), null);
  assert.deepEqual(check(url, source, false), {});
  assert.deepEqual(check(url, source.replace('agent-version', 'unrelated')), {});
  for (const other of [url + '?copy=1', url.replace('20221102', '20221103'), url.replace('.com', '.com.example.org')])
    assert.deepEqual(check(other, source), {});
});

test('Generali helper: link only the reviewed Nova leaflet with its product page', () => {
  const key = '/docs/brochures/generali-hk-helper-brochure-nova-20190930.pdf';
  const sha = '4f013d039ce2a47376e5f1439bcbdd079786f357c3ead85d4001894b1ff5a341';
  const source = 'https://www.generali.com.hk/ZH_HK/home-and-domestic-helper/domestic-helper-insurance';
  const url = 'https://www.nova-insure.com/uploads/file/202502/DHI_Leaflet__Website_.pdf';
  const check = (copy, official) => {
    const link = { sha256:sha, source:official, url:copy, checked_at:"2026-12-28" };
    const records = { [key]:make({ sha256:sha, status:"distributor-copy-checked-against-issuer",
      source_url:official, document_url:copy, checked_at:link.checked_at, comparison_link:link }) };
    return buildComparisonCopies(buildIndex({[key]:sha}, records), records);
  };
  assert.deepEqual(officialPdfSource(key + '#page=1'), {url:source, sourcePageOnly:true});
  assert.equal(check(url, source)[key]?.url, url);
  assert.equal(comparisonPdfCopy(key, 1, sha)?.url, url + '#page=1');
  assert.equal(comparisonPdfCopy(key, 1, b), null);
  assert.deepEqual(check(url, source + '-other'), {});
  assert.deepEqual(check(url.replace('.pdf', '-other.pdf'), source), {});
  assert.deepEqual(check(url + '?ref=x', source), {});
});
