-- Disposable fixture only, after existing link test rolled back.
begin;
insert into facodi.learning_objects(id,slug,title,object_type,status,published,metadata)
values(md5('school-test-course-object')::uuid,'school-test-course-object','Synthetic school course','course','draft',false,'{"batch":"facodi_escola_pt_br_v1"}');
update facodi.courses set learning_object_id=md5('school-test-course-object')::uuid where id=md5('school-pt')::uuid;
update facodi.curricular_units set slug='ensino-secundario-portugal-10-matematica-a' where id=md5('school-pt-unit-10')::uuid;
delete from facodi.learning_object_relations where parent_object_id=md5('school-pt-parent-11')::uuid and child_object_id=md5('school-pt-module')::uuid;
update facodi.learning_objects set slug='facodi-escola-pratica-pt-10-matematica-a-funcoes',source_type='generated',
 objectives='["Synthetic objective one","Synthetic objective two","Synthetic objective three"]',
 metadata=metadata||'{"pilot_math_batch":"escola_math_pilot_v1","pilot_readiness_batch":"escola_math_readiness_v1","teacher_approved":false}'::jsonb||
 jsonb_build_object('formative_quiz',jsonb_build_object('version',1,'questions',jsonb_build_array(metadata->'formative_quiz'->'questions'->0,(metadata->'formative_quiz'->'questions'->0)||jsonb_build_object('id','q2'),(metadata->'formative_quiz'->'questions'->0)||jsonb_build_object('id','q3'))))
 where id=md5('school-pt-module')::uuid;
update facodi.learning_object_relations set created_by_mechanism='manual',metadata=metadata||'{"review_status":"candidate_pending"}' where parent_object_id=md5('school-pt-parent-10')::uuid;
-- Other existing fixture links from this unit are intentionally malformed or unrelated; remove only test fixture edges.
delete from facodi.learning_object_relations where parent_object_id=md5('school-pt-parent-10')::uuid and child_object_id<>md5('school-pt-module')::uuid;
insert into facodi.learning_objects(id,slug,title,object_type,status,published)
values(md5('school-test-donor')::uuid,'school-test-donor','Synthetic donor playlist','playlist','active',true);
insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,created_by_mechanism,metadata)
values(md5('school-pt-module')::uuid,md5('school-test-donor')::uuid,'contains','manual','{"batch":"facodi_escola_pt_br_v1","review_status":"candidate_pending"}');
\ir ../ops/escola/release/release-transaction.sql
do $$ begin
 begin
 perform pg_temp.release_school_math_pilot('facodi-escola-pratica-pt-10-matematica-a-funcoes',md5('missing-decision')::uuid,repeat('a',64));
 raise exception 'Unreviewed release succeeded';
 exception when invalid_parameter_value then null;
 end;
end $$;
set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('sub',md5('editor-a')::uuid,'role','authenticated','app_metadata',jsonb_build_object('role','editor'))::text,true);
select set_config('facodi.test_release_fingerprint',content_fingerprint,true)
 from facodi.list_editor_school_review_targets_v1(md5('school-pt')::uuid) where module_id=md5('school-pt-module')::uuid;
select set_config('facodi.test_release_decision',facodi.record_editor_school_review_v1(md5('school-pt')::uuid,'facodi-escola-pratica-pt-10-matematica-a-funcoes',current_setting('facodi.test_release_fingerprint'),'editorial_verified','Synthetic isolated release review')::text,true);
reset role;
do $$ begin
 begin
 perform pg_temp.release_school_math_pilot('facodi-escola-pratica-pt-10-matematica-a-funcoes',current_setting('facodi.test_release_decision')::uuid,repeat('b',64));
 raise exception 'Stale hash release succeeded';
 exception when invalid_parameter_value then null;
 end;
end $$;
select pg_temp.release_school_math_pilot('facodi-escola-pratica-pt-10-matematica-a-funcoes',current_setting('facodi.test_release_decision')::uuid,current_setting('facodi.test_release_fingerprint'));
set local role anon;
do $$ begin
 if not exists(select 1 from facodi.learning_objects where id=md5('school-pt-module')::uuid)
 or (select count(*) from facodi.learning_object_relations where child_object_id=md5('school-pt-module')::uuid)<>1
 or exists(select 1 from facodi.learning_object_relations where parent_object_id=md5('school-pt-module')::uuid)
 or exists(select 1 from facodi.curricular_units where id=md5('school-pt-unit-11')::uuid)
 then raise exception 'Unexpected pilot release graph'; end if;
