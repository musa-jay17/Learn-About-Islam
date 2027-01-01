import { api, ApiError } from "../../../../lib/backend";
import { publishGrade } from "../../../../lib/content-server";
import { programs } from "../../../../lib/programs";
import { isAdmin, verifySupabaseRequest } from "../../../../lib/supabase-server";
export const POST = api(async (request: Request) => {
 if(!isAdmin(await verifySupabaseRequest(request))) throw new ApiError(403,"Administrator access required.");
 return publishGrade(request,programs.map(p=>p.title));
});
