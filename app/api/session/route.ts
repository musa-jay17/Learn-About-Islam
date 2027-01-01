import { api, ApiError, backend } from "../../../lib/backend";
import { verifySupabaseRequest } from "../../../lib/supabase-server";
export const GET = api(async (request: Request) => {
  const user = await verifySupabaseRequest(request);
  if (!user) return Response.json({ isAdmin: false }, { status: 401 });
  const { data, error } = await backend(request).rpc('lai_admin_mfa_status');
  if (error) throw new ApiError(503, 'Could not verify administrator security settings.');
  return Response.json({ ...data, isAdmin: user.isAdmin });
});

