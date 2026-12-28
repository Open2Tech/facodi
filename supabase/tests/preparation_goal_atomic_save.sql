-- Isolated PostgreSQL only; the fixture creates synthetic users/roles.
begin;
insert into auth.users(id,email,aud,role) values
 ('00000000-0000-4000-8000-000000000011','prepare-a@example.invalid','authenticated','authenticated'),
 ('00000000-0000-4000-8000-000000000012','prepare-b@example.invalid','authenticated','authenticated');
do $$ begin
  if has_function_privilege('anon','facodi.save_preparation_goal_v1(uuid,text,text,integer,text,text[],text,date)','execute')
     or has_function_privilege('service_role','facodi.save_preparation_goal_v1(uuid,text,text,integer,text,text[],text,date)','execute')
     or not has_function_privilege('authenticated','facodi.save_preparation_goal_v1(uuid,text,text,integer,text,text[],text,date)','execute')
     or has_table_privilege('anon','facodi.preparation_goals','select') then
    raise exception 'Unexpected preparation privileges';
  end if;
  if (select prosecdef from pg_proc where oid='facodi.save_preparation_goal_v1(uuid,text,text,integer,text,text[],text,date)'::regprocedure) then
    raise exception 'RPC must run as invoker';
  end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000011',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000011","role":"authenticated","is_anonymous":false}',true);
do $$
declare a facodi.preparation_goals; b facodi.preparation_goals; c facodi.preparation_goals;
begin
  select * into strict a from facodi.save_preparation_goal_v1('00000000-0000-4000-8000-000000000011','enem','ENEM',300,'starting',array['math'],'ensino-medio-brasil','2027-11-14');
  select * into strict b from facodi.save_preparation_goal_v1('00000000-0000-4000-8000-000000000011','custom','Updated',120,'developing',array[]::text[]);
  if a.id is distinct from b.id or b.target_slug is not null or b.target_date is not null
     or b.weekly_minutes <> 120 or b.user_id <> '00000000-0000-4000-8000-000000000011'::uuid then
     raise exception 'Save not atomic/idempotent or nullable arguments not cleared';
  end if;
  if (select count(*) from facodi.preparation_goals where status='active') <> 1 then raise exception 'Active duplicate'; end if;
  begin
    perform facodi.save_preparation_goal_v1('00000000-0000-4000-8000-000000000011','custom','Invalid',10,'starting',array[]::text[]);
    raise exception 'Invalid goal accepted';
  exception when check_violation then null;
  end;
  if (select weekly_minutes from facodi.preparation_goals where id=b.id) <> 120 then raise exception 'Invalid save changed goal'; end if;
  update facodi.preparation_goals set status='archived' where id=b.id;
  select * into strict c from facodi.save_preparation_goal_v1('00000000-0000-4000-8000-000000000011','custom','New active',90,'starting',array[]::text[]);
  if c.id=a.id or (select count(*) from facodi.preparation_goals where status='archived') <> 1 then raise exception 'Archive lost'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000012',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000012","role":"authenticated","app_metadata":{"role":"editor"}}',true);
do $$ begin
  if exists(select 1 from facodi.preparation_goals) then raise exception 'Other user/editor read private goals'; end if;
  begin
    perform facodi.save_preparation_goal_v1('00000000-0000-4000-8000-000000000011','custom','Forbidden',60,'starting',array[]::text[]);
    raise exception 'Other user/editor updated goal';
  exception when insufficient_privilege then null;
  end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000011',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000011","role":"authenticated","is_anonymous":true}',true);
do $$ begin
  if exists(select 1 from facodi.preparation_goals) then raise exception 'Anonymous-auth can read goals'; end if;
  begin
    perform facodi.save_preparation_goal_v1('00000000-0000-4000-8000-000000000011','custom','Forbidden',60,'starting',array[]::text[]);
    raise exception 'Anonymous-auth updated goal';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
do $$ begin
  if (select count(*) from facodi.preparation_goals) <> 2 then raise exception 'Unexpected rows'; end if;
end $$;
rollback;
