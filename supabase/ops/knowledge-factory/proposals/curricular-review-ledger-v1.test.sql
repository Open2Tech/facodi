-- Regression rehearsal only; run on staging whenever available.
-- Requires elevated test runner solely to set transaction-local JWT claims.
-- Never use outside BEGIN/ROLLBACK; no approvals or test identities persist.
BEGIN;
SET LOCAL lock_timeout='3s';
SET LOCAL statement_timeout='25s';
\ir curricular-review-ledger-v1.sql

-- Execute only inside a single transaction that rolls back.
SELECT set_config('request.jwt.claims',
 jsonb_build_object('sub',(SELECT id FROM auth.users WHERE raw_app_meta_data->>'role' IN ('editor','admin') ORDER BY id LIMIT 1),
  'role','authenticated','app_metadata',jsonb_build_object('role','editor'),'is_anonymous',false)::text,true);
SET LOCAL ROLE authenticated;
DO $test$
DECLARE q record; n int; receipt uuid; stale text;
BEGIN
 SELECT count(*) INTO n FROM facodi.list_editor_curricular_review_queue_v1('5277c83d-eaa9-46ae-ba35-ca8f58618445');
 IF n<>16 THEN RAISE EXCEPTION 'Ibatiba count mismatch: %',n; END IF;
 SELECT count(*) INTO n FROM facodi.list_editor_curricular_review_queue_v1('536cc52d-522d-402f-8f2e-f7d6e548aeaf');
 IF n<>5 THEN RAISE EXCEPTION 'Cachoeiro count mismatch: %',n; END IF;
 SELECT * INTO q FROM facodi.list_editor_curricular_review_queue_v1('5277c83d-eaa9-46ae-ba35-ca8f58618445') LIMIT 1;
 IF q.content_fingerprint !~ '^[0-9a-f]{64}$' OR NOT q.reviewer_eligible OR q.review_is_current THEN RAISE EXCEPTION 'Unexpected initial fingerprint state'; END IF;
 BEGIN
   PERFORM facodi.record_editor_curricular_review_v1(q.course_id,q.relation_id,repeat('0',64),'revision_required','Rollback regression only');
   RAISE EXCEPTION 'Stale hash accepted';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN
   PERFORM facodi.record_editor_curricular_review_v1('536cc52d-522d-402f-8f2e-f7d6e548aeaf',q.relation_id,q.content_fingerprint,'revision_required','Rollback regression only');
   RAISE EXCEPTION 'Cross course accepted';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 -- Test direct invalid insert cannot bypass fingerprint check.
 BEGIN
 INSERT INTO facodi.course_editorial_review_decisions(course_id,issue_key,target_object_id,issue_kind,decision,review_note,reviewed_by,metadata)
 VALUES(q.course_id,q.issue_key,q.module_id,'study_module','revision_required','Rollback regression only',auth.uid(),
 jsonb_build_object('recorded_via','record_editor_curricular_review_v1','scope','curricular_module_association_v1','relation_id',q.relation_id,
 'content_fingerprint',repeat('0',64),'does_not_automatically_change_publication',true));
 RAISE EXCEPTION 'Direct stale write accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 receipt:=facodi.record_editor_curricular_review_v1(q.course_id,q.relation_id,q.content_fingerprint,'revision_required','Rollback regression only — no actual editorial decision');
 IF receipt IS NULL THEN RAISE EXCEPTION 'Review receipt missing'; END IF;
 IF NOT EXISTS(SELECT 1 FROM facodi.list_editor_curricular_review_queue_v1(q.course_id) t WHERE t.relation_id=q.relation_id AND t.review_is_current AND t.latest_editorial_decision='revision_required') THEN RAISE EXCEPTION 'Receipt missing in queue'; END IF;
 UPDATE facodi.learning_object_relations SET metadata=metadata||jsonb_build_object('rollback_fingerprint_test',true) WHERE id=q.relation_id;
 SELECT content_fingerprint INTO stale FROM facodi.list_editor_curricular_review_targets_v1(q.course_id,q.relation_id);
 IF stale=q.content_fingerprint OR EXISTS(SELECT 1 FROM facodi.list_editor_curricular_review_queue_v1(q.course_id) t WHERE t.relation_id=q.relation_id AND t.review_is_current) THEN RAISE EXCEPTION 'Changed relation did not invalidate review'; END IF;
 BEGIN
   PERFORM facodi.record_editor_curricular_review_v1(q.course_id,q.relation_id,q.content_fingerprint,'revision_required','Rollback regression only');
   RAISE EXCEPTION 'Changed relation accepted stale review';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 UPDATE facodi.learning_object_relations SET created_by=auth.uid() WHERE id=q.relation_id;
 SELECT * INTO q FROM facodi.list_editor_curricular_review_targets_v1(q.course_id,q.relation_id);
 IF q.reviewer_eligible THEN RAISE EXCEPTION 'Author allowed to review own candidate'; END IF;
 BEGIN
   PERFORM facodi.record_editor_curricular_review_v1(q.course_id,q.relation_id,q.content_fingerprint,'revision_required','Rollback regression only');
   RAISE EXCEPTION 'Self review accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $test$;
