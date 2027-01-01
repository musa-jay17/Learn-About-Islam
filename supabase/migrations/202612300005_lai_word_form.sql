begin;
-- Restrict the existing generic cleanup policy so submitted attachments use the reference-aware policy below.
alter policy lai_file_cleanup on storage.objects using(
 bucket_id='lai-private' and (public.lai_is_admin() or (public.lai_verified() and owner_id=(select auth.uid())::text
 and split_part(name,'/',1)<>'application-documents'
 and not exists(select 1 from public.lai_applications a where a.photo_key=name)
 and not exists(select 1 from public.lai_course_content c where c.file_key=name)))
);
create table public.lai_application_official (
 application_id bigint primary key references public.lai_applications(id),
 details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
 updated_by uuid not null references auth.users(id), updated_at timestamptz not null default now()
);
alter table public.lai_application_official enable row level security;
revoke all on public.lai_application_official from public,anon,authenticated;
grant select,insert,update on public.lai_application_official to authenticated;
grant all on public.lai_application_official to service_role;
create policy lai_official_read on public.lai_application_official for select to authenticated using(public.lai_is_admin());
create policy lai_official_insert on public.lai_application_official for insert to authenticated with check(public.lai_is_admin() and updated_by=(select auth.uid()));
create policy lai_official_update on public.lai_application_official for update to authenticated using(public.lai_is_admin()) with check(public.lai_is_admin() and updated_by=(select auth.uid()));
create policy lai_application_document_upload on storage.objects for insert to authenticated with check(bucket_id='lai-private' and public.lai_verified() and split_part(name,'/',1)='application-documents' and split_part(name,'/',2)=(select auth.uid())::text and owner_id=(select auth.uid())::text and (metadata->>'size')::bigint between 1 and 5242880 and metadata->>'mimetype' in ('application/pdf','image/jpeg','image/png','image/webp'));
create policy lai_application_document_read on storage.objects for select to authenticated using(bucket_id='lai-private' and split_part(name,'/',1)='application-documents' and public.lai_verified() and (public.lai_is_admin() or (split_part(name,'/',2)=(select auth.uid())::text and owner_id=(select auth.uid())::text)));
create policy lai_application_document_cleanup on storage.objects for delete to authenticated using(bucket_id='lai-private' and split_part(name,'/',1)='application-documents' and public.lai_verified() and split_part(name,'/',2)=(select auth.uid())::text and owner_id=(select auth.uid())::text and not exists(select 1 from public.lai_applications a where a.submitted_by_id=(select auth.uid()) and exists(select 1 from jsonb_array_elements(coalesce(a.religious_responses::jsonb->'supportingDocuments','[]'::jsonb)) d where d->>'key'=name)));
commit;
