-- Synthetic data only. Execute after the existing school editorial contract in disposable CI.
-- This test rolls back the function replacement, synthetic objects and review decisions.
BEGIN;
ALTER TABLE facodi.learning_objects ADD COLUMN IF NOT EXISTS source_url text;

INSERT INTO facodi.learning_objects(id,slug,title,object_type,status,published,language,objectives,source_url,metadata)
VALUES (
 md5('source-first-case-source')::uuid,'facodi-escola-caso-ref-fixture','Synthetic institutional report','external_resource','draft',false,'pt','[]'::jsonb,'https://example.invalid/report',
 '{"curation_batch":"facodi_school_real_cases_20261219","citation":"Synthetic institution (2026)","license":null,"license_verified":false,"license_scope_note":"Reference only","publication_scope":"original_link_only"}'::jsonb
);
INSERT INTO facodi.learning_objects(id,slug,title,object_type,status,published,language,objectives,metadata)
VALUES (
 md5('source-first-case-module')::uuid,'facodi-escola-caso-atividade-fixture','Synthetic open case study','module','draft',false,'pt','["Synthetic objective"]'::jsonb,
 jsonb_build_object(
 'curation_batch','facodi_school_real_cases_20261219','module_kind','curated_existing_learning_objects','release_status','pending_editorial_review',
 'concept_note','Synthetic concept','activity_prompt','Synthetic task','suggested_deliverable','Synthetic deliverable',
 'self_review_criteria','Synthetic weighted criteria','worked_solution','Synthetic review','source_locator','Section 1',
 'assessment_rubric','[["Method",25,"Descriptor A"],["Data",25,"Descriptor B"],["Analysis",25,"Descriptor C"],["Sources",25,"Descriptor D"]]'::jsonb,
 'curriculum_review','{"note":"Proposed thematic link","official_curriculum_mapping":false,"grade_assignment_certified":false}'::jsonb,
 'source_first_assessment',jsonb_build_object('mode','original_source_analysis','resource_id',md5('source-first-case-source')::uuid))
);
INSERT INTO facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,metadata) VALUES
 (md5('school-pt-parent-10')::uuid,md5('source-first-case-module')::uuid,'contains','{"curation_batch":"facodi_school_real_cases_20261219","mapping_status":"suggested","official_curriculum_mapping":false}'),
 (md5('school-br-parent-1')::uuid,md5('source-first-case-module')::uuid,'contains','{"curation_batch":"facodi_school_real_cases_20261219","mapping_status":"suggested","official_curriculum_mapping":false}'),
 (md5('source-first-case-module')::uuid,md5('source-first-case-source')::uuid,'contains','{"curation_batch":"facodi_school_real_cases_20261219"}');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims',jsonb_build_object('sub',md5('editor-a')::uuid,'role','authenticated','app_metadata',jsonb_build_object('role','editor'))::text,true);
SELECT set_config('facodi_test.legacy_hash',(SELECT content_fingerprint FROM facodi.list_editor_school_review_targets_v1(md5('school-pt')::uuid) WHERE module_slug='school-pt-module'),true);
RESET ROLE;

\ir ../ops/escola/editorial-review/source-first-cases.sql

DO $$ BEGIN
 IF has_function_privilege('anon','facodi.list_editor_school_review_targets_v1(uuid)','EXECUTE') OR
    NOT has_function_privilege('authenticated','facodi.list_editor_school_review_targets_v1(uuid)','EXECUTE') OR
    EXISTS (SELECT 1 FROM pg_proc WHERE oid=to_regprocedure('facodi.list_editor_school_review_targets_v1(uuid)') AND prosecdef)
 THEN RAISE EXCEPTION 'Source-first extension changed authorization contract'; END IF;
END $$;
SET LOCAL ROLE anon;
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM facodi.learning_objects WHERE id=md5('source-first-case-module')::uuid)
 THEN RAISE EXCEPTION 'Anonymous draft visible'; END IF;
 BEGIN
  PERFORM facodi.list_editor_school_review_targets_v1(md5('school-pt')::uuid);
  RAISE EXCEPTION 'Anonymous review RPC succeeded';
 EXCEPTION WHEN insufficient_privilege THEN NULL;
 END;
END $$;
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims',jsonb_build_object('sub',md5('reader-a')::uuid,'role','authenticated','user_metadata',jsonb_build_object('role','editor'))::text,true);
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM facodi.list_editor_school_review_queue_v1(md5('school-pt')::uuid))
 THEN RAISE EXCEPTION 'Reader sees editorial queue'; END IF;
 BEGIN
  PERFORM facodi.record_editor_school_review_v1(md5('school-pt')::uuid,'facodi-escola-caso-atividade-fixture','fake','editorial_verified','Synthetic note');
  RAISE EXCEPTION 'Reader review succeeded';
 EXCEPTION WHEN insufficient_privilege THEN NULL;
 END;
END $$;
SELECT set_config('request.jwt.claims',jsonb_build_object('sub',md5('editor-a')::uuid,'role','authenticated','is_anonymous',true,'app_metadata',jsonb_build_object('role','editor'))::text,true);
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM facodi.list_editor_school_review_queue_v1(md5('school-pt')::uuid))
 THEN RAISE EXCEPTION 'Anonymous-auth sees editorial queue'; END IF;
