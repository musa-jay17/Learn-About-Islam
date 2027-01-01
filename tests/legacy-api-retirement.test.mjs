import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

test('legacy retirement migrations also run on a clean LAI database without legacy objects',async()=>{
 const db=new PGlite();
 try{
  await db.exec('create role anon;create role authenticated;create table public.lai_applications(id int);grant select on public.lai_applications to authenticated;');
  for(const name of ['20261231233815_restrict_legacy_student_decision_functions.sql','20261231234505_retire_legacy_browser_api_permissions.sql'])await db.exec(await readFile(new URL('../supabase/migrations/'+name,import.meta.url),'utf8'));
  await db.exec('set role authenticated;select * from public.lai_applications');
 }finally{await db.close()}
});

test('retired APIs cannot expose or change historical roles and leave current LAI permissions intact',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`create role anon;create role authenticated;
   create table public.user_profiles_2025_11_15_16_09(user_id text,role text);
   insert into public.user_profiles_2025_11_15_16_09 values('historical-student','student');
   create table public.lai_applications(id int);
   grant all on public.user_profiles_2025_11_15_16_09,public.lai_applications to anon,authenticated;`);
  await db.exec(`create function public.approve_student(uuid) returns void language sql security definer as $$select$$;
   create function public.reject_student(uuid) returns void language sql security definer as $$select$$;
   create function public.calculate_gpa_2025_11_15_16_09(uuid) returns int language sql security definer as $$select 4$$;
   create function public.lai_is_admin() returns boolean language sql as $$select false$$;
   grant execute on function public.lai_is_admin() to authenticated;`);
  await db.exec(await readFile(new URL('../supabase/migrations/20261231233815_restrict_legacy_student_decision_functions.sql',import.meta.url),'utf8'));
  await db.exec(await readFile(new URL('../supabase/migrations/20261231234505_retire_legacy_browser_api_permissions.sql',import.meta.url),'utf8'));
  for(const role of ['anon','authenticated']){
   await db.exec('set role '+role);
   await assert.rejects(db.exec("select * from public.user_profiles_2025_11_15_16_09"),{code:'42501'});
   await assert.rejects(db.exec("update public.user_profiles_2025_11_15_16_09 set role='admin'"),{code:'42501'});
   await assert.rejects(db.exec("select public.calculate_gpa_2025_11_15_16_09(null)"),{code:'42501'});
   await assert.rejects(db.exec("select public.approve_student(null)"),{code:'42501'});
   await db.exec('select * from public.lai_applications');
   await db.exec('reset role');
  }
  assert.equal((await db.query('select role from public.user_profiles_2025_11_15_16_09')).rows[0].role,'student');
  assert.deepEqual((await db.query("select proconfig from pg_proc where proname='approve_student'")).rows[0].proconfig,['search_path=public, pg_temp']);
 }finally{await db.close()}
});
