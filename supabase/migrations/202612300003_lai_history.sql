-- Preserve historical applications/enrolments after an explicitly approved identity relink.
begin;
alter table public.lai_applications add column is_current boolean not null default true;
alter table public.lai_applications add column superseded_by bigint references public.lai_applications(id);
alter table public.lai_applications drop constraint lai_applications_submitted_by_id_key;
drop index public.lai_application_email_unique;
create unique index lai_current_application_user on public.lai_applications(submitted_by_id) where is_current;
create unique index lai_current_application_email on public.lai_applications(lower(submitted_by_email)) where is_current and submitted_by_email is not null;
alter table public.lai_enrollments add column is_current boolean not null default true;
alter table public.lai_enrollments drop constraint lai_enrollments_user_id_key;
create unique index lai_current_enrollment_user on public.lai_enrollments(user_id) where is_current;
create or replace function public.lai_can_read_program(p_program text) returns boolean language sql stable security definer set search_path='' as $$
 select public.lai_verified() and (public.lai_is_admin() or public.lai_can_teach(p_program) or exists(select 1 from public.lai_enrollments e join public.lai_applications a on a.id=e.application_id where e.user_id=(select auth.uid()) and e.program=p_program and e.status='active' and a.status='approved' and a.is_current and e.is_current));
$$;
create or replace function public.lai_can_read_enrollment(p_id bigint) returns boolean language sql stable security definer set search_path='' as $$
 select public.lai_verified() and (public.lai_is_admin() or exists(select 1 from public.lai_enrollments e join public.lai_applications a on a.id=e.application_id where e.id=p_id and e.status='active' and a.status='approved' and a.is_current and e.is_current and (e.user_id=(select auth.uid()) or public.lai_can_teach(e.program))));
$$;
create or replace function public.lai_can_grade(p_id bigint,p_course text) returns boolean language sql stable security definer set search_path='' as $$
 select public.lai_verified() and exists(select 1 from public.lai_enrollments e join public.lai_applications a on a.id=e.application_id join public.lai_courses c on c.program=e.program and c.course=p_course where e.id=p_id and e.status='active' and a.status='approved' and a.is_current and e.is_current and (public.lai_is_admin() or public.lai_can_teach(e.program)));
$$;
create or replace function public.lai_can_progress(p_enrollment bigint,p_content bigint) returns boolean language sql stable security definer set search_path='' as $$
 select public.lai_verified() and exists(select 1 from public.lai_enrollments e join public.lai_applications a on a.id=e.application_id join public.lai_course_content c on c.program=e.program where e.id=p_enrollment and e.user_id=(select auth.uid()) and e.status='active' and a.status='approved' and a.is_current and e.is_current and c.id=p_content);
$$;
create or replace function public.lai_enroll() returns public.lai_enrollments language plpgsql security definer set search_path='' as $$
declare a public.lai_applications; result public.lai_enrollments;
begin
 if not public.lai_verified() then raise insufficient_privilege; end if;
 select * into a from public.lai_applications where submitted_by_id=auth.uid() and is_current for update;
 if not found or a.status<>'approved' then raise insufficient_privilege using message='Admission approval required'; end if;
 insert into public.lai_enrollments(user_id,email,program,application_id,status) values(auth.uid(),lower(auth.jwt()->>'email'),a.program,a.id,'active')
 on conflict(user_id) where is_current do update set email=excluded.email,program=excluded.program,application_id=excluded.application_id,status='active' returning * into result;
 return result;
