begin;
create schema if not exists lai_private;
revoke all on schema lai_private from public,anon;
grant usage on schema lai_private to authenticated;
create table public.lai_payment_codes(
 id uuid primary key default gen_random_uuid(),code_hash text not null unique check(length(code_hash)=64),
 applicant_email text not null check(applicant_email=lower(trim(applicant_email))),
 payment_reference text not null unique check(length(trim(payment_reference)) between 3 and 180),
 amount numeric(10,2) not null check(amount=1000),currency text not null default 'NLe' check(currency='NLe'),
 issued_by uuid not null references auth.users(id),issued_at timestamptz not null default now(),
 redeemed_by uuid references auth.users(id),redeemed_at timestamptz,revoked_at timestamptz,
 check((redeemed_by is null)=(redeemed_at is null))
);
create index lai_payment_codes_owner on public.lai_payment_codes(redeemed_by);
alter table public.lai_payment_codes enable row level security;
revoke all on public.lai_payment_codes from public,anon,authenticated;
grant select(id,applicant_email,payment_reference,amount,currency,issued_by,issued_at,redeemed_by,redeemed_at,revoked_at) on public.lai_payment_codes to authenticated;
grant insert(code_hash,applicant_email,payment_reference,amount,issued_by) on public.lai_payment_codes to authenticated;
grant update(revoked_at) on public.lai_payment_codes to authenticated;
create policy lai_payment_admin_read on public.lai_payment_codes for select to authenticated using(public.lai_is_admin());
create policy lai_payment_admin_issue on public.lai_payment_codes for insert to authenticated with check(public.lai_is_admin() and issued_by=auth.uid());
create policy lai_payment_admin_revoke on public.lai_payment_codes for update to authenticated using(public.lai_is_admin()) with check(public.lai_is_admin());
-- The private helper is intentionally privileged: applicants must never read hashes,
-- choose redeemed_by, or mark a code paid. Only a verified matching account can redeem.
create function lai_private.has_application_access() returns boolean language sql stable security definer set search_path='' as $$
 select public.lai_verified() and (exists(select 1 from public.lai_applications where submitted_by_id=auth.uid() and is_current)
 or exists(select 1 from public.lai_payment_codes where redeemed_by=auth.uid() and revoked_at is null));
$$;
create function lai_private.redeem_application_code(p_code text) returns boolean language plpgsql security definer set search_path='' as $$
declare payment public.lai_payment_codes;
begin
 if not public.lai_verified() or auth.uid() is null then raise insufficient_privilege;end if;
 if p_code is null or length(p_code)>80 then raise invalid_parameter_value;end if;
 select * into payment from public.lai_payment_codes where code_hash=encode(sha256(convert_to(upper(regexp_replace(p_code,'[^a-zA-Z0-9]','','g')),'UTF8')),'hex') for update;
 if not found or payment.revoked_at is not null or payment.applicant_email<>lower(auth.jwt()->>'email') or (payment.redeemed_by is not null and payment.redeemed_by<>auth.uid()) then raise exception using errcode='22023',message='Invalid or unavailable payment code';end if;
 if payment.redeemed_by is null then update public.lai_payment_codes set redeemed_by=auth.uid(),redeemed_at=now() where id=payment.id;end if;
 return true;
end$$;
revoke all on function lai_private.has_application_access(),lai_private.redeem_application_code(text) from public,anon,authenticated;
grant execute on function lai_private.has_application_access(),lai_private.redeem_application_code(text) to authenticated;
create function public.lai_has_application_access() returns boolean language sql stable security invoker set search_path='' as $$select lai_private.has_application_access()$$;
create function public.lai_redeem_application_code(p_code text) returns boolean language sql security invoker set search_path='' as $$select lai_private.redeem_application_code(p_code)$$;
revoke all on function public.lai_has_application_access(),public.lai_redeem_application_code(text) from public,anon,authenticated;
grant execute on function public.lai_has_application_access(),public.lai_redeem_application_code(text) to authenticated;
create function lai_private.guard_paid_application() returns trigger language plpgsql security definer set search_path='' as $$begin
 if auth.role()='authenticated' and not lai_private.has_application_access() then raise insufficient_privilege using message='Redeem a payment code before applying';end if;return new;end$$;
revoke all on function lai_private.guard_paid_application() from public,anon,authenticated;
create trigger lai_new_application_payment before insert on public.lai_applications for each row execute function lai_private.guard_paid_application();
commit;
