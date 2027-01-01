begin;
-- Legacy endpoints are unused by the current LAI application and lack administrator guards.
revoke execute on function public.approve_student(uuid) from public,anon,authenticated;
revoke execute on function public.reject_student(uuid) from public,anon,authenticated;
commit;
