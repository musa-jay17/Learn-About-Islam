import{api,ApiError,backend}from'../../../../lib/backend';
import{verifySupabaseRequest}from'../../../../lib/supabase-server';
export const GET=api(async(request:Request)=>{
 if(!await verifySupabaseRequest(request))throw new ApiError(401,'Sign in required.');
 const key=new URL(request.url).searchParams.get('key');
 if(!key||key.length>1024)throw new ApiError(400,'Invalid file reference.');
 const db=backend(request),access=await db.rpc('lai_review_file_allowed',{p_key:key});
 if(access.error||access.data!==true)throw new ApiError(403,'File access denied.');
 const{data,error}=await db.storage.from('lai-private').createSignedUrl(key,60);
 if(error||!data)throw new ApiError(404,'File unavailable.');
 return Response.json({url:data.signedUrl});
});
