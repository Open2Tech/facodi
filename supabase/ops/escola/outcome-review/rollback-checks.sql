-- Isolated local/staging database only, with public Escola catalog and proposal.sql applied.
-- Never use production or real learner identities. All fixtures and changes roll back.
BEGIN;
SET LOCAL statement_timeout='15s';
INSERT INTO auth.users(id,email,aud,role)
VALUES ('7cdd8000-7cab-4a01-8b5c-000000000011','outcome-review-a@example.invalid','authenticated','authenticated'),
       ('7cdd8000-7cab-4a01-8b5c-000000000012','outcome-review-b@example.invalid','authenticated','authenticated');

DO $$ BEGIN
 IF has_table_privilege('anon','facodi.school_outcome_review_checks','SELECT')
 OR has_any_column_privilege('anon','facodi.school_outcome_review_checks','INSERT')
 OR has_table_privilege('anon','facodi.school_outcome_review_checks','DELETE')
 OR has_function_privilege('anon','facodi.school_outcome_review_fingerprint_v1(uuid)','EXECUTE')
 OR has_function_privilege('anon','facodi.school_outcome_review_context_v1(uuid)','EXECUTE')
 OR has_table_privilege('authenticated','facodi.school_outcome_review_checks','UPDATE')
 OR has_column_privilege('authenticated','facodi.school_outcome_review_checks','user_id','INSERT')
 OR has_column_privilege('authenticated','facodi.school_outcome_review_checks','checked_at','INSERT')
 THEN RAISE EXCEPTION 'Unexpected grants'; END IF;
END $$;

SELECT set_config('test.outcome',coalesce((
 SELECT o.id::text FROM facodi.learning_outcomes o JOIN facodi.curricular_units u ON u.learning_object_id=o.learning_object_id
 JOIN facodi.courses c ON c.id=u.course_id
 WHERE c.code='FACODI-ESCOLA-BR' AND u.code='ESCOLA-1-matematica'
 AND o.metadata->>'topic'='Vetores e representação geométrica' LIMIT 1),'missing'),true);
DO $$ BEGIN
 IF current_setting('test.outcome')='missing' THEN RAISE EXCEPTION 'Isolated school reference fixture missing'; END IF;
END $$;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','7cdd8000-7cab-4a01-8b5c-000000000011',true);
SELECT set_config('request.jwt.claims','{"sub":"7cdd8000-7cab-4a01-8b5c-000000000011","role":"authenticated","is_anonymous":false}',true);
SELECT set_config('test.fingerprint',coalesce(facodi.school_outcome_review_fingerprint_v1(current_setting('test.outcome')::uuid),'missing'),true);

DO $$ BEGIN
 IF current_setting('test.fingerprint')='missing' THEN RAISE EXCEPTION 'Published outcome must be eligible'; END IF;
 IF facodi.school_outcome_review_context_v1(current_setting('test.outcome')::uuid)->>'content_fingerprint' IS DISTINCT FROM current_setting('test.fingerprint')
 OR facodi.school_outcome_review_context_v1(current_setting('test.outcome')::uuid)->'criteria' IS DISTINCT FROM '["First criterion","Second criterion","Third criterion"]'::jsonb
 THEN RAISE EXCEPTION 'Initial context mismatch'; END IF;
 IF facodi.school_outcome_review_context_v1('00000000-0000-4000-8000-000000000099') IS NOT NULL THEN RAISE EXCEPTION 'Unknown context eligible'; END IF;
 IF facodi.school_outcome_review_fingerprint_v1('00000000-0000-4000-8000-000000000099') IS NOT NULL THEN RAISE EXCEPTION 'Unknown outcome eligible'; END IF;
 BEGIN
  INSERT INTO facodi.school_outcome_review_checks(outcome_id,content_fingerprint,criterion_index)
  VALUES (current_setting('test.outcome')::uuid,repeat('0',64),0);
  RAISE EXCEPTION 'Stale or fabricated fingerprint accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
  INSERT INTO facodi.school_outcome_review_checks(user_id,outcome_id,content_fingerprint,criterion_index)
  VALUES ('7cdd8000-7cab-4a01-8b5c-000000000012',current_setting('test.outcome')::uuid,current_setting('test.fingerprint'),0);
  RAISE EXCEPTION 'Foreign owner accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
  INSERT INTO facodi.school_outcome_review_checks(outcome_id,content_fingerprint,criterion_index)
  VALUES (current_setting('test.outcome')::uuid,current_setting('test.fingerprint'),3);
  RAISE EXCEPTION 'Invalid criterion accepted';
 EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
