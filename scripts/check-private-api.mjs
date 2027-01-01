// Read-only smoke checks: no login tokens, form submissions or record writes.
const origin=process.env.LAI_CHECK_ORIGIN;
if(!origin||!/^https?:\/\//.test(origin))throw new Error('Set LAI_CHECK_ORIGIN to the deployment URL.');
for(const route of ['/api/student','/api/instructor','/api/review','/api/admin/submissions','/api/application-copy']){
 const response=await fetch(new URL(route,origin),{redirect:'manual',signal:AbortSignal.timeout(15000)});
 if(![401,403].includes(response.status))throw new Error(`${route}: anonymous access returned ${response.status}`);
 if(!response.headers.get('cache-control')?.includes('no-store'))throw new Error(`${route}: private cache policy missing`);
 console.log(`${route}: access denied (${response.status}), no-store`);
}
