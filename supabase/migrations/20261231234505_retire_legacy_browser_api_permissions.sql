begin;
-- Retained pre-migration records are not part of the current LAI browser API.
do $$
declare r record;
begin
 for r in select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='public' and c.relkind in ('r','v','m','p') and right(c.relname,17)='_2025_11_15_16_09' loop
 execute format('revoke all privileges on table public.%I from public,anon,authenticated',r.relname);
 end loop;
 for r in select p.oid::regprocedure::text signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and (p.proname like '%2025_11_15_16_09' or p.proname in
 ('approve_student','reject_student','is_admin','is_approved_student','handle_new_user','handle_new_user_profile','generate_student_id','fill_application_profile_id')) loop
 execute format('revoke execute on function %s from public,anon,authenticated',r.signature);
 execute format('alter function %s set search_path = public, pg_temp',r.signature);
 end loop;
end $$;
commit;
