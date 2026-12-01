-- Disposable CI database only; committed roundtrip after the rollback-only tests.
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
\ir ../ops/escola/release/review-queue-after-withdrawal.sql
commit;
-- Independent transactions, no synthetic production decisions.
begin;
set local lock_timeout='3s';
set local statement_timeout='10s';
set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('sub',md5('editor-a')::uuid,'role','authenticated','app_metadata',jsonb_build_object('role','editor'))::text,true);
select set_config('facodi.roundtrip_fingerprint',content_fingerprint,false)
 from facodi.list_editor_school_review_targets_v1(md5('school-pt')::uuid) where module_id=md5('school-pt-module')::uuid;
select set_config('facodi.roundtrip_first',facodi.record_editor_school_review_v1(md5('school-pt')::uuid,'facodi-escola-pratica-pt-10-matematica-a-funcoes',current_setting('facodi.roundtrip_fingerprint'),'editorial_verified','Synthetic first roundtrip review')::text,false);
do $check$ begin
 if (select coalesce(latest_editorial_decision,'pending') from facodi.list_editor_school_review_queue_v1(md5('school-pt')::uuid) where module_id=md5('school-pt-module')::uuid) is distinct from 'editorial_verified'
 then raise exception 'Unexpected editorial queue state: expected editorial_verified'; end if;
end $check$;
commit;
begin;
set local lock_timeout='3s';
set local statement_timeout='10s';
select pg_temp.release_school_math_pilot('facodi-escola-pratica-pt-10-matematica-a-funcoes',current_setting('facodi.roundtrip_first')::uuid,current_setting('facodi.roundtrip_fingerprint'));
commit;
begin;
set local lock_timeout='3s';
set local statement_timeout='10s';
select pg_temp.withdraw_school_math_pilot('facodi-escola-pratica-pt-10-matematica-a-funcoes',current_setting('facodi.roundtrip_fingerprint'),'Synthetic committed unchanged withdrawal');
commit;
begin;
set local lock_timeout='3s';
set local statement_timeout='10s';
set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('sub',md5('editor-a')::uuid,'role','authenticated','app_metadata',jsonb_build_object('role','editor'))::text,true);
do $check$ begin
 if (select coalesce(latest_editorial_decision,'pending') from facodi.list_editor_school_review_queue_v1(md5('school-pt')::uuid) where module_id=md5('school-pt-module')::uuid) is distinct from 'pending'
 then raise exception 'Unexpected editorial queue state: expected pending'; end if;
end $check$;
commit;
begin;
set local lock_timeout='3s';
set local statement_timeout='10s';
do $check$ begin
 begin
 perform pg_temp.release_school_math_pilot('facodi-escola-pratica-pt-10-matematica-a-funcoes',current_setting('facodi.roundtrip_first')::uuid,current_setting('facodi.roundtrip_fingerprint'));
 raise exception 'Unexpected roundtrip release';
 exception when invalid_parameter_value then null;
 end;
end $check$;
commit;
begin;
set local lock_timeout='3s';
set local statement_timeout='10s';
set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('sub',md5('editor-a')::uuid,'role','authenticated','app_metadata',jsonb_build_object('role','editor'))::text,true);
select set_config('facodi.roundtrip_negative',facodi.record_editor_school_review_v1(md5('school-pt')::uuid,'facodi-escola-pratica-pt-10-matematica-a-funcoes',current_setting('facodi.roundtrip_fingerprint'),'revision_required','Synthetic independent negative review')::text,false);
do $check$ begin
 if (select coalesce(latest_editorial_decision,'pending') from facodi.list_editor_school_review_queue_v1(md5('school-pt')::uuid) where module_id=md5('school-pt-module')::uuid) is distinct from 'revision_required'
 then raise exception 'Unexpected editorial queue state: expected revision_required'; end if;
end $check$;
commit;
begin;
set local lock_timeout='3s';
set local statement_timeout='10s';
do $check$ begin
 begin
 perform pg_temp.release_school_math_pilot('facodi-escola-pratica-pt-10-matematica-a-funcoes',current_setting('facodi.roundtrip_first')::uuid,current_setting('facodi.roundtrip_fingerprint'));
 raise exception 'Unexpected roundtrip release';
 exception when invalid_parameter_value then null;
 end;
end $check$;
do $check$ begin
 begin
 perform pg_temp.release_school_math_pilot('facodi-escola-pratica-pt-10-matematica-a-funcoes',current_setting('facodi.roundtrip_negative')::uuid,current_setting('facodi.roundtrip_fingerprint'));
 raise exception 'Unexpected roundtrip release';
 exception when invalid_parameter_value then null;
 end;
end $check$;
commit;
begin;
set local lock_timeout='3s';
set local statement_timeout='10s';
set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('sub',md5('editor-a')::uuid,'role','authenticated','app_metadata',jsonb_build_object('role','editor'))::text,true);
select set_config('facodi.roundtrip_fresh',facodi.record_editor_school_review_v1(md5('school-pt')::uuid,'facodi-escola-pratica-pt-10-matematica-a-funcoes',current_setting('facodi.roundtrip_fingerprint'),'editorial_verified','Synthetic fresh independent review')::text,false);
do $check$ begin
 if (select coalesce(latest_editorial_decision,'pending') from facodi.list_editor_school_review_queue_v1(md5('school-pt')::uuid) where module_id=md5('school-pt-module')::uuid) is distinct from 'editorial_verified'
 then raise exception 'Unexpected editorial queue state: expected editorial_verified'; end if;
end $check$;
commit;
begin;
set local lock_timeout='3s';
set local statement_timeout='10s';
select pg_temp.release_school_math_pilot('facodi-escola-pratica-pt-10-matematica-a-funcoes',current_setting('facodi.roundtrip_fresh')::uuid,current_setting('facodi.roundtrip_fingerprint'));
commit;
begin;
set local lock_timeout='3s';
set local statement_timeout='10s';
set local role anon;
do $check$ begin
 if not exists(select 1 from facodi.learning_objects where id=md5('school-pt-module')::uuid and published and not (metadata ? 'school_withdrawn_at'))
 or (select count(*) from facodi.learning_object_relations where child_object_id=md5('school-pt-module')::uuid)<>1
 or exists(select 1 from facodi.learning_object_relations where parent_object_id=md5('school-pt-module')::uuid)
 then raise exception 'Republished graph or pending donor visibility incorrect'; end if;
end $check$;
reset role;
do $check$ begin
 if (select count(*) from facodi.course_editorial_review_decisions where id in (current_setting('facodi.roundtrip_first')::uuid,current_setting('facodi.roundtrip_negative')::uuid,current_setting('facodi.roundtrip_fresh')::uuid))<>3
 then raise exception 'Roundtrip editorial history lost'; end if;
end $check$;
commit;
select 'school_math_pilot_committed_roundtrip_passed' as result;
