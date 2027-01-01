begin;
-- Legacy endpoints are unused by the current LAI application and lack administrator guards.
do $$
declare signature text;
begin
 foreach signature in array array['public.approve_student(uuid)','public.reject_student(uuid)'] loop
  if to_regprocedure(signature) is not null then
   execute format('revoke execute on function %s from public,anon,authenticated',signature);
  end if;
 end loop;
end $$;
commit;
