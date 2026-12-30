import { api, ApiError, backend, rows } from "../../../../lib/backend";
import { publishContent } from "../../../../lib/content-server";
import { programs } from "../../../../lib/programs";
import { isAdmin, verifySupabaseRequest } from "../../../../lib/supabase-server";
export const GET = api(async (request: Request) => {
 if (!isAdmin(await verifySupabaseRequest(request))) throw new ApiError(403,"Administrator access required.");
 return Response.json({content:await rows(backend(request).from("lai_course_content").select("*").order("created_at",{ascending:false}).limit(250))});
});
export const POST = api(async (request: Request) => {
 const user=await verifySupabaseRequest(request);
 if (!user || !isAdmin(user)) throw new ApiError(403,"Administrator access required.");
 return publishContent(request,user,programs.map(p=>p.title));
});
