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
rollback;
select 'school_math_pilot_release_transaction_passed' as result;
