import {api,ApiError,backend,camelRow} from '../../../lib/backend';
import {verifySupabaseRequest} from '../../../lib/supabase-server';
import {dashboardDemo} from '../../../lib/dashboard-demo.mjs';
export const GET=api(async(request:Request)=>{
 const user=await verifySupabaseRequest(request);
 if(!user)throw new ApiError(401,'Sign in with your confirmed review account.');
 const result=await backend(request).rpc('lai_is_dashboard_reviewer');
 if(!user.isAdmin&&(result.error||result.data!==true))throw new ApiError(403,'This account does not have dashboard review access.');
 const live=await backend(request).rpc('lai_is_read_only_reviewer');
 if(live.error)throw new ApiError(503,'Could not verify review permissions.');
 if(user.isAdmin||live.data===true){
  const snapshot=await backend(request).rpc('lai_dashboard_review_snapshot');
  if(snapshot.error||!snapshot.data)throw new ApiError(403,'Read-only records access is unavailable.');
  const records=Object.fromEntries(Object.entries(snapshot.data as Record<string,unknown>).map(([name,value])=>[name,Array.isArray(value)?value.map(camelRow):value&&typeof value==='object'?camelRow(value as Record<string,unknown>):value]));
  return Response.json({email:user.email,mode:'live',records});
 }
 return Response.json({email:user.email,demo:dashboardDemo});
});
