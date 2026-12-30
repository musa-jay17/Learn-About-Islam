import { api } from "../../../lib/backend";
import { verifySupabaseRequest } from "../../../lib/supabase-server";
export const GET = api(async (request: Request) => {
  const user = await verifySupabaseRequest(request);
  return Response.json({ isAdmin: user?.isAdmin ?? false }, { status: user ? 200 : 401 });
});

