begin;
alter policy lai_application_document_upload on storage.objects with check(bucket_id='lai-private' and public.lai_verified() and split_part(name,'/',1)='application-documents' and split_part(name,'/',2)=auth.uid()::text and owner_id=auth.uid()::text and coalesce(metadata->>'size',metadata->>'contentLength')::bigint between 1 and 5242880 and metadata->>'mimetype' in ('application/pdf','image/jpeg','image/png','image/webp'));
commit;
