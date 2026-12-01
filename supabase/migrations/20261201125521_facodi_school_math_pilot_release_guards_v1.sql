-- FACODI Escola mathematics pilot: install tested guards, no content release.
-- Sources: #503 #504 #510 #513, merged 1ca22d1d; operator functions remain temporary.
SET LOCAL lock_timeout='3s';
SET LOCAL statement_timeout='30s';
DO $pre$
BEGIN
 IF (SELECT count(*) FROM facodi.courses WHERE school='FACODI Escola')<>2
 OR EXISTS(SELECT 1 FROM facodi.courses WHERE school='FACODI Escola' AND (published OR status='active'))
 OR EXISTS(SELECT 1 FROM facodi.learning_objects WHERE object_type='module' AND metadata->>'batch'='facodi_escola_pt_br_v1' AND (published OR status='active'))
 OR (SELECT count(*) FROM facodi.learning_objects WHERE object_type='module' AND metadata->>'batch'='facodi_escola_pt_br_v1')<>121
 THEN RAISE EXCEPTION 'School pilot baseline changed; inspect before deployment'; END IF;
 IF EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='facodi' AND policyname IN ('facodi_public_read_reviewed_school_math_pilot_links','facodi_guard_school_math_pilot_current_content'))
 OR EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='facodi.course_editorial_review_decisions'::regclass AND tgname='guard_school_pilot_review_insert_v1' AND NOT tgisinternal)
 OR to_regprocedure('facodi.guard_school_pilot_review_insert_v1()') IS NOT NULL
 THEN RAISE EXCEPTION 'Pilot guard already present; inspect migration history'; END IF;
 IF (SELECT prosrc FROM pg_proc WHERE oid='facodi.list_editor_school_review_queue_v1(uuid)'::regprocedure) IS DISTINCT FROM $oldq$
 SELECT t.course_id,t.module_id,t.module_slug,t.item_title,t.school_years,t.content_fingerprint,t.review_content,
  recent.decision,recent.review_note,recent.reviewed_at
 FROM facodi.list_editor_school_review_targets_v1(p_course_id) t
 LEFT JOIN LATERAL (
  SELECT d.decision,d.review_note,d.reviewed_at,d.metadata
  FROM facodi.course_editorial_review_decisions d
  WHERE d.course_id=t.course_id AND d.target_object_id=t.module_id AND d.issue_kind='study_module'
   AND d.issue_key='escola-v1:module:'||t.module_slug
  ORDER BY d.reviewed_at DESC,d.id DESC LIMIT 1
 ) recent ON recent.metadata->>'content_fingerprint'=t.content_fingerprint
  AND recent.metadata->>'scope'='school_original_module_content_v1'
 ORDER BY t.school_years,t.item_title,t.module_slug;
$oldq$
 OR (SELECT prosrc FROM pg_proc WHERE oid='facodi.record_editor_school_review_v1(uuid,text,text,text,text)'::regprocedure) IS DISTINCT FROM $oldr$
DECLARE target record; result_id uuid;
BEGIN
 IF (SELECT auth.uid()) IS NULL OR NOT (SELECT facodi.is_facodi_editor())
  OR coalesce((SELECT auth.jwt()->>'is_anonymous')='true',false)
 THEN RAISE EXCEPTION 'FACODI editorial role required' USING ERRCODE='42501'; END IF;
 IF p_decision IS NULL OR p_decision NOT IN ('editorial_verified','revision_required','not_suitable')
  OR length(btrim(coalesce(p_review_note,''))) NOT BETWEEN 8 AND 2000
 THEN RAISE EXCEPTION 'Invalid editorial decision or note' USING ERRCODE='22023'; END IF;
 SELECT * INTO target FROM facodi.list_editor_school_review_targets_v1(p_course_id) t
 WHERE t.module_slug=p_module_slug;
 IF NOT FOUND OR target.content_fingerprint IS DISTINCT FROM p_expected_fingerprint
 THEN RAISE EXCEPTION 'School module unavailable or content changed; reload before reviewing' USING ERRCODE='22023'; END IF;
 INSERT INTO facodi.course_editorial_review_decisions(course_id,issue_key,target_object_id,issue_kind,decision,review_note,reviewed_by,metadata)
 VALUES (target.course_id,'escola-v1:module:'||target.module_slug,target.module_id,'study_module',p_decision,btrim(p_review_note),(SELECT auth.uid()),
  jsonb_build_object('recorded_via','record_editor_school_review_v1','scope','school_original_module_content_v1','content_fingerprint',target.content_fingerprint,'does_not_automatically_change_publication',true))
 RETURNING id INTO result_id;
 RETURN result_id;
