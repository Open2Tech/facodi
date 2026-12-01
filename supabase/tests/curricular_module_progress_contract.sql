-- Run ONLY against disposable CI fixture; all identities and writes are synthetic.
begin;
insert into auth.users(id,email,aud,role) values
 (md5('student-a')::uuid,'guide-a@example.invalid','authenticated','authenticated'),
 (md5('student-b')::uuid,'guide-b@example.invalid','authenticated','authenticated');
do $$ begin
  if has_function_privilege('anon','facodi.get_my_curricular_module_progress_v2(text)','EXECUTE')
    or has_function_privilege('anon','facodi.set_my_curricular_module_progress_v2(text,uuid,boolean)','EXECUTE')
    or has_function_privilege('anon','facodi.list_trackable_curricular_modules_v2(text,uuid)','EXECUTE')
    or has_table_privilege('anon','facodi.study_module_progress','SELECT') then
    raise exception 'Anonymous privileges exposed';
  end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub',md5('student-a')::uuid::text,true);
select set_config('request.jwt.claims',jsonb_build_object('sub',md5('student-a')::uuid,'role','authenticated')::text,true);
do $$ begin
  if (select count(*) from facodi.get_my_curricular_module_progress_v2('course-a'))<>1
     or not exists(select 1 from facodi.get_my_curricular_module_progress_v2('course-a') where module_id=md5('eligible')::uuid and status is null and school_year is null)
     or exists(select 1 from facodi.get_my_curricular_module_progress_v2('course-b'))
     or exists(select 1 from facodi.get_my_curricular_module_progress_v2('missing'))
     or (select count(*) from facodi.get_my_curricular_module_progress_v2('ifes'))<>1 then
    raise exception 'Eligibility or legacy scope failed';
  end if;
  perform facodi.set_my_curricular_module_progress_v2('course-a',md5('eligible')::uuid,true);
  perform facodi.set_my_curricular_module_progress_v2('course-a',md5('eligible')::uuid,true);
  if (select count(*) from facodi.study_module_progress)<>1 or not exists(select 1 from facodi.get_my_curricular_module_progress_v2('course-a') where status='completed' and completed_at is not null) then
    raise exception 'Completion or idempotency failed';
  end if;
  begin
    perform facodi.set_my_curricular_module_progress_v2('course-b',md5('eligible')::uuid,true);
    raise exception 'Wrong course accepted';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform facodi.set_my_curricular_module_progress_v2('course-a',md5('unmarked')::uuid,true);
    raise exception 'Unmarked module accepted';
  exception when invalid_parameter_value then null;
  end;
  begin
    insert into facodi.study_module_progress(user_id,module_id,status) values(md5('student-a')::uuid,md5('unmarked')::uuid,'in_progress');
    raise exception 'Direct unmarked write accepted';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into facodi.study_module_progress(user_id,module_id,status) values(md5('student-b')::uuid,md5('eligible')::uuid,'in_progress');
    raise exception 'Cross-owner write accepted';
  exception when insufficient_privilege then null;
  end;
end $$;
select set_config('request.jwt.claim.sub',md5('student-b')::uuid::text,true);
select set_config('request.jwt.claims',jsonb_build_object('sub',md5('student-b')::uuid,'role','authenticated')::text,true);
do $$ begin
  if exists(select 1 from facodi.study_module_progress) or exists(select 1 from facodi.get_my_curricular_module_progress_v2('course-a') where status is not null) then raise exception 'Cross-owner read'; end if;
  update facodi.study_module_progress set status='in_progress',completed_at=null where module_id=md5('eligible')::uuid;
  if found then raise exception 'Cross-owner update'; end if;
  delete from facodi.study_module_progress where module_id=md5('eligible')::uuid;
  if found then raise exception 'Cross-owner delete'; end if;
  perform facodi.set_my_curricular_module_progress_v2('course-a',md5('eligible')::uuid,true);
end $$;
select set_config('request.jwt.claim.sub',md5('student-a')::uuid::text,true);
select set_config('request.jwt.claims',jsonb_build_object('sub',md5('student-a')::uuid,'role','authenticated')::text,true);
do $$ begin
  perform facodi.set_my_curricular_module_progress_v2('course-a',md5('eligible')::uuid,false);
  if not exists(select 1 from facodi.get_my_curricular_module_progress_v2('course-a') where status='in_progress' and completed_at is null) then raise exception 'Reopen failed'; end if;
  perform facodi.set_my_curricular_module_progress_v2('ifes',md5('legacy')::uuid,true);
  if not exists(select 1 from facodi.get_my_curricular_module_progress_v2('ifes') where status='completed') then raise exception 'Legacy tracking failed'; end if;
end $$;
select set_config('request.jwt.claim.sub',md5('student-b')::uuid::text,true);
select set_config('request.jwt.claims',jsonb_build_object('sub',md5('student-b')::uuid,'role','authenticated')::text,true);
do $$ begin
  if not exists(select 1 from facodi.get_my_curricular_module_progress_v2('course-a') where status='completed') then raise exception 'Reopening affected another student'; end if;
end $$;
select set_config('request.jwt.claims',jsonb_build_object('sub',md5('student-b')::uuid,'role','authenticated','is_anonymous',true)::text,true);
do $$ begin
  if exists(select 1 from facodi.get_my_curricular_module_progress_v2('course-a')) then raise exception 'Anonymous session admitted'; end if;
  begin
    perform facodi.set_my_curricular_module_progress_v2('course-a',md5('eligible')::uuid,true);
    raise exception 'Anonymous session write admitted';
  exception when invalid_authorization_specification then null;
  end;
end $$;
reset role;
rollback;
