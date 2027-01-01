-- Legacy browser access to user_profiles_2025_11_15_16_09 has been retired.
-- These old policies are still planned for unrelated lai-private operations,
-- causing permission-denied errors before the current LAI policies can apply.
-- Retire only their obsolete write grants; preserve files and current policies.
begin;
drop policy if exists "Admins can upload course materials" on storage.objects;
drop policy if exists "Admins can update course materials" on storage.objects;
drop policy if exists "Admins can delete course materials" on storage.objects;
drop policy if exists "admin upload media" on storage.objects;
drop policy if exists "admin delete media" on storage.objects;
commit;
