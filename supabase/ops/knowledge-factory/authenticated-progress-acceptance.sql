-- Run only on an isolated clone or authorized operational verification.
-- Synthetic fixtures are always rolled back; no email or external actions.
do $test$
declare
 a uuid:='d1278d2c-7d4d-4c20-b1d5-552f01f00101'; b uuid:='d1278d2c-7d4d-4c20-b1d5-552f01f00102';
 m uuid:='40d67afb-8681-444f-83fc-d729aa8f0701'; e uuid:='c45c19ba-53ba-46c0-a4dc-6a89f480b183';
 pl uuid:='277b6e10-ed64-39c3-5529-8238a8e5f612'; v uuid:='5c33385e-c65a-4d1a-b967-9e49624b7e72';
 im uuid:='0ffdbe4e-323b-0db8-35d4-48f5e77aad7e';
 n integer; passed integer:=0;
begin
 if exists(select 1 from auth.users where id in(a,b)) then raise exception 'Fixture collision'; end if;
 begin
 insert into auth.users(id,email,aud,role,raw_user_meta_data,raw_app_meta_data)
 values (a,'kf-progress-fixture-a@example.invalid','authenticated','authenticated','{}','{}'),(b,'kf-progress-fixture-b@example.invalid','authenticated','authenticated','{}','{}');
 execute 'set local role authenticated';
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);
 perform facodi.set_my_community_progress_v1(m,null);
 select count(*) into n from facodi.get_my_community_progress_v1(array[m,e]) where status='in_progress';
 if n<>2 then raise exception 'Community start did not reach both editions: %',n;end if;passed:=passed+1;
 perform facodi.set_my_community_progress_v1(m,true);
 select count(*) into n from facodi.get_my_community_progress_v1(array[m,e]) where status='completed' and completed_at is not null;
 if n<>2 then raise exception 'Community completion parity failed: %',n;end if;passed:=passed+1;
 perform facodi.set_my_community_progress_v1(e,null);
 if (select count(*) from facodi.get_my_community_progress_v1(array[m,e]) where status='completed')<>2 then raise exception 'Reopen regressed completion';end if;passed:=passed+1;
 perform facodi.set_my_community_progress_v1(e,false);
 if (select count(*) from facodi.get_my_community_progress_v1(array[m,e]) where status='in_progress' and completed_at is null)<>2 then raise exception 'Unmark parity failed';end if;passed:=passed+1;
 insert into facodi.editorial_playlist_progress(user_id,playlist_id,video_id,completed_at) values(a,pl,v,now());
 if not exists(select 1 from facodi.get_my_editorial_playlist_progress_v1('facodi-playlist-git-fundamentos-colaboracao') where completed_items=1 and total_items>=1) then raise exception 'Editorial aggregation failed';end if;passed:=passed+1;
 insert into facodi.study_module_progress(user_id,module_id,status,completed_at) values(a,im,'completed',now());
 if not exists(select 1 from facodi.get_my_course_study_progress_v1('IFES-CAR-ADM-INT-2026') where completed_modules=1 and total_modules>=1) then raise exception 'Course aggregation failed';end if;passed:=passed+1;
 perform set_config('request.jwt.claim.sub',b::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'role','authenticated')::text,true);
 if exists(select 1 from facodi.get_my_community_progress_v1(array[m,e])) or exists(select 1 from facodi.study_module_progress where user_id=a) or exists(select 1 from facodi.editorial_playlist_progress where user_id=a) then raise exception 'Cross-user read exposed';end if;passed:=passed+1;
 if not exists(select 1 from facodi.get_my_editorial_playlist_progress_v1('facodi-playlist-git-fundamentos-colaboracao') where completed_items=0) or not exists(select 1 from facodi.get_my_course_study_progress_v1('IFES-CAR-ADM-INT-2026') where completed_modules=0) then raise exception 'Cross-user aggregate exposed';end if;passed:=passed+1;
 begin
 insert into facodi.study_module_progress(user_id,module_id,status) values(a,m,'in_progress');
 raise exception 'Cross-user insert unexpectedly allowed';
 exception when insufficient_privilege then null;
 end;passed:=passed+1;
 update facodi.study_module_progress set status='in_progress',completed_at=null where user_id=a and module_id=im;
 get diagnostics n=row_count;if n<>0 then raise exception 'Cross-user update unexpectedly allowed';end if;passed:=passed+1;
 execute 'reset role';
 raise sqlstate 'ZX001' using message='rollback all test fixtures';
 exception when sqlstate 'ZX001' then
 if passed<>10 then raise exception 'Unexpected assertion count: %',passed;end if;
 end;
 if exists(select 1 from auth.users where id in(a,b)) or exists(select 1 from facodi.study_module_progress where user_id in(a,b)) or exists(select 1 from facodi.editorial_playlist_progress where user_id in(a,b)) then raise exception 'Fixture cleanup failed'; end if;
end $test$;
select 10 as passed,10 as expected,'rollback-only synthetic identities' as scope;
