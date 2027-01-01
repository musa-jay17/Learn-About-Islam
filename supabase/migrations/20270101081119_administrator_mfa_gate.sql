begin;
create table lai_private.security_settings(id boolean primary key default true check(id),admin_mfa_required boolean not null default false,enabled_at timestamptz);
insert into lai_private.security_settings(id) values(true);
alter table lai_private.security_settings enable row level security;
revoke all on lai_private.security_settings from public,anon,authenticated;

create or replace function public.lai_is_admin() returns boolean language sql stable security definer set search_path='' as $$
 select public.lai_verified() and exists(select 1 from public.lai_admins where user_id=auth.uid())
 and (not coalesce((select admin_mfa_required from lai_private.security_settings where id),true) or coalesce(auth.jwt()->>'aal','aal1')='aal2');
$$;

create function public.lai_admin_mfa_status() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('isAdministrator',public.lai_verified() and exists(select 1 from public.lai_admins where user_id=auth.uid()),
 'mfaRequired',coalesce((select admin_mfa_required from lai_private.security_settings where id),true),
 'assuranceLevel',coalesce(auth.jwt()->>'aal','aal1'),'isAdmin',public.lai_is_admin());
$$;
revoke all on function public.lai_admin_mfa_status() from public,anon;
grant execute on function public.lai_admin_mfa_status() to authenticated;

create function public.lai_enable_admin_mfa() returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not public.lai_verified() or not exists(select 1 from public.lai_admins where user_id=auth.uid()) or coalesce(auth.jwt()->>'aal','aal1')<>'aal2' then raise insufficient_privilege using message='Verify your administrator authenticator before enabling MFA';end if;
 update lai_private.security_settings set admin_mfa_required=true,enabled_at=coalesce(enabled_at,now()) where id;
 if not found then raise exception 'Security configuration is missing';end if;
 return true;
end$$;
revoke all on function public.lai_enable_admin_mfa() from public,anon;
grant execute on function public.lai_enable_admin_mfa() to authenticated;
commit;