END;
$oldr$
 THEN RAISE EXCEPTION 'Editorial function baseline changed'; END IF;
 IF NOT (SELECT bool_and(relrowsecurity) FROM pg_class WHERE oid IN ('facodi.learning_objects'::regclass,'facodi.learning_object_relations'::regclass,'facodi.course_editorial_review_decisions'::regclass))
 THEN RAISE EXCEPTION 'Required RLS not enabled'; END IF;
END $pre$;

-- REVIEW-ONLY: narrower pilot visibility proposal. No UPDATE/INSERT policy, no release action.
-- Run only in isolated fixture until approved and versioned as a migration.
CREATE POLICY facodi_public_read_reviewed_school_math_pilot_links ON facodi.learning_object_relations
 FOR SELECT TO anon,authenticated USING (
 relation_type='contains'
 AND created_by_mechanism='school_curriculum_release_v1'
 AND metadata->>'batch'='facodi_escola_pt_br_v1'
 AND metadata->>'review_status'='approved'
 AND metadata->>'review_scope'='school_curriculum_module_review_v1'
 AND metadata->>'publication_scope'='original_school_math_pilot'
 AND EXISTS (
 SELECT 1 FROM facodi.curricular_units u
 JOIN facodi.courses c ON c.id=u.course_id
 JOIN facodi.learning_objects p ON p.id=u.learning_object_id
 JOIN facodi.learning_objects cp ON cp.id=c.learning_object_id
 JOIN facodi.learning_objects m ON m.id=learning_object_relations.child_object_id
 WHERE p.id=learning_object_relations.parent_object_id
 AND c.school='FACODI Escola'
 AND c.metadata->>'batch'='facodi_escola_pt_br_v1'
 AND u.metadata->>'batch'='facodi_escola_pt_br_v1'
 AND cp.metadata->>'batch'='facodi_escola_pt_br_v1'
 AND p.metadata->>'batch'='facodi_escola_pt_br_v1'
 AND m.metadata->>'batch'='facodi_escola_pt_br_v1'
 AND m.metadata->>'pilot_math_batch'='escola_math_pilot_v1'
 AND m.metadata->>'pilot_readiness_batch'='escola_math_readiness_v1'
 AND m.metadata->>'school_release_scope'='original_school_math_pilot'
 AND m.metadata->>'school_release_fingerprint' = learning_object_relations.metadata->>'content_fingerprint'
 AND m.metadata->>'school_release_fingerprint' = encode(sha256(convert_to(jsonb_build_object('title',m.title,'description',m.description,'language',m.language,'objectives',m.objectives,'concept_note',m.metadata->'concept_note','activity_prompt',m.metadata->'activity_prompt','suggested_deliverable',m.metadata->'suggested_deliverable','self_review_criteria',m.metadata->'self_review_criteria','worked_solution',m.metadata->'worked_solution','formative_quiz',m.metadata->'formative_quiz')::text,'UTF8')),'hex')
 AND c.status='active' AND c.published AND cp.object_type='course' AND cp.status='active' AND cp.published
 AND u.status='active' AND u.published AND p.object_type='curricular_unit' AND p.status='active' AND p.published
 AND m.object_type='module' AND m.status='active' AND m.published
 AND (c.slug,u.slug,m.slug) IN (
 ('ensino-secundario-portugal','ensino-secundario-portugal-10-matematica-a','facodi-escola-pratica-pt-10-matematica-a-funcoes'),
 ('ensino-secundario-portugal','ensino-secundario-portugal-11-matematica-a','facodi-escola-pratica-pt-11-matematica-a-sucessoes'),
 ('ensino-secundario-portugal','ensino-secundario-portugal-12-matematica-a','facodi-escola-pratica-pt-12-matematica-a-exponenciais'),
 ('ensino-medio-brasil','ensino-medio-brasil-1-matematica','facodi-escola-pratica-br-1-matematica-funcoes'),
 ('ensino-medio-brasil','ensino-medio-brasil-2-matematica','facodi-escola-pratica-br-2-matematica-estatistica'),
 ('ensino-medio-brasil','ensino-medio-brasil-3-matematica','facodi-escola-pratica-br-3-matematica-volumes')
 )
 )
 );


