import { api, ApiError, backend, rows } from "../../../lib/backend";
import { verifyInstructor } from "../../../lib/instructor-server";
export const GET = api(async (request: Request) => {
 const access=await verifyInstructor(request);
 if(!access)throw new ApiError(403,"Active instructor access required.");
 const db=backend(request);
 const [students,content]=await Promise.all([
  rows(db.from("lai_enrollments").select("*").in("program",access.programs).eq("status","active").eq("is_current",true).order("program").order("email")),
  rows(db.from("lai_course_content").select("*").in("program",access.programs).order("created_at"))
 ]);
 const grades=students.length?await rows(db.from("lai_grades").select("*").in("enrollment_id",students.map(s=>s.id)).order("published_at")):[];
 const submissions=students.length?await rows(db.from("lai_assignment_submissions").select("*").in("enrollment_id",students.map(s=>s.id)).order("submitted_at",{ascending:false})):[];
 return Response.json({submissions:submissions.map(s=>({...s,email:students.find(e=>e.id===s.enrollmentId)?.email,assignment:content.find(c=>c.id===s.contentId)?.title})),instructor:access.record,programs:access.programs,students,content,grades});
});
