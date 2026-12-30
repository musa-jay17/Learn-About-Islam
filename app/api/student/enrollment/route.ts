import { api, backend, rows } from "../../../../lib/backend";
import { verifySupabaseRequest } from "../../../../lib/supabase-server";
export const POST = api(async (request: Request) => {
  if (!await verifySupabaseRequest(request)) return Response.json({ error: "Sign in required." }, { status: 401 });
  const [enrollment] = await rows(backend(request).rpc("lai_enroll"));
  return Response.json({ enrollment }, { status: 201 });
});