end $$;
reset role;
-- Exercise unchanged-content withdrawal and preserve active sibling unit.
savepoint unchanged_withdrawal;
update facodi.curricular_units set status='active',published=true where id=md5('school-pt-unit-11')::uuid;
do $check$ begin
 begin
 perform pg_temp.withdraw_school_math_pilot('facodi-escola-pratica-pt-10-matematica-a-funcoes',repeat('c',64),'Synthetic wrong fingerprint');
 raise exception 'Wrong hash withdrawal succeeded';
 exception when invalid_parameter_value then null;
 end;
end $check$;
set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('sub',md5('editor-a')::uuid,'role','authenticated','app_metadata',jsonb_build_object('role','editor'))::text,true);
do $check$ begin
 begin
 perform pg_temp.withdraw_school_math_pilot('facodi-escola-pratica-pt-10-matematica-a-funcoes',current_setting('facodi.test_release_fingerprint'),'Synthetic unauthorized withdrawal');
 raise exception 'Application editor withdrawal succeeded';
 exception when insufficient_privilege then null;
 end;
end $check$;
reset role;
select pg_temp.withdraw_school_math_pilot('facodi-escola-pratica-pt-10-matematica-a-funcoes',current_setting('facodi.test_release_fingerprint'),'Synthetic unchanged-content withdrawal');
do $check$ begin
 if not exists(select 1 from facodi.courses where id=md5('school-pt')::uuid and published and status='active')
 or not exists(select 1 from facodi.curricular_units where id=md5('school-pt-unit-11')::uuid and published and status='active')
 or not exists(select 1 from facodi.curricular_units where id=md5('school-pt-unit-10')::uuid and not published and status='draft')
 then raise exception 'Sibling unit or course not preserved'; end if;
 begin
 perform pg_temp.release_school_math_pilot('facodi-escola-pratica-pt-10-matematica-a-funcoes',current_setting('facodi.test_release_decision')::uuid,current_setting('facodi.test_release_fingerprint'));
 raise exception 'Old review reused after withdrawal';
 exception when invalid_parameter_value then null;
 end;
end $check$;
set local role anon;
do $check$ begin
 if exists(select 1 from facodi.learning_objects where id=md5('school-pt-module')::uuid)
 or exists(select 1 from facodi.learning_object_relations where child_object_id=md5('school-pt-module')::uuid)
 then raise exception 'Withdrawn unchanged module still public'; end if;
end $check$;
reset role;
-- Optional roundtrip runs last in the disposable schema, with real commits.
\if :{?school_republish}
-- Restore the synthetic sibling to its initial draft state for exact release.
update facodi.curricular_units set status='draft',published=false where id=md5('school-pt-unit-11')::uuid;
commit;
begin;
set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('sub',md5('editor-a')::uuid,'role','authenticated','app_metadata',jsonb_build_object('role','editor'))::text,true);
do $check$ begin
 if not exists(select 1 from facodi.list_editor_school_review_queue_v1(md5('school-pt')::uuid) where module_id=md5('school-pt-module')::uuid and latest_editorial_decision is null)
 then raise exception 'Withdrawn unchanged module not pending review'; end if;
end $check$;
select content_fingerprint as fresh_hash from facodi.list_editor_school_review_targets_v1(md5('school-pt')::uuid) where module_id=md5('school-pt-module')::uuid \gset
select facodi.record_editor_school_review_v1(md5('school-pt')::uuid,'facodi-escola-pratica-pt-10-matematica-a-funcoes',:'fresh_hash','revision_required','Synthetic negative fresh review') as negative_id \gset
reset role;
commit;
begin;
set local lock_timeout='3s';
select set_config('facodi.test_negative_id',:'negative_id',true);
select set_config('facodi.test_fresh_hash',:'fresh_hash',true);
do $check$ begin
 begin
 perform pg_temp.release_school_math_pilot('facodi-escola-pratica-pt-10-matematica-a-funcoes',current_setting('facodi.test_negative_id')::uuid,current_setting('facodi.test_fresh_hash'));
 raise exception 'Negative decision allowed republication';
 exception when invalid_parameter_value then null;
 end;