INSERT INTO facodi.school_outcome_review_checks(outcome_id,content_fingerprint,criterion_index)
VALUES (current_setting('test.outcome')::uuid,current_setting('test.fingerprint'),0) ON CONFLICT DO NOTHING;
INSERT INTO facodi.school_outcome_review_checks(outcome_id,content_fingerprint,criterion_index)
VALUES (current_setting('test.outcome')::uuid,current_setting('test.fingerprint'),0) ON CONFLICT DO NOTHING;
DO $$ BEGIN
 IF (SELECT count(*) FROM facodi.school_outcome_review_checks)<>1 THEN RAISE EXCEPTION 'Idempotence failed'; END IF;
END $$;

SELECT set_config('request.jwt.claim.sub','7cdd8000-7cab-4a01-8b5c-000000000012',true);
SELECT set_config('request.jwt.claims','{"sub":"7cdd8000-7cab-4a01-8b5c-000000000012","role":"authenticated","is_anonymous":false}',true);
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM facodi.school_outcome_review_checks) THEN RAISE EXCEPTION 'Cross-owner read'; END IF;
 DELETE FROM facodi.school_outcome_review_checks;
 IF FOUND THEN RAISE EXCEPTION 'Cross-owner delete'; END IF;
END $$;
INSERT INTO facodi.school_outcome_review_checks(outcome_id,content_fingerprint,criterion_index)
VALUES (current_setting('test.outcome')::uuid,current_setting('test.fingerprint'),0);
SELECT set_config('request.jwt.claims','{"sub":"7cdd8000-7cab-4a01-8b5c-000000000012","role":"authenticated","is_anonymous":true}',true);
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM facodi.school_outcome_review_checks) OR facodi.school_outcome_review_fingerprint_v1(current_setting('test.outcome')::uuid) IS NOT NULL OR facodi.school_outcome_review_context_v1(current_setting('test.outcome')::uuid) IS NOT NULL THEN RAISE EXCEPTION 'Anonymous-auth visibility'; END IF;
 BEGIN
  INSERT INTO facodi.school_outcome_review_checks(outcome_id,content_fingerprint,criterion_index)
  VALUES (current_setting('test.outcome')::uuid,current_setting('test.fingerprint'),1);
  RAISE EXCEPTION 'Anonymous-auth write';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;

RESET ROLE;
-- Verify eligibility is withdrawn even when an existing learner has checked a criterion.
SAVEPOINT hidden_course;
UPDATE facodi.courses SET published=false WHERE id IN (SELECT course_id FROM facodi.curricular_units WHERE learning_object_id=(SELECT learning_object_id FROM facodi.learning_outcomes WHERE id=current_setting('test.outcome')::uuid));
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','7cdd8000-7cab-4a01-8b5c-000000000011',true);
SELECT set_config('request.jwt.claims','{"sub":"7cdd8000-7cab-4a01-8b5c-000000000011","role":"authenticated","is_anonymous":false}',true);
DO $$ BEGIN
 IF facodi.school_outcome_review_fingerprint_v1(current_setting('test.outcome')::uuid) IS NOT NULL OR facodi.school_outcome_review_context_v1(current_setting('test.outcome')::uuid) IS NOT NULL THEN RAISE EXCEPTION 'hidden_course: ineligible outcome accepted'; END IF;
 BEGIN
  INSERT INTO facodi.school_outcome_review_checks(outcome_id,content_fingerprint,criterion_index)
  VALUES (current_setting('test.outcome')::uuid,current_setting('test.fingerprint'),1);
  RAISE EXCEPTION 'hidden_course: ineligible write accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
ROLLBACK TO SAVEPOINT hidden_course;
RELEASE SAVEPOINT hidden_course;

