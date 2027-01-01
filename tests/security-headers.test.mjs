import test from 'node:test';
import assert from 'node:assert/strict';
import {secureFetch} from '../lib/security-headers.mjs';
const backend='https://fixture.supabase.co';
test('security wrapper carries a fresh trusted CSP nonce into rendering and protects errors and HTML',async()=>{
 const policies=[];
 for(let i=0;i<2;i++){
  const response=await secureFetch(new Request('https://site.test/admin',{headers:{'content-security-policy':"script-src 'unsafe-inline'",'content-security-policy-report-only':"default-src *"}}),async request=>{
   const policy=request.headers.get('content-security-policy');policies.push(policy);assert.match(policy,/nonce-[a-f0-9]{32}/);const scripts=policy.split(';').find(v=>v.trim().startsWith('script-src'));assert.ok(!scripts.includes("'unsafe-inline'"));assert.ok(!scripts.includes("'unsafe-eval'"));assert.equal(request.headers.has('content-security-policy-report-only'),false);
   return new Response('protected',{status:i?403:200,headers:{'content-type':'text/html'}});
  },backend);
  assert.equal(response.status,i?403:200);assert.equal(await response.text(),'protected');assert.equal(response.headers.get('x-frame-options'),'DENY');assert.equal(response.headers.get('x-content-type-options'),'nosniff');assert.equal(response.headers.get('referrer-policy'),'strict-origin-when-cross-origin');assert.equal(response.headers.get('cache-control'),'private, no-store');assert.match(response.headers.get('strict-transport-security'),/max-age/);assert.match(response.headers.get('permissions-policy'),/camera=\(\)/);assert.match(response.headers.get('content-security-policy'),/frame-ancestors 'none'/);assert.match(response.headers.get('content-security-policy'),/object-src 'none'/);
 }
 assert.notEqual(policies[0],policies[1]);
});
