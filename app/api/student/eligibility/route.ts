import { api, backend, rows } from "../../../../lib/backend";
import { verifySupabaseRequest } from "../../../../lib/supabase-server";
export const GET = api(async (request: Request) => {
  const user = await verifySupabaseRequest(request);
  if (!user) return Response.json({ error: "Sign in required." }, { status: 401 });
  const db = backend(request);
  const [[application], [enrollment]] = await Promise.all([
    rows(db.from("lai_applications").select("status").eq("submitted_by_id", user.id).eq("is_current", true).limit(1)),
    rows(db.from("lai_enrollments").select("id").eq("user_id", user.id).eq("status", "active").eq("is_current",true).limit(1)),
  ]);
  const status = enrollment ? "enrolled" : application?.status ?? "none";
  return Response.json({ status, canEnroll: status === "approved" });
});

