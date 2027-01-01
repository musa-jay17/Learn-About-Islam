import test from'node:test';import assert from'node:assert/strict';import{readFile,mkdir}from'node:fs/promises';import path from'node:path';import{pathToFileURL}from'node:url';import{createHash}from'node:crypto';import{build}from'esbuild';import{zipSync,unzipSync}from'fflate';
import{buildApplicationBackup,safeBackupKey}from'../lib/application-backup.mjs';import{restoreApplicationArchive}from'../scripts/application-backup-restore.mjs';
test('MFA-only application export preserves private files and restores locally without remote credentials',async()=>{
 const root=process.cwd(),fixture=path.join(root,'tests/helpers/lms-api-fixture.ts'),out=path.join(root,'.wrangler/backup-api-check-'+process.pid+'.mjs');await mkdir(path.dirname(out),{recursive:true});
 await build({entryPoints:[path.join(root,'tests/helpers/lms-api-entry.ts')],outfile:out,bundle:true,platform:'node',format:'esm',packages:'external',plugins:[{name:'isolated-only',setup(b){b.onLoad({filter:/[\\/]lib[\\/]backend\.ts$/},async a=>{let s=await readFile(a.path,'utf8');const start=s.indexOf('export function backend('),end=s.indexOf('export type Row');s=s.slice(0,start)+'export function backend(request:Request){return testBackend(request)}\n'+s.slice(end);return{contents:'import{testBackend}from '+JSON.stringify(fixture.replaceAll('\\','/'))+';\n'+s,loader:'ts',resolveDir:path.dirname(a.path)}})}}]});
 const m=await import(pathToFileURL(out).href);await m.initialize();
 const request=(actor,aal='aal1')=>new Request('https://fixture.invalid/api/admin/backup',{headers:{...(actor?{authorization:'Bearer fixture-'+actor}:{}),'x-fixture-aal':aal}});
 try{
  const key='applications/'+m.users.student.id+'/portrait.png',bytes=new TextEncoder().encode('SYNTHETIC PRIVATE FILE');
  assert.equal((await m.testBackend(request('student')).storage.from('lai-private').upload(key,new File([bytes],'portrait.png',{type:'image/png'}))).error,null);
  await m.rootJob(()=>m.db.exec('update lai_private.security_settings set admin_mfa_required=true,enabled_at=now()'));
  for(const actor of[null,'student','reviewer','instructor','admin'])assert.equal((await m.backup.GET(request(actor))).status,403);
  assert.equal((await m.backup.GET(request('reviewer','aal2'))).status,403);
  const response=await m.backup.GET(request('admin','aal2'));assert.equal(response.status,200);const bundle=await response.json();
  assert.equal(bundle.snapshot.authRecoveryIncluded,false);assert.equal(bundle.snapshot.storage.length,1);assert.equal(Object.keys(bundle.snapshot.tables).length,17);
  const hash=b=>createHash('sha256').update(b).digest('hex');
  const archive=await buildApplicationBackup(bundle,async url=>m.files.get(new URL(url).searchParams.get('key')).bytes,hash);
  const report=await restoreApplicationArchive(archive.bytes);assert.equal(report.tables,17);assert.equal(report.files,1);assert.equal(report.fileBytes,bytes.length);assert.equal(report.mfaGateVerified,true);assert.equal(report.authRecoveryIncluded,false);assert.equal(report.restoredTo,'in-memory PGlite only');
  const unpacked=unzipSync(archive.bytes);assert.ok(!new TextDecoder().decode(unpacked['manifest.json']).includes('signedUrl'));
  unpacked['files/'+key]=new Uint8Array([1]);await assert.rejects(restoreApplicationArchive(zipSync(unpacked)),/Private file integrity/);
  await assert.rejects(buildApplicationBackup({...bundle,downloads:[]},async()=>bytes,hash),/missing/);
  for(const unsafe of['../secret','a/../b','a\\b','a//b','C:/secret'])assert.throws(()=>safeBackupKey(unsafe),/Unsafe/);
  assert.equal((await m.rootJob(()=>m.db.query('select applications_open from lai_admission_settings'))).rows[0].applications_open,false);
 }finally{await m.db.close()}
});
