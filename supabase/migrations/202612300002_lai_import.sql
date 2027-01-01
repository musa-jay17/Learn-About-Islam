-- Service-role-only, atomic, non-overwriting legacy import. Never called by the website.
begin;
create table public.lai_import_batches(hash text primary key check(length(hash)=64), imported_at timestamptz not null default now(), counts jsonb not null);
alter table public.lai_import_batches enable row level security;
revoke all on public.lai_import_batches from anon,authenticated;
grant all on public.lai_import_batches to service_role;
create function public.lai_import_preflight(p_hash text) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.role() is distinct from 'service_role' then raise insufficient_privilege; end if;
 return jsonb_build_object('imported',exists(select 1 from public.lai_import_batches where hash=p_hash),'empty',not(exists(select 1 from public.lai_applications) or exists(select 1 from public.lai_instructors) or exists(select 1 from public.lai_enrollments) or exists(select 1 from public.lai_course_content) or exists(select 1 from public.lai_grades) or exists(select 1 from public.lai_progress)),'storageBytes',coalesce((select sum((metadata->>'size')::bigint) from storage.objects where bucket_id='lai-private'),0));
end;
$$;
create function public.lai_import_legacy(p_hash text,p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare counts jsonb;
begin
 if auth.role() is distinct from 'service_role' then raise insufficient_privilege; end if;
 if p_hash !~ '^[0-9a-f]{64}$' then raise invalid_parameter_value; end if;
 perform pg_catalog.pg_advisory_xact_lock(8243216);
 lock table public.lai_applications,public.lai_instructors,public.lai_enrollments,public.lai_course_content,public.lai_grades,public.lai_progress in share row exclusive mode;
 if exists(select 1 from public.lai_import_batches where hash=p_hash) then return jsonb_build_object('imported',true,'skipped',true);end if;
 if exists(select 1 from public.lai_applications) or exists(select 1 from public.lai_instructors) or exists(select 1 from public.lai_enrollments) or exists(select 1 from public.lai_course_content) or exists(select 1 from public.lai_grades) or exists(select 1 from public.lai_progress) then raise unique_violation using message='Destination is not empty; import refused'; end if;
 if jsonb_typeof(p_data->'applications') is distinct from 'array' then raise invalid_parameter_value;end if;
 insert into public.lai_applications(id,reference,full_name,first_name,other_names,surname,mother_name,father_name,nationality,gender,marital_status,occupation,contact,address,age,program,islamic_education_level,islamic_school_type,islamic_school_name,english_education_level,english_school_name,religious_responses,photo_key,message,status,amendment_note,submitted_by_id,submitted_by_email,created_at) select id,reference,full_name,first_name,other_names,surname,mother_name,father_name,nationality,gender,marital_status,occupation,contact,address,age,program,islamic_education_level,islamic_school_type,islamic_school_name,english_education_level,english_school_name,religious_responses,photo_key,message,status,amendment_note,submitted_by_id,submitted_by_email,created_at from pg_catalog.jsonb_populate_recordset(null::public.lai_applications,p_data->'applications');
 perform pg_catalog.setval('public.lai_applications_id_seq'::regclass,coalesce((select max(id) from public.lai_applications),0)+1,false);
 if jsonb_typeof(p_data->'instructors') is distinct from 'array' then raise invalid_parameter_value;end if;
 insert into public.lai_instructors(id,email,full_name,programs,status,created_at) select id,email,full_name,programs,status,created_at from pg_catalog.jsonb_populate_recordset(null::public.lai_instructors,p_data->'instructors');
 perform pg_catalog.setval('public.lai_instructors_id_seq'::regclass,coalesce((select max(id) from public.lai_instructors),0)+1,false);
 if jsonb_typeof(p_data->'enrollments') is distinct from 'array' then raise invalid_parameter_value;end if;
 insert into public.lai_enrollments(id,user_id,email,program,application_id,status,enrolled_at) select id,user_id,email,program,application_id,status,enrolled_at from pg_catalog.jsonb_populate_recordset(null::public.lai_enrollments,p_data->'enrollments');
 perform pg_catalog.setval('public.lai_enrollments_id_seq'::regclass,coalesce((select max(id) from public.lai_enrollments),0)+1,false);
 if jsonb_typeof(p_data->'course_content') is distinct from 'array' then raise invalid_parameter_value;end if;
 insert into public.lai_course_content(id,program,course,type,title,description,file_key,file_name,content_type,external_url,due_date,created_by_email,created_at) select id,program,course,type,title,description,file_key,file_name,content_type,external_url,due_date,created_by_email,created_at from pg_catalog.jsonb_populate_recordset(null::public.lai_course_content,p_data->'course_content');
 perform pg_catalog.setval('public.lai_course_content_id_seq'::regclass,coalesce((select max(id) from public.lai_course_content),0)+1,false);
 if jsonb_typeof(p_data->'grades') is distinct from 'array' then raise invalid_parameter_value;end if;
 insert into public.lai_grades(id,enrollment_id,course,assessment,score,max_score,feedback,published_at) select id,enrollment_id,course,assessment,score,max_score,feedback,published_at from pg_catalog.jsonb_populate_recordset(null::public.lai_grades,p_data->'grades');
 perform pg_catalog.setval('public.lai_grades_id_seq'::regclass,coalesce((select max(id) from public.lai_grades),0)+1,false);
 if jsonb_typeof(p_data->'progress') is distinct from 'array' then raise invalid_parameter_value;end if;
 insert into public.lai_progress(id,enrollment_id,content_id,completed,completed_at) select id,enrollment_id,content_id,completed,completed_at from pg_catalog.jsonb_populate_recordset(null::public.lai_progress,p_data->'progress');
 perform pg_catalog.setval('public.lai_progress_id_seq'::regclass,coalesce((select max(id) from public.lai_progress),0)+1,false);
 counts:=jsonb_build_object('applications',jsonb_array_length(p_data->'applications'),'instructors',jsonb_array_length(p_data->'instructors'),'enrollments',jsonb_array_length(p_data->'enrollments'),'course_content',jsonb_array_length(p_data->'course_content'),'grades',jsonb_array_length(p_data->'grades'),'progress',jsonb_array_length(p_data->'progress'));
 insert into public.lai_import_batches(hash,counts) values(p_hash,counts);
 return jsonb_build_object('imported',true,'counts',counts);
end;
$$;
revoke all on function public.lai_import_preflight(text),public.lai_import_legacy(text,jsonb) from public,anon,authenticated;
grant execute on function public.lai_import_preflight(text),public.lai_import_legacy(text,jsonb) to service_role;
commit;
