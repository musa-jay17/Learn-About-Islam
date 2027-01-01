import{api,ApiError,backend,PRIVATE_BUCKET}from'../../../../lib/backend';
import{verifySupabaseRequest}from'../../../../lib/supabase-server';
import migrations from '../../../../.generated/backup-schema.json';
export const GET=api(async(request:Request)=>{
 const user=await verifySupabaseRequest(request);if(!user?.isAdmin)throw new ApiError(403,'Verified administrator MFA required for backups.');
 const db=backend(request),status=await db.rpc('lai_admin_mfa_status');
 if(status.error||status.data?.assuranceLevel!=='aal2')throw new ApiError(403,'Verified administrator MFA required for backups.');
 const result=await db.rpc('lai_export_application_backup');if(result.error||!result.data)throw new ApiError(503,'Could not prepare the application backup.');
 const snapshot=result.data,objects=snapshot.storage||[];
 if(objects.length>250||objects.reduce((n:number,o:any)=>n+Number(o.metadata?.size||0),0)>64*1024*1024)throw new ApiError(400,'This backup exceeds the browser backup limit. Use the database and file recovery procedure.');
 let downloads:any[]=[];
 if(objects.length){const signed=await db.storage.from(PRIVATE_BUCKET).createSignedUrls(objects.map((o:any)=>o.name),300);if(signed.error||!signed.data||signed.data.some(f=>f.error||!f.signedUrl))throw new ApiError(503,'Could not prepare all private files.');downloads=signed.data.map(f=>({key:f.path,url:f.signedUrl}));}
 return Response.json({snapshot,migrations,downloads});
});
