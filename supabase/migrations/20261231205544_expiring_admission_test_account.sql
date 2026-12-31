begin;
create table lai_private.admission_test_accounts(user_id uuid primary key references auth.users(id),created_at timestamptz not null default now(),expires_at timestamptz not null,check(expires_at<=created_at+interval '2 hours'));
revoke all on lai_private.admission_test_accounts from public,anon,authenticated;
alter table lai_private.admission_test_accounts enable row level security;
create function public.lai_admission_test_access() returns boolean language sql stable security definer set search_path='' as $$select public.lai_verified() and exists(select 1 from lai_private.admission_test_accounts where user_id=auth.uid() and expires_at>statement_timestamp())$$;
revoke all on function public.lai_admission_test_access() from public,anon;
grant execute on function public.lai_admission_test_access() to authenticated;
create or replace function public.lai_guard_new_admission() returns trigger language plpgsql security definer set search_path='' as $$begin if auth.role()='authenticated' and not (select applications_open from public.lai_admission_settings where id) and not public.lai_admission_test_access() then raise exception using errcode='55000',message='New applications are temporarily paused during portal testing';end if;return new;end$$;
commit;
