begin;
alter table lai_private.dashboard_reviewers add column live_records boolean not null default false;
create function public.lai_is_read_only_reviewer() returns boolean language sql stable security definer set search_path='' as $$
 select public.lai_verified() and exists(select 1 from lai_private.dashboard_reviewers where user_id=auth.uid() and revoked_at is null and live_records);
$$;
revoke all on function public.lai_is_read_only_reviewer() from public,anon;
grant execute on function public.lai_is_read_only_reviewer() to authenticated;
create function public.lai_dashboard_review_snapshot() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not (public.lai_is_read_only_reviewer() or public.lai_is_admin()) then raise insufficient_privilege;end if;
 return jsonb_build_object(
 'applications',(select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at desc),'[]'::jsonb) from public.lai_applications t),
 'official',(select coalesce(jsonb_agg(to_jsonb(t)),'[]'::jsonb) from public.lai_application_official t),
 'enrollments',(select coalesce(jsonb_agg(to_jsonb(t)),'[]'::jsonb) from public.lai_enrollments t),
 'instructors',(select coalesce(jsonb_agg(to_jsonb(t)),'[]'::jsonb) from public.lai_instructors t),
 'content',(select coalesce(jsonb_agg(to_jsonb(t)),'[]'::jsonb) from public.lai_course_content t),
 'courses',(select coalesce(jsonb_agg(to_jsonb(t)),'[]'::jsonb) from public.lai_courses t),
 'submissions',(select coalesce(jsonb_agg(to_jsonb(t)),'[]'::jsonb) from public.lai_assignment_submissions t),
 'grades',(select coalesce(jsonb_agg(to_jsonb(t)),'[]'::jsonb) from public.lai_grades t),
 'progress',(select coalesce(jsonb_agg(to_jsonb(t)),'[]'::jsonb) from public.lai_progress t),
 'payments',(select coalesce(jsonb_agg(to_jsonb(t)-'code_hash'),'[]'::jsonb) from public.lai_payment_codes t),
 'reviewLog',(select coalesce(jsonb_agg(to_jsonb(t)),'[]'::jsonb) from public.lai_review_log t),
 'admissionSettings',(select to_jsonb(t) from public.lai_admission_settings t limit 1));
end$$;
revoke all on function public.lai_dashboard_review_snapshot() from public,anon;
grant execute on function public.lai_dashboard_review_snapshot() to authenticated;
create function public.lai_review_file_allowed(p_key text) returns boolean language sql stable security definer set search_path='' as $$
 select (public.lai_is_read_only_reviewer() or public.lai_is_admin()) and (
 exists(select 1 from public.lai_applications a where a.photo_key=p_key or exists(select 1 from jsonb_array_elements(coalesce(a.religious_responses::jsonb->'supportingDocuments','[]'::jsonb)) d where d->>'key'=p_key))
 or exists(select 1 from public.lai_course_content c where c.file_key=p_key)
 or exists(select 1 from public.lai_assignment_submissions s where s.file_key=p_key));
$$;
revoke all on function public.lai_review_file_allowed(text) from public,anon;
grant execute on function public.lai_review_file_allowed(text) to authenticated;
create policy lai_review_linked_file_read on storage.objects for select to authenticated using(bucket_id='lai-private' and public.lai_review_file_allowed(name));
create function lai_private.guard_read_only_reviewer() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if auth.role()='authenticated' and public.lai_is_read_only_reviewer() then raise insufficient_privilege using message='Read-only review access cannot change institute records';end if;
 if tg_op='DELETE' then return old;end if;return new;
end$$;
revoke all on function lai_private.guard_read_only_reviewer() from public,anon,authenticated;
do $$declare r record;begin
 for r in select tablename from pg_tables where schemaname='public' and left(tablename,4)='lai_' loop
 execute format('create trigger lai_read_only_reviewer_guard before insert or update or delete on public.%I for each row execute function lai_private.guard_read_only_reviewer()',r.tablename);
 end loop;
end$$;
create policy lai_reviewer_no_storage_insert on storage.objects as restrictive for insert to authenticated with check(not public.lai_is_read_only_reviewer());
create policy lai_reviewer_no_storage_update on storage.objects as restrictive for update to authenticated using(not public.lai_is_read_only_reviewer()) with check(not public.lai_is_read_only_reviewer());
create policy lai_reviewer_no_storage_delete on storage.objects as restrictive for delete to authenticated using(not public.lai_is_read_only_reviewer());
commit;
