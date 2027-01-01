import { api, ApiError, backend, rows } from '../../../../lib/backend';
import { isAdmin, verifySupabaseRequest } from '../../../../lib/supabase-server';

export const GET = api(async (request: Request) => {
  if (!isAdmin(await verifySupabaseRequest(request))) throw new ApiError(403, 'Administrator access required.');
  const db = backend(request);
  const enrollments = await rows(db.from('lai_enrollments').select('id,email').eq('is_current', true).eq('status', 'active'));
  if (!enrollments.length) return Response.json({ submissions: [] });
  const [submissions, content] = await Promise.all([
    rows(db.from('lai_assignment_submissions').select('*').in('enrollment_id', enrollments.map(e => e.id)).order('submitted_at', { ascending: false }).limit(250)),
    rows(db.from('lai_course_content').select('id,title')),
  ]);
  return Response.json({ submissions: submissions.map(s => ({ ...s, email: enrollments.find(e => e.id === s.enrollmentId)?.email, assignment: content.find(c => c.id === s.contentId)?.title })) });
});
