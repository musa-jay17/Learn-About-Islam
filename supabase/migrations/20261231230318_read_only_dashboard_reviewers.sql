begin;
create table lai_private.dashboard_reviewers(user_id uuid primary key references auth.users(id),granted_at timestamptz not null default now(),revoked_at timestamptz);
alter table lai_private.dashboard_reviewers enable row level security;
revoke all on lai_private.dashboard_reviewers from public,anon,authenticated;
create function public.lai_is_dashboard_reviewer() returns boolean language sql stable security definer set search_path='' as $$select public.lai_verified() and exists(select 1 from lai_private.dashboard_reviewers where user_id=auth.uid() and revoked_at is null)$$;
revoke all on function public.lai_is_dashboard_reviewer() from public,anon;
grant execute on function public.lai_is_dashboard_reviewer() to authenticated;
commit;