end $check$;
commit;
begin;
set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('sub',md5('editor-a')::uuid,'role','authenticated','app_metadata',jsonb_build_object('role','editor'))::text,true);
select facodi.record_editor_school_review_v1(md5('school-pt')::uuid,'facodi-escola-pratica-pt-10-matematica-a-funcoes',:'fresh_hash','editorial_verified','Synthetic fresh positive review') as positive_id \gset
reset role;
commit;
begin;
set local lock_timeout='3s';
select pg_temp.release_school_math_pilot('facodi-escola-pratica-pt-10-matematica-a-funcoes',:'positive_id'::uuid,:'fresh_hash');
set local role anon;
do $check$ begin
 if not exists(select 1 from facodi.learning_objects where id=md5('school-pt-module')::uuid)
 or (select count(*) from facodi.learning_object_relations where child_object_id=md5('school-pt-module')::uuid)<>1
 or exists(select 1 from facodi.learning_object_relations where parent_object_id=md5('school-pt-module')::uuid)
 then raise exception 'Fresh review did not restore exact public graph'; end if;
end $check$;
reset role;
rollback;
select 'school_math_pilot_fresh_review_roundtrip_passed' as result;
\else
rollback to savepoint unchanged_withdrawal;
release savepoint unchanged_withdrawal;
update facodi.learning_objects set metadata=metadata||jsonb_build_object('concept_note','Changed post-release theory') where id=md5('school-pt-module')::uuid;
set local role anon;
do $$ begin
 if exists(select 1 from facodi.learning_objects where id=md5('school-pt-module')::uuid)
 or exists(select 1 from facodi.learning_object_relations where child_object_id=md5('school-pt-module')::uuid)
 then raise exception 'Stale module accessible'; end if;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('sub',md5('reader-a')::uuid,'role','authenticated','user_metadata',jsonb_build_object('role','editor'))::text,true);
do $check$ begin
 if exists(select 1 from facodi.learning_objects where id=md5('school-pt-module')::uuid) then raise exception 'Ordinary reader sees stale module'; end if;
end $check$;
select set_config('request.jwt.claims',jsonb_build_object('sub',md5('editor-a')::uuid,'role','authenticated','app_metadata',jsonb_build_object('role','editor'))::text,true);
do $check$ begin
 if not exists(select 1 from facodi.learning_objects where id=md5('school-pt-module')::uuid) then raise exception 'Editor cannot recover stale module'; end if;
end $check$;
reset role;
-- Withdraw stale content using the stored release fingerprint.
select pg_temp.withdraw_school_math_pilot('facodi-escola-pratica-pt-10-matematica-a-funcoes',current_setting('facodi.test_release_fingerprint'),'Synthetic stale-content withdrawal');
do $check$ begin
 if not exists(select 1 from facodi.learning_objects where id=md5('school-pt-module')::uuid and status='draft' and not published and metadata ? 'school_withdrawn_at' and not (metadata ? 'school_release_fingerprint'))
 or not exists(select 1 from facodi.learning_object_relations where child_object_id=md5('school-pt-module')::uuid and created_by_mechanism='manual' and metadata->>'review_status'='candidate_pending')
 or not exists(select 1 from facodi.learning_object_relations where parent_object_id=md5('school-pt-module')::uuid and child_object_id=md5('school-test-donor')::uuid and metadata->>'review_status'='candidate_pending')
 or not exists(select 1 from facodi.course_editorial_review_decisions where id=current_setting('facodi.test_release_decision')::uuid)
 or not exists(select 1 from facodi.courses where id=md5('school-pt')::uuid and status='draft' and not published and not (metadata ? 'school_release_scope'))
 or not exists(select 1 from facodi.curricular_units where id=md5('school-pt-unit-10')::uuid and status='draft' and not published)
 or (select count(*) from facodi.learning_objects where id in (md5('school-test-course-object')::uuid,md5('school-pt-parent-10')::uuid) and status='draft' and not published)<>2
 then raise exception 'Withdrawal failed graph or history preservation'; end if;
end $check$;
set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('sub',md5('reader-a')::uuid,'role','authenticated','user_metadata',jsonb_build_object('role','editor'))::text,true);
do $check$ begin
 if exists(select 1 from facodi.learning_objects where id=md5('school-pt-module')::uuid)
 or exists(select 1 from facodi.courses where id=md5('school-pt')::uuid)
 then raise exception 'Ordinary reader sees withdrawn graph'; end if;
end $check$;
select set_config('request.jwt.claims',jsonb_build_object('sub',md5('editor-a')::uuid,'role','authenticated','app_metadata',jsonb_build_object('role','editor'))::text,true);
do $check$ begin
 if not exists(select 1 from facodi.list_editor_school_review_targets_v1(md5('school-pt')::uuid) where module_id=md5('school-pt-module')::uuid)
 then raise exception 'Withdrawn module absent from editor queue'; end if;
end $check$;
reset role;
rollback;
select 'school_math_pilot_release_transaction_passed' as result;

\endif
