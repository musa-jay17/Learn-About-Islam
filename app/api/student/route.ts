import { api, backend, rows } from "../../../lib/backend";
import { verifySupabaseRequest } from "../../../lib/supabase-server";
export const GET = api(async (request: Request) => {
  const user = await verifySupabaseRequest(request);
  if (!user) return Response.json({ error: "Sign in required." }, { status: 401 });
  const db = backend(request);
  const [[application], [enrollment]] = await Promise.all([
    rows(db.from("lai_applications").select("*").eq("submitted_by_id", user.id).eq("is_current", true).order("created_at", { ascending: false }).limit(1)),
    rows(db.from("lai_enrollments").select("*").eq("user_id", user.id).eq("status", "active").eq("is_current",true).limit(1)),
  ]);
  if (!enrollment) return Response.json({ application: application ?? null, enrollment: null, content: [], grades: [], progress: [] });
  const [content, grades, progress, courseRows, submissions] = await Promise.all([
    rows(db.from("lai_course_content").select("*").eq("program", enrollment.program).order("created_at")),
    rows(db.from("lai_grades").select("*").eq("enrollment_id", enrollment.id).order("published_at")),
    rows(db.from("lai_progress").select("*").eq("enrollment_id", enrollment.id)),
    rows(db.from("lai_courses").select("course").eq("program",enrollment.program).order("course")),
    rows(db.from("lai_assignment_submissions").select("*").eq("enrollment_id",enrollment.id)),
  ]);
  return Response.json({ application: application ?? null, enrollment, content, grades, progress, courses:courseRows.map(r=>r.course), submissions });
});

