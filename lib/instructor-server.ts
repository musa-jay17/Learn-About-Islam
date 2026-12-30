import { backend, rows } from "./backend";
import { verifySupabaseRequest } from "./supabase-server";
export async function verifyInstructor(request: Request) {
  const user = await verifySupabaseRequest(request);
  if (!user) return null;
  const [record] = await rows(backend(request).from("lai_instructors").select("*").eq("email", user.email.toLowerCase()).eq("status", "active").limit(1));
  if (!record) return null;
  const programs = JSON.parse(record.programs) as string[];
  return { user, record, programs };
}