SAVEPOINT hidden_unit;
UPDATE facodi.curricular_units SET published=false WHERE learning_object_id=(SELECT learning_object_id FROM facodi.learning_outcomes WHERE id=current_setting('test.outcome')::uuid);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','7cdd8000-7cab-4a01-8b5c-000000000011',true);
SELECT set_config('request.jwt.claims','{"sub":"7cdd8000-7cab-4a01-8b5c-000000000011","role":"authenticated","is_anonymous":false}',true);
DO $$ BEGIN
 IF facodi.school_outcome_review_fingerprint_v1(current_setting('test.outcome')::uuid) IS NOT NULL OR facodi.school_outcome_review_context_v1(current_setting('test.outcome')::uuid) IS NOT NULL THEN RAISE EXCEPTION 'hidden_unit: ineligible outcome accepted'; END IF;
 BEGIN
  INSERT INTO facodi.school_outcome_review_checks(outcome_id,content_fingerprint,criterion_index)
  VALUES (current_setting('test.outcome')::uuid,current_setting('test.fingerprint'),1);
  RAISE EXCEPTION 'hidden_unit: ineligible write accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
ROLLBACK TO SAVEPOINT hidden_unit;
RELEASE SAVEPOINT hidden_unit;

SAVEPOINT hidden_parent;
UPDATE facodi.learning_objects SET published=false WHERE id=(SELECT learning_object_id FROM facodi.learning_outcomes WHERE id=current_setting('test.outcome')::uuid);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','7cdd8000-7cab-4a01-8b5c-000000000011',true);
SELECT set_config('request.jwt.claims','{"sub":"7cdd8000-7cab-4a01-8b5c-000000000011","role":"authenticated","is_anonymous":false}',true);
DO $$ BEGIN
 IF facodi.school_outcome_review_fingerprint_v1(current_setting('test.outcome')::uuid) IS NOT NULL OR facodi.school_outcome_review_context_v1(current_setting('test.outcome')::uuid) IS NOT NULL THEN RAISE EXCEPTION 'hidden_parent: ineligible outcome accepted'; END IF;
 BEGIN
  INSERT INTO facodi.school_outcome_review_checks(outcome_id,content_fingerprint,criterion_index)
  VALUES (current_setting('test.outcome')::uuid,current_setting('test.fingerprint'),1);
  RAISE EXCEPTION 'hidden_parent: ineligible write accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
ROLLBACK TO SAVEPOINT hidden_parent;
RELEASE SAVEPOINT hidden_parent;

SAVEPOINT withdrawn_reference;
UPDATE facodi.learning_objects SET published=false WHERE id=(SELECT (metadata->>'assessment_resource_object_id')::uuid FROM facodi.learning_outcomes WHERE id=current_setting('test.outcome')::uuid);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','7cdd8000-7cab-4a01-8b5c-000000000011',true);
SELECT set_config('request.jwt.claims','{"sub":"7cdd8000-7cab-4a01-8b5c-000000000011","role":"authenticated","is_anonymous":false}',true);
DO $$ BEGIN
 IF facodi.school_outcome_review_fingerprint_v1(current_setting('test.outcome')::uuid) IS NOT NULL OR facodi.school_outcome_review_context_v1(current_setting('test.outcome')::uuid) IS NOT NULL THEN RAISE EXCEPTION 'withdrawn_reference: ineligible outcome accepted'; END IF;
 BEGIN
  INSERT INTO facodi.school_outcome_review_checks(outcome_id,content_fingerprint,criterion_index)
  VALUES (current_setting('test.outcome')::uuid,current_setting('test.fingerprint'),1);
  RAISE EXCEPTION 'withdrawn_reference: ineligible write accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
ROLLBACK TO SAVEPOINT withdrawn_reference;
RELEASE SAVEPOINT withdrawn_reference;

SAVEPOINT wrong_scope;
UPDATE facodi.learning_object_relations SET metadata=jsonb_set(metadata,'{review_scope}','"private_review"'::jsonb) WHERE id=(SELECT (metadata->>'assessment_resource_relation_id')::uuid FROM facodi.learning_outcomes WHERE id=current_setting('test.outcome')::uuid);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','7cdd8000-7cab-4a01-8b5c-000000000011',true);
SELECT set_config('request.jwt.claims','{"sub":"7cdd8000-7cab-4a01-8b5c-000000000011","role":"authenticated","is_anonymous":false}',true);
DO $$ BEGIN
 IF facodi.school_outcome_review_fingerprint_v1(current_setting('test.outcome')::uuid) IS NOT NULL OR facodi.school_outcome_review_context_v1(current_setting('test.outcome')::uuid) IS NOT NULL THEN RAISE EXCEPTION 'wrong_scope: ineligible outcome accepted'; END IF;
 BEGIN
  INSERT INTO facodi.school_outcome_review_checks(outcome_id,content_fingerprint,criterion_index)
  VALUES (current_setting('test.outcome')::uuid,current_setting('test.fingerprint'),1);
  RAISE EXCEPTION 'wrong_scope: ineligible write accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