-- REVIEW ONLY. Exact pilot module direct access guard; does not grant access.
-- All non-pilot objects retain existing permissive policies. Editors retain their existing private access.
CREATE POLICY facodi_guard_school_math_pilot_current_content ON facodi.learning_objects
 AS RESTRICTIVE FOR SELECT TO anon,authenticated USING (
 CASE WHEN object_type='module' AND slug IN ('facodi-escola-pratica-pt-10-matematica-a-funcoes','facodi-escola-pratica-pt-11-matematica-a-sucessoes','facodi-escola-pratica-pt-12-matematica-a-exponenciais','facodi-escola-pratica-br-1-matematica-funcoes','facodi-escola-pratica-br-2-matematica-estatistica','facodi-escola-pratica-br-3-matematica-volumes')
 THEN coalesce(current_user='authenticated' AND (SELECT auth.uid()) IS NOT NULL AND (SELECT facodi.is_facodi_editor()) AND NOT coalesce((SELECT auth.jwt()->>'is_anonymous')='true',false),false)
 OR coalesce(metadata->>'batch'='facodi_escola_pt_br_v1'
 AND metadata->>'school_release_scope'='original_school_math_pilot'
 AND source_type='generated' AND source_url IS NULL
 AND metadata->>'school_release_fingerprint' = encode(sha256(convert_to(jsonb_build_object('title',title,'description',description,'language',language,'objectives',objectives,'concept_note',metadata->'concept_note','activity_prompt',metadata->'activity_prompt','suggested_deliverable',metadata->'suggested_deliverable','self_review_criteria',metadata->'self_review_criteria','worked_solution',metadata->'worked_solution','formative_quiz',metadata->'formative_quiz')::text,'UTF8')),'hex'),false)
 ELSE true END
 );


