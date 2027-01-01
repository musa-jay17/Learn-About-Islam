import {api,ApiError,backend,rows} from '../../../../lib/backend';
import {isAdmin,verifySupabaseRequest} from '../../../../lib/supabase-server';
export const GET=api(async(request:Request)=>{
 if(!isAdmin(await verifySupabaseRequest(request)))throw new ApiError(403,'Administrator access required.');
 const db=backend(request);
 const [enrollments,instructors,content,settings]=await Promise.all([
  rows(db.from('lai_enrollments').select('id').eq('is_current',true).eq('status','active')),
  rows(db.from('lai_instructors').select('id').eq('status','active')),
  rows(db.from('lai_course_content').select('id')),
  rows(db.from('lai_admission_settings').select('applications_open').eq('id',true))
 ]);
 const submissions=enrollments.length?await rows(db.from('lai_assignment_submissions').select('id').in('enrollment_id',enrollments.map(e=>e.id))):[];
 return Response.json({enrolled:enrollments.length,instructors:instructors.length,content:content.length,submissions:submissions.length,applicationsOpen:settings[0]?.applicationsOpen===true});
});
