#!/usr/bin/env node
/** Local private-gate record and public stale-input check. Not a signature or legal/semantic certification. */
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {realpathSync} from 'node:fs';
import {copyFile, lstat, mkdir, mkdtemp, readFile, readdir, rename, rm, symlink, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname, join, relative, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
export const ATTESTATION_PATH = 'docs/review/release-evidence-attestation.json';
const PYMU_PDF_VERSION = '1.26.7';
// Explicit inputs only: do not fingerprint unrelated app/server assets.
export const INPUT_SCOPE = Object.freeze({
  files: [
    'package.json','package-lock.json','docs/review/pdf-version-evidence.json','docs/maintenance/vhis-baseline.json',
    'scripts/audit_evidence.py','scripts/build_pdf_manifest.mjs','scripts/build_pdf_sources.mjs',
    'scripts/build_policy_register.py','scripts/policy_register_markdown.py','docs/maintenance/policy-audits.json',
    'docs/review/2026-12-26-round-2.json','docs/review/catalogue-updates.json',
    'scripts/build_pdf_display_spacing.mjs','src/lib/reviewed-quote-display.ts',
    'scripts/catalogue_packets.ts','scripts/split_catalogue.mjs','functions/data/insurance-data.json.js',
    'src/lib/data-integrity.ts','src/lib/catalogue-release.ts','src/lib/catalogue-loader.ts',
    'src/providers/InsuranceDataProvider.tsx','src/hooks/use-policy-set.ts','src/hooks/use-vhis-registry.ts','vite.config.ts',
    'scripts/check_build_version.mjs','scripts/check_pdf_excerpts.mjs','scripts/check_vhis_baseline.mjs',
    'scripts/validate_maintenance.mjs','scripts/validate_citation_shapes.mjs','scripts/product_identity.mjs',
    'scripts/data_other_enrich.py','scripts/check_public_physical.mjs','scripts/check_release_attestation.mjs',
    'src/components/EvidenceChip.tsx','src/components/product/PdfViewerDrawer.tsx',
    'src/components/product/EvidenceNotice.tsx','src/components/category/PricedVhisEvidence.tsx',
    'src/components/category/EvidenceRows.tsx','src/components/category/EvidenceComparisonPanel.tsx',
  ],
  directories: ['public/data','src/lib/generated','src/types','src/components/documents','src/components/product/citation'],
  selectedDirectory: 'src/lib',
});
const SELECTED_LIB = /^(?:pdf-|vhis-|evidence-|claim-source-|local-pdf-source|public-source-link|feature-evidence|calendar-date|categories|version)(?:[^/]*\.(?:ts|tsx|js|mjs|json))$/;
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
function fail(message) { throw new Error(message); }
function safe(rootDir, rel) {
  if (typeof rel !== 'string' || !rel || rel.includes('\\') || rel.startsWith('/') || rel.split('/').some(x => !x || x === '.' || x === '..')) fail('Unsafe input path');
  const path = resolve(rootDir, ...rel.split('/'));
  if (!path.startsWith(resolve(rootDir) + sep)) fail('Input escapes root');
  return path;
}
async function regular(rootDir, rel) {
  const path = safe(rootDir, rel);
  let current = resolve(rootDir);
  for (const part of rel.split('/')) {
    current = join(current,part);
    if ((await lstat(current)).isSymbolicLink()) fail(`Symlink in input path: ${rel}`);
  }
  const st = await lstat(path);
  if (!st.isFile() || st.isSymbolicLink()) fail(`Input must be a regular file: ${rel}`);
  const bytes = await readFile(path);
  return {sha256:sha(bytes), bytes:bytes.length};
}
async function walk(rootDir, rel, out) {
  const dir = safe(rootDir, rel), st = await lstat(dir);
  if (!st.isDirectory() || st.isSymbolicLink()) fail(`Input must be a real directory: ${rel}`);
  const entries = await readdir(dir, {withFileTypes:true});
  for (const e of entries.sort((a,b)=>a.name.localeCompare(b.name,'en'))) {
    const name = `${rel}/${e.name}`;
    if (e.isSymbolicLink()) fail(`Symlink in input scope: ${name}`);
    if (e.isDirectory()) await walk(rootDir, name, out);
    else if (e.isFile()) out.push(name);
    else fail(`Unexpected input type: ${name}`);
  }
}
export async function collectInputs(rootDir, scope = INPUT_SCOPE) {
  const paths = [...scope.files];
  for (const dir of scope.directories) await walk(rootDir, dir, paths);
  if (scope.selectedDirectory) {
    const dir = safe(rootDir,scope.selectedDirectory), st=await lstat(dir);
    if (!st.isDirectory() || st.isSymbolicLink()) fail('Selected source directory must be real');
    for (const e of await readdir(dir,{withFileTypes:true})) {
      if (!SELECTED_LIB.test(e.name)) continue;
      if (!e.isFile() || e.isSymbolicLink()) fail(`Selected input must be a regular file: ${e.name}`);
      paths.push(`${scope.selectedDirectory}/${e.name}`);
    }
  }
  if (paths.includes(ATTESTATION_PATH) || new Set(paths).size !== paths.length) fail('Duplicate or self-referential input');
  const result = {};
  for (const rel of paths.sort()) result[rel] = await regular(rootDir, rel);
  return result;
}
export function verifyRecord(record, actual) {
  if (!record || record.schema_version !== 2 || record.kind !== 'private-local-evidence-snapshot' ||
      !record.inputs || !record.private_checks || !record.runtime || !record.audit_date) fail('Invalid attestation record');
  if (record.runtime.pymupdf !== PYMU_PDF_VERSION) fail('Record does not identify the pinned PyMuPDF version');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(record.audit_date) || Number.isNaN(Date.parse(record.audit_date)) || new Date(record.audit_date).toISOString().slice(0,10)!==record.audit_date) fail('Invalid audit date');
  for (const name of ['pdf_manifest_before','source_index','spacing_reproduction','maintenance','ledger_reproduction','pdf_manifest_after']) {
    const item=record.private_checks[name];
    if (!item || item.exit_code !== 0 || !/^[a-f0-9]{64}$/.test(item.stdout_sha256 ?? '') || !/^[a-f0-9]{64}$/.test(item.stderr_sha256 ?? '')) fail(`Missing successful recorded gate: ${name}`);
  }
  const labels = {pdf_manifest_before:'PDF manifest',source_index:'PDF source index',spacing_reproduction:'isolated spacing',maintenance:'private maintenance',ledger_reproduction:'isolated audit',pdf_manifest_after:'final PDF manifest'};
  for (const [name,label] of Object.entries(labels)) if (record.private_checks[name].command !== label) fail(`Unexpected recorded gate: ${name}`);
  const commands = {
    pdf_manifest_before:['node','scripts/build_pdf_manifest.mjs','--check'],
    source_index:['node','scripts/build_pdf_sources.mjs','--check'],
    spacing_reproduction:['node','--experimental-strip-types','scripts/build_pdf_display_spacing.mjs','--out','<isolated>'],
    maintenance:['npm','run','check:maintenance'],
    ledger_reproduction:['python','scripts/audit_evidence.py','--as-of',record.audit_date],
    pdf_manifest_after:['node','scripts/build_pdf_manifest.mjs','--check'],
  };
  for (const [name,argv] of Object.entries(commands)) if (JSON.stringify(record.private_checks[name].argv)!==JSON.stringify(argv)) fail(`Unexpected recorded arguments: ${name}`);
  if (record.private_checks.ledger_reproduction.isolated_output_match !== true ||
      record.private_checks.ledger_reproduction.ledger_sha256 !== actual['public/data/evidence-audit.json']?.sha256) fail('Reproduced ledger digest differs from recorded input');
  if (record.private_checks.spacing_reproduction.isolated_output_match !== true ||
      !/^[a-f0-9]{64}$/.test(record.private_checks.spacing_reproduction.output_sha256 ?? '') ||
      record.private_checks.spacing_reproduction.output_sha256 !== actual['src/lib/generated/pdf-display-spacing.json']?.sha256) fail('Reproduced spacing digest differs from recorded input');
  if (typeof record.runtime.node !== 'string' || typeof record.runtime.python !== 'string' || typeof record.runtime.pdfjs !== 'string') fail('Missing recorded runtime versions');
  const expectedPaths=Object.keys(record.inputs).sort(), actualPaths=Object.keys(actual).sort();
  if (JSON.stringify(expectedPaths)!==JSON.stringify(actualPaths)) fail('Evidence inputs changed, missing or added since private checks');
  for (const path of actualPaths) {
    const expected=record.inputs[path], observed=actual[path];
    if (!expected || expected.sha256!==observed.sha256 || expected.bytes!==observed.bytes) fail(`Evidence input changed: ${path}`);
  }
  return Object.keys(actual).length;
}
function execute(executable, args, cwd, label) {
  const start=Date.now();
  const result=spawnSync(executable,args,{cwd,encoding:'utf8',maxBuffer:16*1024*1024,env:process.env});
  if (result.error || result.status !== 0) fail(`${label} failed (${result.error?.message ?? `exit ${result.status}`})\n${(result.stderr || result.stdout || '').slice(-4000)}`);
  const argv=label==='isolated spacing' ? ['node','--experimental-strip-types','scripts/build_pdf_display_spacing.mjs','--out','<isolated>']
    : label==='isolated audit' ? ['python','scripts/audit_evidence.py','--as-of',args.at(-1)]
    : label==='Python/PyMuPDF version' ? ['python','version probe']
    : [label==='private maintenance'?'npm':'node',...args];
  return {command:label,argv,exit_code:0,duration_ms:Date.now()-start,stdout_sha256:sha(Buffer.from(result.stdout)),stderr_sha256:sha(Buffer.from(result.stderr))};
}
/** Regenerate into a disposable directory; never overwrite the release index. */
export async function reproduceSpacing(rootDir = root) {
  const temp=await mkdtemp(join(tmpdir(),'hk-insurance-spacing-'));
  try {
    const output=join(temp,'pdf-display-spacing.json');
    const result=execute(process.execPath,['--experimental-strip-types','scripts/build_pdf_display_spacing.mjs','--out',output],rootDir,'isolated spacing');
    const [candidate, recorded]=await Promise.all([readFile(output),readFile(join(rootDir,'src/lib/generated/pdf-display-spacing.json'))]);
    if (!candidate.equals(recorded)) fail('Isolated spacing output differs byte-for-byte from the recorded display index');
    return {...result,output_sha256:sha(candidate),isolated_output_match:true};
  } finally { await rm(temp,{recursive:true,force:true}); }
}
async function reproducibleAudit(date, python) {
  const temp=await mkdtemp(join(tmpdir(),'hk-insurance-attest-'));
  try {
    for (const d of ['scripts','public/data','public/docs','docs/review']) await mkdir(join(temp,d),{recursive:true});
    for (const p of ['scripts/audit_evidence.py','public/data/insurance-data.json','docs/review/pdf-version-evidence.json']) await copyFile(join(root,p),join(temp,p));
    // Audit writes only its isolated ledger. The original PDF directory is read-only by this script.
    await symlink(join(root,'public/docs/brochures'),join(temp,'public/docs/brochures'),'dir');
    const result=execute(python,['-B',join(temp,'scripts/audit_evidence.py'),'--as-of',date],temp,'isolated audit');
    const [candidate, ledger]=await Promise.all([readFile(join(temp,'public/data/evidence-audit.json')),readFile(join(root,'public/data/evidence-audit.json'))]);
    if (!candidate.equals(ledger)) fail('Isolated audit output differs byte-for-byte from the recorded evidence ledger');
    return {...result, ledger_sha256:sha(candidate),isolated_output_match:true};
  } finally { await rm(temp,{recursive:true,force:true}); }
}
async function record() {
  const python=process.env.PYTHON || 'python3';
  const runtime=execute(python,['-c','import sys,fitz; print(sys.version.split()[0]); print(fitz.VersionBind)'],root,'Python/PyMuPDF version');
  // Re-run only the short version command to capture its values, without shell interpolation.
  const probe=spawnSync(python,['-c','import sys,fitz; print(sys.version.split()[0]); print(fitz.VersionBind)'],{cwd:root,encoding:'utf8'});
  if (probe.status !== 0) fail('Python version probe failed');
  const [pythonVersion,pymupdf]=probe.stdout.trim().split(/\r?\n/);
  if (pymupdf !== PYMU_PDF_VERSION) fail(`PyMuPDF ${PYMU_PDF_VERSION} is required; found ${pymupdf || 'unknown'}`);
  const pdfjs = JSON.parse(await readFile(join(root,'node_modules/pdfjs-dist/package.json'),'utf8')).version;
  const lock = JSON.parse(await readFile(join(root,'package-lock.json'),'utf8'));
  if (pdfjs !== lock.packages?.['node_modules/pdfjs-dist']?.version) fail('Installed PDF.js does not match package-lock');
  const ledger=JSON.parse(await readFile(join(root,'public/data/evidence-audit.json'),'utf8'));
  const date=ledger.audited_at;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '') || Number.isNaN(Date.parse(date)) || new Date(date).toISOString().slice(0,10)!==date) fail('Ledger has invalid audit date');
  const before=await collectInputs(root);
  const checks={};
  checks.pdf_manifest_before=execute(process.execPath,['scripts/build_pdf_manifest.mjs','--check'],root,'PDF manifest');
  checks.source_index=execute(process.execPath,['scripts/build_pdf_sources.mjs','--check'],root,'PDF source index');
  checks.spacing_reproduction=await reproduceSpacing(root);
  checks.maintenance=execute('npm',['run','check:maintenance'],root,'private maintenance');
  checks.ledger_reproduction=await reproducibleAudit(date,python);
  checks.pdf_manifest_after=execute(process.execPath,['scripts/build_pdf_manifest.mjs','--check'],root,'final PDF manifest');
  const after=await collectInputs(root);
  if (JSON.stringify(before)!==JSON.stringify(after)) fail('Evidence inputs changed during private checks; no record written');
  const output={schema_version:2,kind:'private-local-evidence-snapshot',recorded_at:new Date().toISOString(),audit_date:date,
    disclaimer:'Local reproducibility record; not a signature, licence, third-party verification, policy-currentness or correctness certification.',
    runtime:{node:process.version,python:pythonVersion,pymupdf,pdfjs,python_probe:runtime},private_checks:checks,inputs:after};
  verifyRecord(output,after);
  const target=join(root,ATTESTATION_PATH), temporary=`${target}.tmp-${process.pid}`;
  try {await writeFile(temporary,JSON.stringify(output,null,2)+'\n',{flag:'wx'});await rename(temporary,target);}
  finally {await rm(temporary,{force:true});}
  console.log(`Private local evidence record written: ${ATTESTATION_PATH} (${Object.keys(after).length} inputs)`);
}
async function check() {
  const data=JSON.parse(await readFile(join(root,ATTESTATION_PATH),'utf8'));
  const actual=await collectInputs(root);
  const n=verifyRecord(data,actual);
  const ledger=JSON.parse(await readFile(join(root,'public/data/evidence-audit.json'),'utf8'));
  if (ledger.audited_at !== data.audit_date) fail('Recorded audit date differs from the evidence ledger');
  console.log(`Recorded evidence fingerprints match ${n} inputs. PDF bytes were NOT checked; this is not a signature or policy verification.`);
}
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  try {
    if (process.argv.length!==3 || !['--record','--check'].includes(process.argv[2])) fail('Usage: node --experimental-strip-types scripts/check_release_attestation.mjs --record|--check');
    if (process.argv[2]==='--record') await record(); else await check();
  } catch(e) {console.error('Release evidence attestation FAILED:',e.message);process.exitCode=1;}
}
