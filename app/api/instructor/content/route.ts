import { api, ApiError } from "../../../../lib/backend";
import { publishContent } from "../../../../lib/content-server";
import { verifyInstructor } from "../../../../lib/instructor-server";
export const POST = api(async (request: Request) => {
 const access=await verifyInstructor(request);
 if(!access)throw new ApiError(403,"Active instructor access required.");
 return publishContent(request,access.user,access.programs);
});
