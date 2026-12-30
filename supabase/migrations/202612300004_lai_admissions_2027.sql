-- 2027 intake: preserve historical applications and enrolments.
begin;
alter table public.lai_applications drop constraint lai_applications_program_check;
alter table public.lai_applications add constraint lai_applications_program_check check(program in ('Foundation','Year 1','Year 2','Year 3','Year 4','Certificate in Qur’anic Reading and Tajweed','Diploma in Islamic Studies','Certificate in Arabic Language','Diploma in Arabic Language and Linguistics'));
insert into public.lai_courses(program,course) values
('Certificate in Qur’anic Reading and Tajweed','Qirā’ah (Qur’anic Reading)'),
('Certificate in Qur’anic Reading and Tajweed','Kitābah (Arabic Writing)'),
('Certificate in Qur’anic Reading and Tajweed','Qur’an'),
('Certificate in Qur’anic Reading and Tajweed','Tajweed'),
('Certificate in Qur’anic Reading and Tajweed','Imlā’ wa Khaṭṭ (Dictation and Handwriting)'),
('Certificate in Qur’anic Reading and Tajweed','Tarjamah (Translation)'),
('Diploma in Islamic Studies','Qur’an'),
('Diploma in Islamic Studies','Tafseer'),
('Diploma in Islamic Studies','Arabic Language'),
('Diploma in Islamic Studies','Nahw (Arabic Grammar)'),
('Diploma in Islamic Studies','Fiqh (Islamic Jurisprudence)'),
('Diploma in Islamic Studies','Seerah (Prophetic Biography)'),
('Diploma in Islamic Studies','Tawheed (Islamic Monotheism)'),
('Diploma in Islamic Studies','Hadith'),
('Diploma in Islamic Studies','‘Uloom al-Qur’an (Qur’anic Sciences)'),
('Diploma in Islamic Studies','Mustalah al-Hadith (Hadith Terminology)'),
('Diploma in Islamic Studies','Other related Islamic sciences'),
('Certificate in Arabic Language','Qirā’ah (Reading)'),
('Certificate in Arabic Language','Arabic Language'),
('Certificate in Arabic Language','Ta‘beer (Composition and Expression)'),
('Certificate in Arabic Language','Nahw (Grammar)'),
('Certificate in Arabic Language','Muhādathah (Conversational Arabic)'),
('Certificate in Arabic Language','Other foundational Arabic language subjects'),
('Diploma in Arabic Language and Linguistics','Nahw (Grammar)'),
('Diploma in Arabic Language and Linguistics','Sarf (Morphology)'),
('Diploma in Arabic Language and Linguistics','Balāghah (Arabic Rhetoric)'),
('Diploma in Arabic Language and Linguistics','Ta‘beer (Composition and Expression)'),
('Diploma in Arabic Language and Linguistics','Qirā’ah (Reading)'),
('Diploma in Arabic Language and Linguistics','Muhādathah (Conversational Arabic)'),
('Diploma in Arabic Language and Linguistics','Advanced Arabic Language Studies')
on conflict do nothing;
create or replace function public.lai_submit_application(p_record jsonb) returns public.lai_applications language plpgsql security definer set search_path='' as $$
declare incoming public.lai_applications; existing public.lai_applications; result public.lai_applications;
begin
 if not public.lai_verified() then raise insufficient_privilege; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(auth.uid()::text,0));
 select * into incoming from pg_catalog.jsonb_populate_record(null::public.lai_applications,p_record);
 if incoming.first_name is null or incoming.surname is null or incoming.contact is null or incoming.age is null or incoming.program is null or incoming.photo_key is null then raise invalid_parameter_value; end if;
 if split_part(incoming.photo_key,'/',1)<>'applications' or split_part(incoming.photo_key,'/',2)<>auth.uid()::text or not exists(select 1 from storage.objects where bucket_id='lai-private' and name=incoming.photo_key and owner_id=auth.uid()::text) then raise insufficient_privilege; end if;
 if incoming.age < 17 or incoming.age > 100 or incoming.program not in ('Certificate in Qur’anic Reading and Tajweed','Diploma in Islamic Studies','Certificate in Arabic Language','Diploma in Arabic Language and Linguistics') then raise invalid_parameter_value using message='Applicants must be 17 or above and select a 2027 programme'; end if;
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

commit;