ROLLBACK TO SAVEPOINT wrong_scope;
RELEASE SAVEPOINT wrong_scope;

SAVEPOINT wrong_mechanism;
UPDATE facodi.learning_object_relations SET created_by_mechanism='private_editorial' WHERE id=(SELECT (metadata->>'assessment_resource_relation_id')::uuid FROM facodi.learning_outcomes WHERE id=current_setting('test.outcome')::uuid);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','7cdd8000-7cab-4a01-8b5c-000000000011',true);
SELECT set_config('request.jwt.claims','{"sub":"7cdd8000-7cab-4a01-8b5c-000000000011","role":"authenticated","is_anonymous":false}',true);
DO $$ BEGIN
 IF facodi.school_outcome_review_fingerprint_v1(current_setting('test.outcome')::uuid) IS NOT NULL OR facodi.school_outcome_review_context_v1(current_setting('test.outcome')::uuid) IS NOT NULL THEN RAISE EXCEPTION 'wrong_mechanism: ineligible outcome accepted'; END IF;
 BEGIN
  INSERT INTO facodi.school_outcome_review_checks(outcome_id,content_fingerprint,criterion_index)
  VALUES (current_setting('test.outcome')::uuid,current_setting('test.fingerprint'),1);
  RAISE EXCEPTION 'wrong_mechanism: ineligible write accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
ROLLBACK TO SAVEPOINT wrong_mechanism;
RELEASE SAVEPOINT wrong_mechanism;

SAVEPOINT unapproved_relation;
UPDATE facodi.learning_object_relations SET metadata=jsonb_set(metadata,'{review_status}','"pending"'::jsonb) WHERE id=(SELECT (metadata->>'assessment_resource_relation_id')::uuid FROM facodi.learning_outcomes WHERE id=current_setting('test.outcome')::uuid);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','7cdd8000-7cab-4a01-8b5c-000000000011',true);
SELECT set_config('request.jwt.claims','{"sub":"7cdd8000-7cab-4a01-8b5c-000000000011","role":"authenticated","is_anonymous":false}',true);
DO $$ BEGIN
 IF facodi.school_outcome_review_fingerprint_v1(current_setting('test.outcome')::uuid) IS NOT NULL OR facodi.school_outcome_review_context_v1(current_setting('test.outcome')::uuid) IS NOT NULL THEN RAISE EXCEPTION 'unapproved_relation: ineligible outcome accepted'; END IF;
 BEGIN
  INSERT INTO facodi.school_outcome_review_checks(outcome_id,content_fingerprint,criterion_index)
  VALUES (current_setting('test.outcome')::uuid,current_setting('test.fingerprint'),1);
  RAISE EXCEPTION 'unapproved_relation: ineligible write accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
ROLLBACK TO SAVEPOINT unapproved_relation;
RELEASE SAVEPOINT unapproved_relation;

SAVEPOINT malformed_relation_id;
UPDATE facodi.learning_outcomes SET metadata=jsonb_set(metadata,'{assessment_resource_relation_id}','"not-a-uuid"'::jsonb) WHERE id=current_setting('test.outcome')::uuid;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','7cdd8000-7cab-4a01-8b5c-000000000011',true);
SELECT set_config('request.jwt.claims','{"sub":"7cdd8000-7cab-4a01-8b5c-000000000011","role":"authenticated","is_anonymous":false}',true);
DO $$ BEGIN
 IF facodi.school_outcome_review_fingerprint_v1(current_setting('test.outcome')::uuid) IS NOT NULL OR facodi.school_outcome_review_context_v1(current_setting('test.outcome')::uuid) IS NOT NULL THEN RAISE EXCEPTION 'malformed_relation_id: ineligible outcome accepted'; END IF;
 BEGIN
  INSERT INTO facodi.school_outcome_review_checks(outcome_id,content_fingerprint,criterion_index)
  VALUES (current_setting('test.outcome')::uuid,current_setting('test.fingerprint'),1);
  RAISE EXCEPTION 'malformed_relation_id: ineligible write accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