-- REVIEW ONLY: preserve existing invoker RPC and grants; test in disposable schema.
-- Old approval must not appear current after an unchanged-content withdrawal.
CREATE OR REPLACE FUNCTION facodi.list_editor_school_review_queue_v1(p_course_id uuid)
RETURNS TABLE(course_id uuid,module_id uuid,module_slug text,item_title text,school_years integer[],content_fingerprint text,review_content jsonb,latest_editorial_decision text,latest_editorial_note text,last_reviewed_at timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=facodi,pg_temp
AS $fn$
 SELECT t.course_id,t.module_id,t.module_slug,t.item_title,t.school_years,t.content_fingerprint,t.review_content,
  recent.decision,recent.review_note,recent.reviewed_at
 FROM facodi.list_editor_school_review_targets_v1(p_course_id) t
 JOIN facodi.learning_objects m ON m.id=t.module_id
 LEFT JOIN LATERAL (
  SELECT d.decision,d.review_note,d.reviewed_at,d.metadata
  FROM facodi.course_editorial_review_decisions d
  WHERE d.course_id=t.course_id AND d.target_object_id=t.module_id AND d.issue_kind='study_module'
   AND d.issue_key='escola-v1:module:'||t.module_slug
  ORDER BY d.reviewed_at DESC,d.id DESC LIMIT 1
 ) recent ON recent.metadata->>'content_fingerprint'=t.content_fingerprint
  AND recent.metadata->>'scope'='school_original_module_content_v1'
  AND CASE WHEN m.metadata ? 'school_withdrawn_at'
   THEN recent.reviewed_at > (m.metadata->>'school_withdrawn_at')::timestamptz ELSE true END
 ORDER BY t.school_years,t.item_title,t.module_slug;
$fn$;
REVOKE ALL ON FUNCTION facodi.list_editor_school_review_queue_v1(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION facodi.list_editor_school_review_queue_v1(uuid) TO authenticated;



-- REVIEW ONLY: validate waiting review race, including direct authenticated INSERT.
-- No SECURITY DEFINER, no new grants, no changes to Ifes or non-pilot modules.
CREATE OR REPLACE FUNCTION facodi.record_editor_school_review_v1(p_course_id uuid,p_module_slug text,p_expected_fingerprint text,p_decision text,p_review_note text)
RETURNS uuid LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path=facodi,pg_temp
AS $fn$
DECLARE target record; result_id uuid;
BEGIN
 IF (SELECT auth.uid()) IS NULL OR NOT (SELECT facodi.is_facodi_editor())
  OR coalesce((SELECT auth.jwt()->>'is_anonymous')='true',false)
 THEN RAISE EXCEPTION 'FACODI editorial role required' USING ERRCODE='42501'; END IF;
 IF p_decision IS NULL OR p_decision NOT IN ('editorial_verified','revision_required','not_suitable')
  OR length(btrim(coalesce(p_review_note,''))) NOT BETWEEN 8 AND 2000
 THEN RAISE EXCEPTION 'Invalid editorial decision or note' USING ERRCODE='22023'; END IF;
 -- Acquire the ledger write lock before reading the draft. The release
 -- operator holds a conflicting lock until its transaction commits.
 IF p_module_slug IN ('facodi-escola-pratica-pt-10-matematica-a-funcoes','facodi-escola-pratica-pt-11-matematica-a-sucessoes','facodi-escola-pratica-pt-12-matematica-a-exponenciais','facodi-escola-pratica-br-1-matematica-funcoes','facodi-escola-pratica-br-2-matematica-estatistica','facodi-escola-pratica-br-3-matematica-volumes') THEN
  LOCK TABLE facodi.course_editorial_review_decisions IN ROW EXCLUSIVE MODE;
 END IF;
 SELECT * INTO target FROM facodi.list_editor_school_review_targets_v1(p_course_id) t
 WHERE t.module_slug=p_module_slug;
 IF NOT FOUND OR target.content_fingerprint IS DISTINCT FROM p_expected_fingerprint
 THEN RAISE EXCEPTION 'School module unavailable or content changed; reload before reviewing' USING ERRCODE='22023'; END IF;
 INSERT INTO facodi.course_editorial_review_decisions(course_id,issue_key,target_object_id,issue_kind,decision,review_note,reviewed_by,metadata)
 VALUES (target.course_id,'escola-v1:module:'||target.module_slug,target.module_id,'study_module',p_decision,btrim(p_review_note),(SELECT auth.uid()),
  jsonb_build_object('recorded_via','record_editor_school_review_v1','scope','school_original_module_content_v1','content_fingerprint',target.content_fingerprint,'does_not_automatically_change_publication',true))
 RETURNING id INTO result_id;
 RETURN result_id;
END;
$fn$;
REVOKE ALL ON FUNCTION facodi.record_editor_school_review_v1(uuid,text,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION facodi.record_editor_school_review_v1(uuid,text,text,text,text) TO authenticated;


-- Direct INSERT can bypass the RPC; after obtaining the ledger write lock,
-- recheck the exact draft row under a row lock. Existing INSERT RLS still
-- validates identity, graph membership, metadata and fingerprint.
CREATE FUNCTION facodi.guard_school_pilot_review_insert_v1()
RETURNS trigger LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path=facodi,pg_temp AS $fn$
DECLARE m record;
BEGIN
 IF NEW.issue_kind IS DISTINCT FROM 'study_module' OR NEW.issue_key NOT IN (
 'escola-v1:module:facodi-escola-pratica-pt-10-matematica-a-funcoes',
 'escola-v1:module:facodi-escola-pratica-pt-11-matematica-a-sucessoes',
 'escola-v1:module:facodi-escola-pratica-pt-12-matematica-a-exponenciais',
 'escola-v1:module:facodi-escola-pratica-br-1-matematica-funcoes',
 'escola-v1:module:facodi-escola-pratica-br-2-matematica-estatistica',
 'escola-v1:module:facodi-escola-pratica-br-3-matematica-volumes') THEN RETURN NEW; END IF;
 SELECT * INTO m FROM facodi.learning_objects WHERE id=NEW.target_object_id
 AND object_type='module' AND 'escola-v1:module:'||slug=NEW.issue_key FOR UPDATE;
 IF NOT FOUND OR m.status IS DISTINCT FROM 'draft' OR m.published
 OR (m.metadata ? 'school_withdrawn_at' AND NEW.reviewed_at <= (m.metadata->>'school_withdrawn_at')::timestamptz)
 THEN RAISE EXCEPTION 'Pilot review requires current withdrawn/draft content; reload' USING ERRCODE='22023'; END IF;
 RETURN NEW;
END $fn$;
REVOKE ALL ON FUNCTION facodi.guard_school_pilot_review_insert_v1() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER guard_school_pilot_review_insert_v1 BEFORE INSERT ON facodi.course_editorial_review_decisions
FOR EACH ROW EXECUTE FUNCTION facodi.guard_school_pilot_review_insert_v1();
