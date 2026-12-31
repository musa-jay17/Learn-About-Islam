import {api,ApiError,backend} from '../../../lib/backend';
import {verifySupabaseRequest} from '../../../lib/supabase-server';
import {dashboardDemo} from '../../../lib/dashboard-demo.mjs';
export const GET=api(async(request:Request)=>{
 const user=await verifySupabaseRequest(request);
 if(!user)throw new ApiError(401,'Sign in with your confirmed review account.');
 const result=await backend(request).rpc('lai_is_dashboard_reviewer');
 if(!user.isAdmin&&(result.error||result.data!==true))throw new ApiError(403,'This account does not have dashboard review access.');
 return Response.json({email:user.email,demo:dashboardDemo});
});
