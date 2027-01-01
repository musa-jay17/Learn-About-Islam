import { api, ApiError, backend, rows, validId } from "../../../../lib/backend";
import { isAdmin, verifySupabaseRequest } from "../../../../lib/supabase-server";
export const PATCH = api(async (request: Request, context: { params: Promise<{ id: string }> }) => {
  if (!isAdmin(await verifySupabaseRequest(request))) throw new ApiError(403, "Administrator access required.");
  const id = validId((await context.params).id), body = await request.json() as { status?: string; amendmentNote?: string };
  if (!["approved", "amendment_requested", "rejected"].includes(body.status ?? "")) throw new ApiError(400, "Invalid review action.");
  const note = body.status === "amendment_requested" ? (body.amendmentNote ?? "").trim().slice(0, 1000) : "";
  if (body.status === "amendment_requested" && !note) throw new ApiError(400, "Explain the amendment needed.");
  const [application] = await rows(backend(request).rpc("lai_review_application", { p_id: id, p_status: body.status, p_note: note }));
  return Response.json({ status: application.status, amendmentNote: application.amendmentNote });
});