end;
$$;
create or replace function public.lai_review_application(p_id bigint,p_status text,p_note text default '') returns public.lai_applications language plpgsql security definer set search_path='' as $$
declare a public.lai_applications; previous text;
begin
 if not public.lai_is_admin() then raise insufficient_privilege; end if;
 if p_status not in ('approved','amendment_requested','rejected') or (p_status='amendment_requested' and length(trim(coalesce(p_note,'')))=0) then raise invalid_parameter_value; end if;
 select * into a from public.lai_applications where id=p_id for update;
 if not found then raise invalid_parameter_value using message='Application not found'; end if;
 if not a.is_current then raise invalid_parameter_value using message='Historical application cannot be reviewed as current'; end if;
 previous:=a.status;
 update public.lai_applications set status=p_status,amendment_note=case when p_status='amendment_requested' then left(trim(p_note),1000) else '' end where id=p_id returning * into a;
 if p_status='approved' then
  if a.submitted_by_id is null or a.submitted_by_email is null then raise invalid_parameter_value using message='Application identity is missing'; end if;
  insert into public.lai_enrollments(user_id,email,program,application_id,status) values(a.submitted_by_id,lower(a.submitted_by_email),a.program,a.id,'active')
  on conflict(user_id) where is_current do update set email=excluded.email,program=excluded.program,application_id=excluded.application_id,status='active';
 else
  update public.lai_enrollments set status='inactive' where application_id=a.id;
 end if;
 insert into public.lai_review_log(application_id,actor_id,previous_status,status,note) values(a.id,auth.uid(),previous,a.status,a.amendment_note);
 return a;