END $$;
SELECT set_config('request.jwt.claims',jsonb_build_object('sub',md5('editor-a')::uuid,'role','authenticated','app_metadata',jsonb_build_object('role','editor'))::text,true);
DO $$ DECLARE t record; br record; BEGIN
 IF (SELECT content_fingerprint FROM facodi.list_editor_school_review_targets_v1(md5('school-pt')::uuid) WHERE module_slug='school-pt-module') IS DISTINCT FROM current_setting('facodi_test.legacy_hash')
 THEN RAISE EXCEPTION 'Legacy fingerprint changed'; END IF;
 SELECT * INTO STRICT t FROM facodi.list_editor_school_review_queue_v1(md5('school-pt')::uuid) WHERE module_slug='facodi-escola-caso-atividade-fixture';
 SELECT * INTO STRICT br FROM facodi.list_editor_school_review_queue_v1(md5('school-br')::uuid) WHERE module_slug=t.module_slug;
 IF t.school_years<>array[10] OR br.school_years<>array[1] OR t.content_fingerprint=br.content_fingerprint OR
    t.review_content->'formative_quiz' IS DISTINCT FROM 'null'::jsonb OR
    t.review_content->'source_first_case'->>'source_url' IS DISTINCT FROM 'https://example.invalid/report' OR
    t.review_content->'source_first_case'->>'citation' IS DISTINCT FROM 'Synthetic institution (2026)' OR
    t.review_content->'source_first_case'->'license_verified' IS DISTINCT FROM 'false'::jsonb OR
    jsonb_array_length(t.review_content->'source_first_case'->'rubric')<>4
 THEN RAISE EXCEPTION 'Invalid source-first evidence or course scope'; END IF;
 BEGIN
  PERFORM facodi.record_editor_school_review_v1(br.course_id,t.module_slug,t.content_fingerprint,'editorial_verified','Wrong course hash');
  RAISE EXCEPTION 'Wrong course fingerprint accepted';
 EXCEPTION WHEN invalid_parameter_value THEN NULL;
 END;
 PERFORM set_config('facodi_test.source_hash',t.content_fingerprint,true);
 PERFORM facodi.record_editor_school_review_v1(t.course_id,t.module_slug,t.content_fingerprint,'editorial_verified','Synthetic local fixture review');
 IF NOT EXISTS (SELECT 1 FROM facodi.list_editor_school_review_queue_v1(t.course_id) q WHERE q.module_id=t.module_id AND q.latest_editorial_decision='editorial_verified')
 THEN RAISE EXCEPTION 'Valid source-first review missing'; END IF;
END $$;
RESET ROLE;
UPDATE facodi.learning_objects SET metadata=metadata||'{"license_scope_note":"Changed rights scope"}'::jsonb WHERE id=md5('source-first-case-source')::uuid;
SET LOCAL ROLE authenticated;
DO $$ DECLARE t record; BEGIN
 SELECT * INTO STRICT t FROM facodi.list_editor_school_review_queue_v1(md5('school-pt')::uuid) WHERE module_slug='facodi-escola-caso-atividade-fixture';
 IF t.content_fingerprint=current_setting('facodi_test.source_hash') OR t.latest_editorial_decision IS NOT NULL
 THEN RAISE EXCEPTION 'Source change failed to invalidate review'; END IF;
 BEGIN
  PERFORM facodi.record_editor_school_review_v1(t.course_id,t.module_slug,current_setting('facodi_test.source_hash'),'editorial_verified','Synthetic stale review');
  RAISE EXCEPTION 'Stale source review accepted';
 EXCEPTION WHEN invalid_parameter_value THEN NULL;
 END;
END $$;
RESET ROLE;
UPDATE facodi.learning_objects SET metadata=jsonb_set(metadata,'{assessment_rubric,0,1}','24'::jsonb) WHERE id=md5('source-first-case-module')::uuid;
SET LOCAL ROLE authenticated;
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM facodi.list_editor_school_review_queue_v1(md5('school-pt')::uuid) WHERE module_slug='facodi-escola-caso-atividade-fixture')
 THEN RAISE EXCEPTION 'Malformed rubric admitted'; END IF;
END $$;
RESET ROLE;
UPDATE facodi.learning_objects SET metadata=jsonb_set(metadata,'{assessment_rubric,0,1}','25'::jsonb) WHERE id=md5('source-first-case-module')::uuid;
UPDATE facodi.learning_object_relations SET metadata=metadata||'{"curation_batch":"wrong-batch"}'::jsonb
 WHERE parent_object_id=md5('source-first-case-module')::uuid AND child_object_id=md5('source-first-case-source')::uuid;
SET LOCAL ROLE authenticated;
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM facodi.list_editor_school_review_queue_v1(md5('school-pt')::uuid) WHERE module_slug='facodi-escola-caso-atividade-fixture')
 THEN RAISE EXCEPTION 'Unmatched source relation admitted'; END IF;
END $$;
RESET ROLE;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM facodi.learning_objects WHERE id IN (md5('source-first-case-module')::uuid,md5('source-first-case-source')::uuid) AND (published OR status<>'draft'))
 OR EXISTS(SELECT 1 FROM facodi.learning_object_relations WHERE child_object_id IN (md5('source-first-case-module')::uuid,md5('source-first-case-source')::uuid) AND metadata->>'review_status'='approved')
 THEN RAISE EXCEPTION 'Review changed publication state'; END IF;
END $$;
ROLLBACK;
SELECT 'school_source_first_case_review_contract_passed' AS result;