ROLLBACK TO SAVEPOINT malformed_relation_id;
RELEASE SAVEPOINT malformed_relation_id;

SAVEPOINT malformed_criteria;
UPDATE facodi.learning_outcomes SET metadata=jsonb_set(metadata,'{facodi_formative_review_v1,criteria}','{"invalid":true}'::jsonb) WHERE id=current_setting('test.outcome')::uuid;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','7cdd8000-7cab-4a01-8b5c-000000000011',true);
SELECT set_config('request.jwt.claims','{"sub":"7cdd8000-7cab-4a01-8b5c-000000000011","role":"authenticated","is_anonymous":false}',true);
DO $$ BEGIN
 IF facodi.school_outcome_review_fingerprint_v1(current_setting('test.outcome')::uuid) IS NOT NULL OR facodi.school_outcome_review_context_v1(current_setting('test.outcome')::uuid) IS NOT NULL THEN RAISE EXCEPTION 'malformed_criteria: ineligible outcome accepted'; END IF;
 BEGIN
  INSERT INTO facodi.school_outcome_review_checks(outcome_id,content_fingerprint,criterion_index)
  VALUES (current_setting('test.outcome')::uuid,current_setting('test.fingerprint'),1);
  RAISE EXCEPTION 'malformed_criteria: ineligible write accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
ROLLBACK TO SAVEPOINT malformed_criteria;
RELEASE SAVEPOINT malformed_criteria;

-- Simulate editorial revision on the isolated catalog; previous checks must not count for the new version.
UPDATE facodi.learning_outcomes SET metadata=jsonb_set(metadata,'{facodi_formative_review_v1,criteria,0}',to_jsonb('Revised criterion for isolated regression'::text))
 WHERE id=current_setting('test.outcome')::uuid;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','7cdd8000-7cab-4a01-8b5c-000000000011',true);
SELECT set_config('request.jwt.claims','{"sub":"7cdd8000-7cab-4a01-8b5c-000000000011","role":"authenticated","is_anonymous":false}',true);
DO $$ DECLARE fresh text; BEGIN
 fresh:=facodi.school_outcome_review_fingerprint_v1(current_setting('test.outcome')::uuid);
 IF fresh IS NULL OR fresh=current_setting('test.fingerprint') THEN RAISE EXCEPTION 'Content revision not detected'; END IF;
 IF facodi.school_outcome_review_context_v1(current_setting('test.outcome')::uuid)->>'content_fingerprint' IS DISTINCT FROM fresh
 OR facodi.school_outcome_review_context_v1(current_setting('test.outcome')::uuid)->'criteria'->>0 IS DISTINCT FROM 'Revised criterion for isolated regression'
 THEN RAISE EXCEPTION 'Revised context mismatch'; END IF;
 IF EXISTS(SELECT 1 FROM facodi.school_outcome_review_checks WHERE content_fingerprint=fresh) THEN RAISE EXCEPTION 'Stale check counted'; END IF;
 IF (SELECT count(*) FROM facodi.school_outcome_review_checks)<>1 THEN RAISE EXCEPTION 'Owner isolation failed'; END IF;
 DELETE FROM facodi.school_outcome_review_checks WHERE outcome_id=current_setting('test.outcome')::uuid;
 IF NOT FOUND THEN RAISE EXCEPTION 'Owner reset failed'; END IF;
END $$;
SELECT set_config('request.jwt.claim.sub','7cdd8000-7cab-4a01-8b5c-000000000012',true);
SELECT set_config('request.jwt.claims','{"sub":"7cdd8000-7cab-4a01-8b5c-000000000012","role":"authenticated","is_anonymous":false}',true);
DO $$ BEGIN
 IF (SELECT count(*) FROM facodi.school_outcome_review_checks)<>1 THEN RAISE EXCEPTION 'Reset affected other owner'; END IF;
END $$;
RESET ROLE;
ROLLBACK;
