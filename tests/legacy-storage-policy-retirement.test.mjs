import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

test('retired legacy Storage policies cannot break current private uploads or restore old writes', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role authenticated;
      create schema storage;
      create table public.user_profiles_2025_11_15_16_09(user_id text, role text);
      create table storage.objects(bucket_id text, name text);
      alter table storage.objects enable row level security;
      grant usage on schema storage to authenticated;
      grant select, insert, update, delete on storage.objects to authenticated;
      create policy lai_file_upload on storage.objects for insert to authenticated
        with check(bucket_id='lai-private' and name like 'lms/test/%');
      create policy lai_file_read on storage.objects for select to authenticated
        using(bucket_id='lai-private' and name like 'lms/test/%');
      create policy lai_reviewer_no_storage_insert on storage.objects as restrictive for insert to authenticated
        with check(coalesce(current_setting('test.reviewer',true),'false')<>'true');
      create policy "Admins can upload course materials" on storage.objects for insert
        with check(bucket_id='course-materials' and exists(select 1 from public.user_profiles_2025_11_15_16_09 where role='admin'));
      create policy "Admins can update course materials" on storage.objects for update
        using(bucket_id='course-materials' and exists(select 1 from public.user_profiles_2025_11_15_16_09 where role='admin'));
      create policy "Admins can delete course materials" on storage.objects for delete
        using(bucket_id='course-materials' and exists(select 1 from public.user_profiles_2025_11_15_16_09 where role='admin'));
      create policy "admin upload media" on storage.objects for insert
        with check(bucket_id='media' and exists(select 1 from public.user_profiles_2025_11_15_16_09 where role='admin'));
      create policy "admin delete media" on storage.objects for delete
        using(bucket_id='media' and exists(select 1 from public.user_profiles_2025_11_15_16_09 where role='admin'));
      set role authenticated;
    `);
    await assert.rejects(db.exec("insert into storage.objects values('lai-private','lms/test/lesson.pdf')"), /permission denied for table user_profiles/);
    await db.exec('reset role');
    const migration = await readFile(new URL('../supabase/migrations/20270101072834_retire_legacy_storage_write_policies.sql', import.meta.url), 'utf8');
    await db.exec(migration);
    await db.exec(migration); // Safe replay when the legacy policies are already absent.
    await db.exec('set role authenticated');
    await db.exec("insert into storage.objects values('lai-private','lms/test/lesson.pdf')");
    assert.equal((await db.query('select count(*)::int as n from storage.objects')).rows[0].n, 1);
    await assert.rejects(db.exec("insert into storage.objects values('lai-private','lms/other/private.pdf')"), /row-level security/);
    await assert.rejects(db.exec("insert into storage.objects values('course-materials','old.pdf')"), /row-level security/);
    await assert.rejects(db.exec("insert into storage.objects values('media','old.png')"), /row-level security/);
    await db.exec("select set_config('test.reviewer','true',false)");
    await assert.rejects(db.exec("insert into storage.objects values('lai-private','lms/test/reviewer.pdf')"), /row-level security/);
    await db.exec('reset role');
    assert.equal((await db.query("select count(*)::int as n from pg_policies where schemaname='storage' and (coalesce(qual,'')||coalesce(with_check,'')) like '%user_profiles_%'")).rows[0].n, 0);
  } finally { await db.close(); }
});
