begin;
alter table public.lai_course_content add column archived_at timestamptz;
alter policy lai_content_read on public.lai_course_content using(archived_at is null and public.lai_can_read_program(program));
create or replace function public.lai_can_progress(p_enrollment bigint,p_content bigint) returns boolean language sql stable security definer set search_path='' as $$
 select public.lai_verified() and exists(select 1 from public.lai_enrollments e join public.lai_applications a on a.id=e.application_id join public.lai_course_content c on c.program=e.program where e.id=p_enrollment and e.user_id=(select auth.uid()) and e.status='active' and a.status='approved' and a.is_current and e.is_current and c.id=p_content and c.archived_at is null);
$$;
commit;
