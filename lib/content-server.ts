import { api, ApiError, backend, MAX_MATERIAL_BYTES, PRIVATE_BUCKET, rows } from "./backend";
import { programs as catalog } from "./programs";
import { readProgramme } from "./lms-input.mjs";

export async function uploadPrivate(request: Request, key: string, file: File) {
  const { error } = await backend(request).storage.from(PRIVATE_BUCKET).upload(key, file, { contentType: file.type || "application/octet-stream", upsert: false });
  if (error) throw new ApiError(503, "The file could not be uploaded. Please try again.");
}
export async function removePrivate(request: Request, key: string) {
  const { error } = await backend(request).storage.from(PRIVATE_BUCKET).remove([key]);
  if (error) throw new Error("File cleanup failed.");
}
export function externalResource(value: string) {
  if (!value) return null;
  try { const url = new URL(value); if (url.protocol === "https:" && !url.username && !url.password) return url.href; } catch {}
  throw new ApiError(400, "Use a valid HTTPS resource link.");
}
export async function publishContent(request: Request, user: { id: string; email: string }, assignedPrograms: string[]) {
  let fileKey: string | null = null;
  try {
    const form = await request.formData();
    const clean = (key: string, max = 500) => String(form.get(key) ?? "").trim().slice(0, max);
    const program = readProgramme(form), course = clean("course", 100), type = clean("type", 20), title = clean("title", 160);
    if (!assignedPrograms.includes(program) || !catalog.find(p => p.title === program)?.courses.includes(course) || !["note", "announcement", "assignment", "video", "audio", "material"].includes(type) || !title) throw new ApiError(400, "Select an assigned programme, valid course, type and title.");
    const externalUrl = externalResource(clean("externalUrl"));
    const due = clean("dueDate", 40), dueDate = due ? new Date(due) : null;
    if (dueDate && !Number.isFinite(dueDate.getTime())) throw new ApiError(400, "Choose a valid due date.");
    const file = form.get("file");
    let fileName: string | null = null, contentType: string | null = null;
    if (file instanceof File && file.size) {
      if (file.size > MAX_MATERIAL_BYTES) throw new ApiError(400, "Files must be 50 MB or smaller. Use an HTTPS link for a larger video or audio lesson.");
      fileName = file.name;
      contentType = file.type || "application/octet-stream";
      fileKey = `lms/${user.id}/${program.replace(/\s/g, "-")}/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      await uploadPrivate(request, fileKey, file);
    }
    if (!fileKey && !externalUrl && type !== "announcement") throw new ApiError(400, "Upload a file or add a resource link.");
    const [item] = await rows(backend(request).from("lai_course_content").insert({ program, course, type, title, description: clean("description", 2000), file_key: fileKey, file_name: fileName, content_type: contentType, external_url: externalUrl, due_date: dueDate?.toISOString() ?? null, created_by_email: user.email.toLowerCase() }).select());
    return Response.json({ item }, { status: 201 });
  } catch (error) {
    if (fileKey) await removePrivate(request, fileKey).catch(() => undefined);
    throw error;
  }
}
export async function publishGrade(request: Request, assignedPrograms: string[]) {
  const body = await request.json() as { email?: unknown; course?: unknown; assessment?: unknown; score?: unknown; maxScore?: unknown; feedback?: unknown } | null;
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ApiError(400, "Enter a student email, assessment and valid whole-number scores.");
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : "", assessment=typeof body.assessment==='string'?body.assessment.trim():"", score = body.score, maxScore = body.maxScore, db = backend(request);
  if (!email || !assessment || typeof score!=='number' || typeof maxScore!=='number' || !Number.isSafeInteger(score) || !Number.isSafeInteger(maxScore) || maxScore < 1 || maxScore>2147483647 || score < 0 || score > maxScore || (body.feedback!=null&&typeof body.feedback!=='string')) throw new ApiError(400, "Enter a student email, assessment and valid whole-number scores.");
  const [enrollment] = await rows(db.from("lai_enrollments").select("*").eq("email", email).eq("status", "active").eq("is_current",true).limit(1));
  if (!enrollment || !assignedPrograms.includes(enrollment.program)) throw new ApiError(404, "No active student enrollment in your assigned programmes matches that email.");
  const course = typeof body.course==='string'?body.course.trim():"";
  if (!catalog.find(p => p.title === enrollment.program)?.courses.includes(course)) throw new ApiError(400, "Choose a course in the student's programme.");
  const [grade] = await rows(db.from("lai_grades").insert({ enrollment_id: enrollment.id, course, assessment: assessment.slice(0, 160), score, max_score: maxScore, feedback: typeof body.feedback==='string'?body.feedback.trim().slice(0, 1000):"" }).select());
  return Response.json({ grade }, { status: 201 });
}
