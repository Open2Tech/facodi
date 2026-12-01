-- Synthetic data in disposable school_editorial_schema_ci only. All changes roll back.
begin;
-- Reuse the PT school course and its original fixture module. No real review identity.
insert into facodi.learning_objects(id,slug,title,object_type,status,published,metadata)
values(md5('school-test-course-object')::uuid,'school-test-course-object','Synthetic school course','course','draft',false,'{"batch":"facodi_escola_pt_br_v1"}');
update facodi.courses set learning_object_id=md5('school-test-course-object')::uuid where id=md5('school-pt')::uuid;
update facodi.curricular_units set slug='ensino-secundario-portugal-10-matematica-a' where id=md5('school-pt-unit-10')::uuid;
update facodi.learning_objects set slug='facodi-escola-pratica-pt-10-matematica-a-funcoes',
 metadata=metadata||'{"pilot_math_batch":"escola_math_pilot_v1","pilot_readiness_batch":"escola_math_readiness_v1"}'::jsonb
 where id=md5('school-pt-module')::uuid;
-- The existing fixture contains a second relation to a different year; this will not be exposed.
set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('sub',md5('editor-a')::uuid,'role','authenticated','app_metadata',jsonb_build_object('role','editor'))::text,true);
select set_config('facodi.test_release_fingerprint',content_fingerprint,true)
 from facodi.list_editor_school_review_targets_v1(md5('school-pt')::uuid)
 where module_id=md5('school-pt-module')::uuid;
reset role;
-- Simulate visibility metadata only; this does not assert release authorization.
update facodi.learning_objects set published=true,status='active'
 where id in (md5('school-test-course-object')::uuid,md5('school-pt-parent-10')::uuid,md5('school-pt-parent-11')::uuid,md5('school-pt-module')::uuid);
update facodi.learning_objects set metadata=metadata||jsonb_build_object('school_release_scope','original_school_math_pilot','school_release_fingerprint',current_setting('facodi.test_release_fingerprint'))
 where id=md5('school-pt-module')::uuid;
update facodi.courses set published=true,status='active' where id=md5('school-pt')::uuid;
update facodi.curricular_units set published=true,status='active' where id in(md5('school-pt-unit-10')::uuid,md5('school-pt-unit-11')::uuid);
update facodi.learning_object_relations set created_by_mechanism='school_curriculum_release_v1',metadata=metadata||jsonb_build_object('review_status','approved','review_scope','school_curriculum_module_review_v1','publication_scope','original_school_math_pilot','content_fingerprint',current_setting('facodi.test_release_fingerprint'))
 where child_object_id=md5('school-pt-module')::uuid and parent_object_id in(md5('school-pt-parent-10')::uuid,md5('school-pt-parent-11')::uuid);
insert into facodi.learning_objects(id,slug,title,object_type,status,published)
 values(md5('school-test-donor')::uuid,'school-test-donor','Synthetic donor playlist','playlist','active',true);
insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,created_by_mechanism,metadata)
 values(md5('school-pt-module')::uuid,md5('school-test-donor')::uuid,'contains','manual','{"batch":"facodi_escola_pt_br_v1","review_status":"candidate_pending"}');
set local role anon;
do $$ begin
 if (select count(*) from facodi.learning_object_relations where child_object_id=md5('school-pt-module')::uuid)<>1
 or not exists(select 1 from facodi.learning_object_relations where parent_object_id=md5('school-pt-parent-10')::uuid and child_object_id=md5('school-pt-module')::uuid)
 or exists(select 1 from facodi.learning_object_relations where parent_object_id=md5('school-pt-module')::uuid)
 or exists(select 1 from facodi.learning_objects where slug='school-incomplete') then raise exception 'Unexpected public school graph'; end if;
end $$;
reset role;
-- A normal authenticated user must have the same view.
set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('sub',md5('reader-a')::uuid,'role','authenticated')::text,true);
do $$ begin
 if (select count(*) from facodi.learning_object_relations where child_object_id=md5('school-pt-module')::uuid)<>1
 or exists(select 1 from facodi.learning_object_relations where parent_object_id=md5('school-pt-module')::uuid)
 then raise exception 'Ordinary reader sees unexpected graph'; end if;
end $$;
reset role;
update facodi.learning_objects set metadata=metadata||jsonb_build_object('concept_note','Changed after approval') where id=md5('school-pt-module')::uuid;
set local role anon;
do $$ begin
 if exists(select 1 from facodi.learning_object_relations where child_object_id=md5('school-pt-module')::uuid) then raise exception 'Stale content link visible'; end if;
 -- Existing public-object policy is intentionally unchanged. Documented limitation.
 if not exists(select 1 from facodi.learning_objects where id=md5('school-pt-module')::uuid) then raise exception 'Unexpected direct-object behavior'; end if;
end $$;
reset role;
update facodi.learning_objects set metadata=metadata||jsonb_build_object('concept_note','Changed fixture theory') where id=md5('school-pt-module')::uuid;
-- Withdraw parent even if module and relation remain approved.
update facodi.curricular_units set status='draft',published=false where id=md5('school-pt-unit-10')::uuid;
set local role anon;
do $$ begin
 if exists(select 1 from facodi.learning_object_relations where child_object_id=md5('school-pt-module')::uuid) then raise exception 'Unpublished parent link visible'; end if;
end $$;
reset role;
rollback;
select 'school_math_pilot_public_link_contract_passed' as result;
