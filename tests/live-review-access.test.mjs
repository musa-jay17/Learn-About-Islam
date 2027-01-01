import test from 'node:test';import assert from 'node:assert/strict';import{readFile}from'node:fs/promises';import{PGlite}from'@electric-sql/pglite';
test('real-record review requires explicit permission, excludes code hashes and blocks changes despite table grants',async()=>{
 const db=new PGlite();try{
 await db.exec(`create role anon;create role authenticated;create schema auth;create schema storage;create schema lai_private;
 create table auth.users(id uuid primary key);insert into auth.users values('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
 create function auth.role() returns text language sql stable as $$select current_setting('role',true)$$;
 create function public.lai_verified() returns boolean language sql stable as $$select current_setting('test.confirmed',true)='true'$$;
 create function public.lai_is_admin() returns boolean language sql stable as $$select false$$;
 grant usage on schema public,auth,storage,lai_private to anon,authenticated;
 create table public.lai_applications(id int,created_at timestamptz default now(),photo_key text,religious_responses text);
 insert into public.lai_applications values(1,now(),'applications/owner/photo.png','{"supportingDocuments":[{"key":"application-documents/owner/support.pdf"}]}');
 create table public.lai_course_content(id int,file_key text);create table public.lai_assignment_submissions(id int,file_key text);
 create table public.lai_payment_codes(id int,code_hash text);insert into public.lai_payment_codes values(1,'PRIVATE-HASH');
 create table public.lai_admission_settings(id boolean,applications_open boolean);insert into public.lai_admission_settings values(true,false);
 create table storage.objects(bucket_id text,name text);alter table storage.objects enable row level security;grant all on storage.objects to authenticated;
 create policy fixture_storage on storage.objects for all to authenticated using(true) with check(true);`);
 for(const n of ['lai_application_official','lai_enrollments','lai_instructors','lai_courses','lai_grades','lai_progress','lai_review_log'])await db.exec(`create table public.${n}(id int);grant all on public.${n} to authenticated;`);
 await db.exec(await readFile(new URL('../supabase/migrations/20261231230318_read_only_dashboard_reviewers.sql',import.meta.url),'utf8'));
 await db.exec(await readFile(new URL('../supabase/migrations/20270101002339_real_records_read_only_review.sql',import.meta.url),'utf8'));
 await db.exec(`insert into lai_private.dashboard_reviewers(user_id,live_records) values('00000000-0000-4000-8000-000000000001',false);select set_config('test.uid','00000000-0000-4000-8000-000000000001',false);select set_config('test.confirmed','true',false);set role authenticated;`);
 await assert.rejects(db.query('select public.lai_dashboard_review_snapshot()'),{code:'42501'});
 await db.exec('reset role;update lai_private.dashboard_reviewers set live_records=true;set role authenticated');
 const s=(await db.query('select public.lai_dashboard_review_snapshot() s')).rows[0].s;assert.equal(s.applications.length,1);assert.equal(s.admissionSettings.applications_open,false);assert.equal('code_hash' in s.payments[0],false);
 assert.equal((await db.query("select public.lai_review_file_allowed('applications/owner/photo.png') ok")).rows[0].ok,true);
 assert.equal((await db.query("select public.lai_review_file_allowed('application-documents/owner/support.pdf') ok")).rows[0].ok,true);
 assert.equal((await db.query("select public.lai_review_file_allowed('unlinked/private.pdf') ok")).rows[0].ok,false);
 await assert.rejects(db.exec('insert into public.lai_progress values(1)'),{code:'42501'});
 await assert.rejects(db.exec("insert into storage.objects values('lai-private','new.pdf')"),{code:'42501'});
 await db.exec('reset role;insert into public.lai_progress values(2);set role authenticated');
 await assert.rejects(db.exec('update public.lai_progress set id=3'),{code:'42501'});await assert.rejects(db.exec('delete from public.lai_progress'),{code:'42501'});
 await db.exec("select set_config('test.confirmed','false',false)");await assert.rejects(db.query('select public.lai_dashboard_review_snapshot()'),{code:'42501'});
 await db.exec("select set_config('test.confirmed','true',false);select set_config('test.uid','00000000-0000-4000-8000-000000000002',false)");await assert.rejects(db.query('select public.lai_dashboard_review_snapshot()'),{code:'42501'});
 await db.exec('insert into public.lai_progress values(4)');
 await db.exec("reset role;update lai_private.dashboard_reviewers set revoked_at=now();select set_config('test.uid','00000000-0000-4000-8000-000000000001',false);set role authenticated");await assert.rejects(db.query('select public.lai_dashboard_review_snapshot()'),{code:'42501'});
 await db.exec('reset role;set role anon');await assert.rejects(db.query('select public.lai_dashboard_review_snapshot()'),{code:'42501'});
 }finally{await db.close()}
});
