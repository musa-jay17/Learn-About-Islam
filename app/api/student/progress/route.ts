import { api, ApiError, backend, rows, validId } from "../../../../lib/backend";
import { verifySupabaseRequest } from "../../../../lib/supabase-server";
export const PATCH = api(async (request: Request) => {
  const user = await verifySupabaseRequest(request);
  if (!user) return Response.json({ error: "Sign in required." }, { status: 401 });
  const body = await request.json() as { contentId?: number; completed?: boolean };
  if (typeof body.completed !== "boolean") throw new ApiError(400, "Specify whether this material is complete.");
  const contentId = validId(body.contentId), db = backend(request);
  const [enrollment] = await rows(db.from("lai_enrollments").select("*").eq("user_id", user.id).eq("status", "active").eq("is_current",true).limit(1));
  if (!enrollment) throw new ApiError(403, "Active enrollment required.");
  await rows(db.from("lai_progress").upsert({ enrollment_id: enrollment.id, content_id: contentId, completed: body.completed, completed_at: body.completed ? new Date().toISOString() : null }, { onConflict: "enrollment_id,content_id" }));
  return Response.json({ completed: body.completed });
});