SELECT set_config('request.jwt.claims',jsonb_build_object('sub',auth.uid(),'role','authenticated','app_metadata',jsonb_build_object('role','student'),'is_anonymous',false)::text,true);
DO $test$ BEGIN
 IF EXISTS(SELECT 1 FROM facodi.list_editor_curricular_review_queue_v1('5277c83d-eaa9-46ae-ba35-ca8f58618445')) THEN RAISE EXCEPTION 'Student reads queue'; END IF;
 BEGIN
   PERFORM facodi.record_editor_curricular_review_v1('5277c83d-eaa9-46ae-ba35-ca8f58618445',gen_random_uuid(),repeat('0',64),'revision_required','Rollback regression only');
   RAISE EXCEPTION 'Student write accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $test$;
SELECT set_config('request.jwt.claims',jsonb_build_object('sub',auth.uid(),'role','authenticated','app_metadata',jsonb_build_object('role','editor'),'is_anonymous',true)::text,true);
DO $test$ BEGIN
 IF EXISTS(SELECT 1 FROM facodi.list_editor_curricular_review_queue_v1('5277c83d-eaa9-46ae-ba35-ca8f58618445')) THEN RAISE EXCEPTION 'Anonymous-auth user reads queue'; END IF;
END $test$;
RESET ROLE;
SET LOCAL ROLE anon;
DO $test$ BEGIN
 BEGIN
   PERFORM * FROM facodi.list_editor_curricular_review_queue_v1('5277c83d-eaa9-46ae-ba35-ca8f58618445');
   RAISE EXCEPTION 'Anonymous RPC exposed';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $test$;
RESET ROLE;


SELECT set_config('request.jwt.claims',jsonb_build_object('sub',(SELECT id FROM auth.users WHERE raw_app_meta_data->>'role' IN ('editor','admin') ORDER BY id LIMIT 1),'role','authenticated','app_metadata',jsonb_build_object('role','editor'),'is_anonymous',false)::text,true);
SET LOCAL ROLE authenticated;
DO $test$
DECLARE q record; v_source_id uuid; changed_hash text; historical_count int;
BEGIN
 SELECT count(*) INTO historical_count FROM facodi.list_editor_course_review_queue_v1('IFES-CAR-ADM-INT-2026',200,0);
 IF historical_count=0 THEN RAISE EXCEPTION 'Existing historical editorial queue unavailable'; END IF;
 IF EXISTS(SELECT 1 FROM facodi.list_editor_curricular_review_queue_v1(gen_random_uuid())) THEN RAISE EXCEPTION 'Unknown course returned candidate'; END IF;
 SELECT * INTO q FROM facodi.list_editor_curricular_review_queue_v1('5277c83d-eaa9-46ae-ba35-ca8f58618445') WHERE jsonb_array_length(review_content->'direct_sources')>0 LIMIT 1;
 v_source_id:=(q.review_content->'direct_sources'->0->'object'->>'id')::uuid;
 UPDATE facodi.learning_objects SET metadata=metadata||jsonb_build_object('rollback_source_fingerprint_test',true) WHERE id=v_source_id;
 SELECT t.content_fingerprint INTO changed_hash FROM facodi.list_editor_curricular_review_targets_v1(q.course_id,q.relation_id) t;
 IF changed_hash IS NULL OR changed_hash=q.content_fingerprint THEN RAISE EXCEPTION 'Source changed without updating fingerprint'; END IF;
 BEGIN
 PERFORM facodi.record_editor_curricular_review_v1(q.course_id,q.relation_id,q.content_fingerprint,'revision_required','Rollback regression only');
 RAISE EXCEPTION 'Source change accepted stale fingerprint';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
END $test$;
RESET ROLE;

ROLLBACK;
SELECT 'rollback tests passed' AS result;