end;
$$;
create or replace function public.lai_submit_application(p_record jsonb) returns public.lai_applications language plpgsql security definer set search_path='' as $$
declare incoming public.lai_applications; existing public.lai_applications; result public.lai_applications;
begin
 if not public.lai_verified() then raise insufficient_privilege; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(auth.uid()::text,0));
 select * into incoming from pg_catalog.jsonb_populate_record(null::public.lai_applications,p_record);
 if incoming.first_name is null or incoming.surname is null or incoming.contact is null or incoming.age is null or incoming.program is null or incoming.photo_key is null then raise invalid_parameter_value; end if;
 if split_part(incoming.photo_key,'/',1)<>'applications' or split_part(incoming.photo_key,'/',2)<>auth.uid()::text or not exists(select 1 from storage.objects where bucket_id='lai-private' and name=incoming.photo_key and owner_id=auth.uid()::text) then raise insufficient_privilege; end if;
 incoming.full_name:=trim(concat_ws(' ',incoming.first_name,nullif(incoming.other_names,''),incoming.surname));
 select * into existing from public.lai_applications where submitted_by_id=auth.uid() and is_current for update;
 if found then
  if existing.status<>'amendment_requested' then raise unique_violation using message='Application already exists'; end if;
  update public.lai_applications set full_name=coalesce(incoming.full_name,''),first_name=coalesce(incoming.first_name,''),other_names=coalesce(incoming.other_names,''),surname=coalesce(incoming.surname,''),mother_name=coalesce(incoming.mother_name,''),father_name=coalesce(incoming.father_name,''),nationality=coalesce(incoming.nationality,''),gender=coalesce(incoming.gender,''),marital_status=coalesce(incoming.marital_status,''),occupation=coalesce(incoming.occupation,''),contact=coalesce(incoming.contact,''),address=coalesce(incoming.address,''),age=incoming.age,program=coalesce(incoming.program,''),islamic_education_level=coalesce(incoming.islamic_education_level,''),islamic_school_type=coalesce(incoming.islamic_school_type,''),islamic_school_name=coalesce(incoming.islamic_school_name,''),english_education_level=coalesce(incoming.english_education_level,''),english_school_name=coalesce(incoming.english_school_name,''),religious_responses=coalesce(incoming.religious_responses,''),photo_key=incoming.photo_key,message=coalesce(incoming.message,''),status='new',amendment_note='' where id=existing.id returning * into result;
 else
  insert into public.lai_applications(full_name,first_name,other_names,surname,mother_name,father_name,nationality,gender,marital_status,occupation,contact,address,age,program,islamic_education_level,islamic_school_type,islamic_school_name,english_education_level,english_school_name,religious_responses,photo_key,message,reference,status,submitted_by_id,submitted_by_email)
  values(coalesce(incoming.full_name,''),coalesce(incoming.first_name,''),coalesce(incoming.other_names,''),coalesce(incoming.surname,''),coalesce(incoming.mother_name,''),coalesce(incoming.father_name,''),coalesce(incoming.nationality,''),coalesce(incoming.gender,''),coalesce(incoming.marital_status,''),coalesce(incoming.occupation,''),coalesce(incoming.contact,''),coalesce(incoming.address,''),incoming.age,coalesce(incoming.program,''),coalesce(incoming.islamic_education_level,''),coalesce(incoming.islamic_school_type,''),coalesce(incoming.islamic_school_name,''),coalesce(incoming.english_education_level,''),coalesce(incoming.english_school_name,''),coalesce(incoming.religious_responses,''),incoming.photo_key,coalesce(incoming.message,''),'LAI-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,16)),'new',auth.uid(),lower(auth.jwt()->>'email')) returning * into result;
 end if;
 return result;
end;
$$;
create or replace function public.lai_import_legacy(p_hash text,p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare counts jsonb;
begin
 if auth.role() is distinct from 'service_role' then raise insufficient_privilege; end if;
 if p_hash !~ '^[0-9a-f]{64}$' then raise invalid_parameter_value; end if;
 perform pg_catalog.pg_advisory_xact_lock(8243216);
 lock table public.lai_applications,public.lai_instructors,public.lai_enrollments,public.lai_course_content,public.lai_grades,public.lai_progress in share row exclusive mode;
 if exists(select 1 from public.lai_import_batches where hash=p_hash) then return jsonb_build_object('imported',true,'skipped',true);end if;
 if exists(select 1 from public.lai_applications) or exists(select 1 from public.lai_instructors) or exists(select 1 from public.lai_enrollments) or exists(select 1 from public.lai_course_content) or exists(select 1 from public.lai_grades) or exists(select 1 from public.lai_progress) then raise unique_violation using message='Destination is not empty; import refused'; end if;
 if jsonb_typeof(p_data->'applications') is distinct from 'array' then raise invalid_parameter_value;end if;
 insert into public.lai_applications(id,reference,full_name,first_name,other_names,surname,mother_name,father_name,nationality,gender,marital_status,occupation,contact,address,age,program,islamic_education_level,islamic_school_type,islamic_school_name,english_education_level,english_school_name,religious_responses,photo_key,message,status,amendment_note,submitted_by_id,submitted_by_email,created_at,is_current,superseded_by) select id,reference,full_name,first_name,other_names,surname,mother_name,father_name,nationality,gender,marital_status,occupation,contact,address,age,program,islamic_education_level,islamic_school_type,islamic_school_name,english_education_level,english_school_name,religious_responses,photo_key,message,status,amendment_note,submitted_by_id,submitted_by_email,created_at,coalesce(is_current,true),superseded_by from pg_catalog.jsonb_populate_recordset(null::public.lai_applications,p_data->'applications');
 perform pg_catalog.setval('public.lai_applications_id_seq'::regclass,coalesce((select max(id) from public.lai_applications),0)+1,false);
 if jsonb_typeof(p_data->'instructors') is distinct from 'array' then raise invalid_parameter_value;end if;
 insert into public.lai_instructors(id,email,full_name,programs,status,created_at) select id,email,full_name,programs,status,created_at from pg_catalog.jsonb_populate_recordset(null::public.lai_instructors,p_data->'instructors');
 perform pg_catalog.setval('public.lai_instructors_id_seq'::regclass,coalesce((select max(id) from public.lai_instructors),0)+1,false);
 if jsonb_typeof(p_data->'enrollments') is distinct from 'array' then raise invalid_parameter_value;end if;
 insert into public.lai_enrollments(id,user_id,email,program,application_id,status,enrolled_at,is_current) select id,user_id,email,program,application_id,status,enrolled_at,coalesce(is_current,true) from pg_catalog.jsonb_populate_recordset(null::public.lai_enrollments,p_data->'enrollments');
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
commit;
