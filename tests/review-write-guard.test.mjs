import test from 'node:test';import assert from'node:assert/strict';import{readFile}from'node:fs/promises';import ts from'typescript';
test('API wrapper denies reviewer mutations before handlers run and fails closed on permission errors',async()=>{
 let source=await readFile(new URL('../lib/backend.ts',import.meta.url),'utf8');
 const start=source.indexOf('export function backend('),end=source.indexOf('export type Row');
 source=source.slice(0,start)+`let guard={data:false,error:null};export function setGuard(value:any){guard=value}export function backend(){return {rpc:async()=>guard}}\n`+source.slice(end);
 source=source.replace(/^import .*;\r?\n/gm,'');
 const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
 const m=await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));let calls=0;
 const handler=m.api(async()=>{calls++;return Response.json({ok:true})});
 for(const method of ['POST','PATCH','PUT','DELETE']){m.setGuard({data:true,error:null});const r=await handler(new Request('https://example.test/api',{method,headers:{authorization:'Bearer fixture'}}));assert.equal(r.status,403);assert.equal(calls,0)}
 m.setGuard({data:null,error:{message:'unavailable'}});assert.equal((await handler(new Request('https://example.test/api',{method:'POST',headers:{authorization:'Bearer fixture'}}))).status,503);assert.equal(calls,0);
 m.setGuard({data:false,error:null});assert.equal((await handler(new Request('https://example.test/api',{method:'POST',headers:{authorization:'Bearer fixture'}}))).status,200);
 m.setGuard({data:true,error:null});assert.equal((await handler(new Request('https://example.test/api',{headers:{authorization:'Bearer fixture'}}))).status,200);
 assert.equal(calls,2);
});
