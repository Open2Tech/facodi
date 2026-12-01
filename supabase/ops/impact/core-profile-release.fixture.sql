-- Run ONLY inside a rollback-only transaction after the draft definition above.
-- Requires empty profile table; never print identities, never commit fixture rows.
do $fixture$
declare a uuid; b uuid;
begin
 if exists(select 1 from facodi.learner_profiles) then raise exception 'expected empty profile table'; end if;
 select id into a from auth.users order by id limit 1;
 select id into b from auth.users where id<>a order by id limit 1;
 if a is null or b is null then raise exception 'two fixture identities required'; end if;
 perform set_config('facodi.fixture_a',a::text,true);
 perform set_config('facodi.fixture_b',b::text,true);
 insert into facodi.learner_profiles(user_id,learning_context,primary_goal,institution_type,impact_opt_in,impact_notice_version,adult_attested,age_band,region_group,education_level,employment_status,digital_confidence)
 values(a,'professional','digital_skills','company',true,'rollback-fixture',true,'25_44','faro','secondary','employed',3);
end $fixture$;
select set_config('request.jwt.claims',json_build_object('sub',current_setting('facodi.fixture_b'),'role','authenticated','is_anonymous',false)::text,true);
set local role authenticated;
do $test$
declare r facodi.learner_profiles%rowtype;
begin
 if exists(select 1 from facodi.learner_profiles) then raise exception 'cross-account read exposed'; end if;
 update facodi.learner_profiles set primary_goal='teaching' where user_id<>auth.uid();
 if found then raise exception 'cross-account update allowed'; end if;
 begin
  insert into facodi.learner_profiles(user_id,learning_context,impact_opt_in,adult_attested,impact_notice_version) values(auth.uid(),'professional',true,true,'fixture');
  raise exception 'impact insert allowed';
 exception when insufficient_privilege then
  if sqlerrm <> 'FACODI impact collection is paused' then raise; end if;
 end;
 begin
  insert into facodi.learner_profiles(user_id,age_band) values(auth.uid(),'25_44');
  raise exception 'hidden impact insert allowed';
 exception when insufficient_privilege then
  if sqlerrm <> 'FACODI impact collection is paused' then raise; end if;
 end;
 insert into facodi.learner_profiles(user_id,learning_context,primary_goal,institution_type) values(auth.uid(),'independent_learner','lifelong_learning','none') returning * into r;
 if not found or r.impact_opt_in or r.adult_attested or r.age_band is not null or r.impact_consented_at is not null then raise exception 'core insert failed'; end if;
 update facodi.learner_profiles set primary_goal='academic_support' where user_id=auth.uid() returning * into r;
 if not found or r.primary_goal is distinct from 'academic_support' then raise exception 'core edit failed'; end if;
 begin
  update facodi.learner_profiles set impact_opt_in=true,adult_attested=true,impact_notice_version='fixture' where user_id=auth.uid();
  raise exception 'new opt-in allowed';
 exception when insufficient_privilege then
  if sqlerrm <> 'FACODI impact collection is paused' then raise; end if;
 end;
end $test$;
select set_config('request.jwt.claims',json_build_object('sub',current_setting('facodi.fixture_a'),'role','authenticated','is_anonymous',false)::text,true);
do $test$
declare r facodi.learner_profiles%rowtype; prior_stamp timestamptz;
begin
 select impact_consented_at into prior_stamp from facodi.learner_profiles where user_id=auth.uid();
 if prior_stamp is null then raise exception 'fixture missing'; end if;
 update facodi.learner_profiles set primary_goal='lifelong_learning' where user_id=auth.uid() returning * into r;
 if not found or r.primary_goal is distinct from 'lifelong_learning' or not r.impact_opt_in or not r.adult_attested or r.impact_notice_version is distinct from 'rollback-fixture' or r.impact_consented_at is distinct from prior_stamp or r.age_band is distinct from '25_44' or r.region_group is distinct from 'faro' or r.education_level is distinct from 'secondary' or r.employment_status is distinct from 'employed' or r.digital_confidence is distinct from 3 then raise exception 'core edit did not preserve impact'; end if;
 begin
  update facodi.learner_profiles set digital_confidence=5 where user_id=auth.uid();
  raise exception 'impact modification allowed';
 exception when insufficient_privilege then
  if sqlerrm <> 'FACODI impact collection is paused' then raise; end if;
 end;
 begin
  update facodi.learner_profiles set primary_goal='teaching',impact_opt_in=false where user_id=auth.uid();
  raise exception 'mixed edit and withdrawal allowed';
 exception when insufficient_privilege then
  if sqlerrm <> 'FACODI impact collection is paused' then raise; end if;
 end;
 update facodi.learner_profiles set impact_opt_in=false where user_id=auth.uid() returning * into r;
 if not found or r.impact_opt_in or r.adult_attested or r.impact_notice_version is not null or r.impact_consented_at is not null or r.age_band is not null or r.region_group is not null or r.education_level is not null or r.employment_status is not null or r.digital_confidence is not null or r.primary_goal is distinct from 'lifelong_learning' then raise exception 'withdrawal failed'; end if;
 delete from facodi.learner_profiles where user_id=auth.uid();
 if not found then raise exception 'own delete failed'; end if;
end $test$;
reset role;
select 'PASS' result,'stage 1 draft: core-only create/edit, preserved prior impact, denied new or changed impact, separate withdrawal/delete, denied cross-account access' evidence;
