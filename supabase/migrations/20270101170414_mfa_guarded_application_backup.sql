begin;
create function public.lai_export_application_backup() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare tables_json jsonb:='{}'; rows_json jsonb; t record;
begin
 if not public.lai_is_admin() or coalesce(auth.jwt()->>'aal','aal1')<>'aal2' then raise insufficient_privilege using message='Verified administrator MFA required for backups';end if;
 for t in select schemaname,tablename from pg_catalog.pg_tables where (schemaname='public' and left(tablename,4)='lai_') or (schemaname='lai_private' and tablename in('admission_test_accounts','dashboard_reviewers','security_settings')) order by schemaname,tablename loop
  execute format('select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),''[]''::jsonb) from %I.%I r',t.schemaname,t.tablename) into rows_json;
  tables_json:=tables_json||jsonb_build_object(t.schemaname||'.'||t.tablename,rows_json);
 end loop;
 return jsonb_build_object('kind','lai-application-backup','version',1,'createdAt',now(),'project','fbwpcwqezdyjeysjvrdl','authRecoveryIncluded',false,'tables',tables_json,
 'authIdentities',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'email',email,'email_confirmed_at',email_confirmed_at,'is_anonymous',is_anonymous) order by id),'[]'::jsonb) from auth.users),
 'storage',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'bucket_id',bucket_id,'name',name,'owner_id',owner_id,'metadata',metadata) order by name),'[]'::jsonb) from storage.objects where bucket_id='lai-private'),
 'sequences',(select coalesce(jsonb_agg(to_jsonb(s) order by sequencename),'[]'::jsonb) from (select schemaname,sequencename,last_value,start_value from pg_catalog.pg_sequences where schemaname='public' and left(sequencename,4)='lai_') s));
end$$;
revoke all on function public.lai_export_application_backup() from public,anon;
grant execute on function public.lai_export_application_backup() to authenticated;
commit;
