import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, writeFile, cp, readFile, rm, symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, dirname} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {ATTESTATION_PATH, INPUT_SCOPE, collectInputs, verifyRecord, reproduceSpacing} from '../scripts/check_release_attestation.mjs';

async function fixture(t) {
  const root=await mkdtemp(join(tmpdir(),'attest-test-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  for (const d of [...INPUT_SCOPE.directories,INPUT_SCOPE.selectedDirectory]) await mkdir(join(root,d),{recursive:true});
  for (const file of INPUT_SCOPE.files) {
    await mkdir(dirname(join(root,file)),{recursive:true});
    if (file === 'scripts/check_release_attestation.mjs') await cp(fileURLToPath(new URL('../scripts/check_release_attestation.mjs',import.meta.url)),join(root,file));
    else await writeFile(join(root,file),'synthetic '+file+'\n');
  }
  await writeFile(join(root,'public/data/evidence-audit.json'),JSON.stringify({audited_at:'2026-12-26'}));
  await writeFile(join(root,'src/lib/generated/pdf-display-spacing.json'),'{}\n');
  const inputs=await collectInputs(root), h='a'.repeat(64);
  const gate=(command,argv)=>({command,argv,exit_code:0,duration_ms:1,stdout_sha256:h,stderr_sha256:h});
  const record={schema_version:2,kind:'private-local-evidence-snapshot',audit_date:'2026-12-26',runtime:{node:'v22',python:'3.12',pymupdf:'1.26.7',pdfjs:'6.3.289'},inputs,
    private_checks:{pdf_manifest_before:gate('PDF manifest',['node','scripts/build_pdf_manifest.mjs','--check']),
      source_index:gate('PDF source index',['node','scripts/build_pdf_sources.mjs','--check']),
      spacing_reproduction:{...gate('isolated spacing',['node','--experimental-strip-types','scripts/build_pdf_display_spacing.mjs','--out','<isolated>']),isolated_output_match:true,output_sha256:inputs['src/lib/generated/pdf-display-spacing.json'].sha256},
      maintenance:gate('private maintenance',['npm','run','check:maintenance']),
      ledger_reproduction:{...gate('isolated audit',['python','scripts/audit_evidence.py','--as-of','2026-12-26']),isolated_output_match:true,ledger_sha256:inputs['public/data/evidence-audit.json'].sha256},
      pdf_manifest_after:gate('final PDF manifest',['node','scripts/build_pdf_manifest.mjs','--check'])}};
  return {root,inputs,record};
}
const run=(root,flag,env={})=>spawnSync(process.execPath,['--experimental-strip-types',join(root,'scripts/check_release_attestation.mjs'),flag],{cwd:root,encoding:'utf8',env:{...process.env,...env}});

test('metadata-only check succeeds without any PDF in isolated synthetic checkout, then rejects modified input',async t=>{
  const {root,record}=await fixture(t);
  await writeFile(join(root,ATTESTATION_PATH),JSON.stringify(record));
  let r=run(root,'--check');assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/PDF bytes were NOT checked/);
  await writeFile(join(root,'public/data/evidence-audit.json'),'changed');
  r=run(root,'--check');assert.notEqual(r.status,0);assert.match(r.stderr,/ledger digest differs|Evidence input changed/);
});

test('new, missing, modified and symbolic-link inputs cannot silently match',async t=>{
  const {root,record,inputs}=await fixture(t);assert.equal(verifyRecord(record,inputs),Object.keys(inputs).length);
  await writeFile(join(root,'public/data/new.json'),'{}');
  assert.throws(()=>verifyRecord(record,{...inputs,'public/data/new.json':{sha256:'0'.repeat(64),bytes:2}}),/changed, missing or added/);
  const current=await collectInputs(root);assert.throws(()=>verifyRecord(record,current),/changed, missing or added/);
  await symlink(join(root,'public/data/new.json'),join(root,'src/lib/pdf-alias.ts'));
  await assert.rejects(collectInputs(root),/regular file|Symlink/);
});

test('recorded gates, pinned runtime and reproduced-ledger binding are mandatory',async t=>{
  const {record,inputs}=await fixture(t);
  for(const change of [r=>{r.schema_version=1},r=>{r.private_checks.maintenance.exit_code=1},r=>{r.runtime.pymupdf='1.28.0'},r=>{r.private_checks.ledger_reproduction.isolated_output_match=false},r=>{r.private_checks.ledger_reproduction.ledger_sha256='0'.repeat(64)},r=>{delete r.private_checks.source_index},r=>{r.private_checks.source_index.command='something else'},r=>{delete r.private_checks.spacing_reproduction},r=>{r.private_checks.spacing_reproduction.isolated_output_match=false},r=>{r.private_checks.spacing_reproduction.output_sha256='0'.repeat(64)},r=>{delete r.private_checks.spacing_reproduction.output_sha256},r=>{r.private_checks.source_index.argv.splice(2,0,'scripts/build_pdf_display_spacing.mjs')}]) {
    const altered=structuredClone(record);change(altered);assert.throws(()=>verifyRecord(altered,inputs));
  }
});

test('isolated spacing rebuild must exactly match, binds digest, cleans up and never overwrites index',async t=>{
  const {root,inputs}=await fixture(t);
  const generator=`import {readFileSync,writeFileSync} from 'node:fs';\nconst p=process.argv[process.argv.indexOf('--out')+1];\nwriteFileSync('last-temp-path.txt',p);\nwriteFileSync(p,readFileSync('fixture-candidate.json'));\n`;
  await writeFile(join(root,'scripts/build_pdf_display_spacing.mjs'),generator);
  await writeFile(join(root,'fixture-candidate.json'),'{}\n');
  const result=await reproduceSpacing(root);
  assert.equal(result.output_sha256,inputs['src/lib/generated/pdf-display-spacing.json'].sha256);
  assert.equal(result.isolated_output_match,true);
  assert.deepEqual(result.argv,['node','--experimental-strip-types','scripts/build_pdf_display_spacing.mjs','--out','<isolated>']);
  const temporary=await readFile(join(root,'last-temp-path.txt'),'utf8');
  await assert.rejects(readFile(temporary),{code:'ENOENT'});
  await writeFile(join(root,'fixture-candidate.json'),'{"changed":true}\n');
  await assert.rejects(reproduceSpacing(root),/differs byte-for-byte/);
  const after=await readFile(join(root,'last-temp-path.txt'),'utf8');
  await assert.rejects(readFile(after),{code:'ENOENT'});
  assert.equal(await readFile(join(root,'src/lib/generated/pdf-display-spacing.json'),'utf8'),'{}\n');
  await writeFile(join(root,'scripts/build_pdf_display_spacing.mjs'),'process.exit(2)\n');
  await assert.rejects(reproduceSpacing(root),/isolated spacing failed/);
  assert.equal(await readFile(join(root,'src/lib/generated/pdf-display-spacing.json'),'utf8'),'{}\n');
  await writeFile(join(root,'scripts/build_pdf_display_spacing.mjs'),'process.exit(0)\n');
  await assert.rejects(reproduceSpacing(root),{code:'ENOENT'});
  assert.equal(await readFile(join(root,'src/lib/generated/pdf-display-spacing.json'),'utf8'),'{}\n');
});

test('record cannot create an attestation if the private Python prerequisite fails',async t=>{
  const {root}=await fixture(t);
  const r=run(root,'--record',{PYTHON:join(root,'not-a-python')});assert.notEqual(r.status,0);
  await assert.rejects(readFile(join(root,ATTESTATION_PATH)),{code:'ENOENT'});
  const previous='previous review record\n';await writeFile(join(root,ATTESTATION_PATH),previous);
  assert.notEqual(run(root,'--record',{PYTHON:join(root,'not-a-python')}).status,0);
  assert.equal(await readFile(join(root,ATTESTATION_PATH),'utf8'),previous);
});

test('record cannot create an attestation when source PDF bytes are absent',async t=>{
  const {root}=await fixture(t);
  // Synthetic version probe only: execution must reach the real manifest gate,
  // which rejects the deliberately empty PDF corpus before an audit can run.
  const python=join(root,'synthetic-python');
  await writeFile(python,'#!/bin/sh\nprintf "3.12.0\\n1.26.7\\n"\n',{mode:0o755});
  await mkdir(join(root,'node_modules/pdfjs-dist'),{recursive:true});
  await writeFile(join(root,'node_modules/pdfjs-dist/package.json'),JSON.stringify({version:'6.3.289'}));
  await writeFile(join(root,'package-lock.json'),JSON.stringify({packages:{'node_modules/pdfjs-dist':{version:'6.3.289'}}}));
  await mkdir(join(root,'public/docs/brochures'),{recursive:true});
  await cp(fileURLToPath(new URL('../scripts/build_pdf_manifest.mjs',import.meta.url)),join(root,'scripts/build_pdf_manifest.mjs'));
  const result=run(root,'--record',{PYTHON:python});
  assert.notEqual(result.status,0);assert.match(result.stderr,/No mirrored PDFs found/);
  await assert.rejects(readFile(join(root,ATTESTATION_PATH)),{code:'ENOENT'});
});

test('CLI rejects omitted and unknown actions',async t=>{
  const {root}=await fixture(t);
  assert.notEqual(run(root,'--bad').status,0);
  const r=spawnSync(process.execPath,['--experimental-strip-types',join(root,'scripts/check_release_attestation.mjs')],{cwd:root,encoding:'utf8'});
  assert.notEqual(r.status,0);assert.match(r.stderr,/Usage/);
});
