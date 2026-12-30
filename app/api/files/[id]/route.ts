import { api, ApiError, backend, PRIVATE_BUCKET, rows, validId } from "../../../../lib/backend";
import { verifySupabaseRequest } from "../../../../lib/supabase-server";
export const GET = api(async (request: Request, context: { params: Promise<{ id: string }> }) => {
  if (!await verifySupabaseRequest(request)) throw new ApiError(401, "Sign in required.");
  const db = backend(request), id = validId((await context.params).id);
  const [item] = await rows(db.from("lai_course_content").select("file_key").eq("id", id).limit(1));
  if (!item?.fileKey) throw new ApiError(404, "File not found.");
  const { data, error } = await db.storage.from(PRIVATE_BUCKET).createSignedUrl(item.fileKey, 60);
  if (error || !data) throw new ApiError(404, "File not found.");
  return Response.json({ url: data.signedUrl, expiresIn: 60 });
});
