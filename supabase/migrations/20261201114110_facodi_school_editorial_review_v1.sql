SET LOCAL lock_timeout='3s';
DO $preflight$
BEGIN
 IF to_regprocedure('facodi.list_editor_school_review_targets_v1(uuid)') IS NOT NULL
 OR to_regprocedure('facodi.list_editor_school_review_queue_v1(uuid)') IS NOT NULL
 OR to_regprocedure('facodi.record_editor_school_review_v1(uuid,text,text,text,text)') IS NOT NULL
 OR EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='facodi' AND policyname='facodi_editor_insert_school_module_reviews')
 OR NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='facodi.course_editorial_review_decisions'::regclass AND conname='course_editorial_review_decisions_issue_key_check' AND pg_get_constraintdef(oid) LIKE '%ifes-admin26:%' AND pg_get_constraintdef(oid) NOT LIKE '%escola-v1:%')
 THEN RAISE EXCEPTION 'Editorial deployment preflight differs from tested schema'; END IF;
END $preflight$;
-- Validated by PRs #492, #493, #496, #498 and #500; scoped editorial access only.
-- Retain Ifes policies, constraints, RPC signatures and grants. No publication or source approval.
CREATE FUNCTION facodi.list_editor_school_review_targets_v1(p_course_id uuid)
RETURNS TABLE(course_id uuid, module_id uuid, module_slug text, item_title text, school_years integer[], content_fingerprint text, review_content jsonb)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=facodi,pg_temp
AS $fn$
 WITH targets AS (
  SELECT c.id AS course_id,m.id AS module_id,m.slug AS module_slug,m.title AS item_title,
   array_agg(DISTINCT u.year::integer ORDER BY u.year::integer) AS school_years,
   jsonb_build_object('title',m.title,'description',m.description,'language',m.language,'objectives',m.objectives,
    'concept_note',m.metadata->'concept_note','activity_prompt',m.metadata->'activity_prompt',
    'suggested_deliverable',m.metadata->'suggested_deliverable','self_review_criteria',m.metadata->'self_review_criteria',
    'worked_solution',m.metadata->'worked_solution','formative_quiz',m.metadata->'formative_quiz') AS review_content
  FROM facodi.courses c
  JOIN facodi.curricular_units u ON u.course_id=c.id
  JOIN facodi.learning_object_relations e ON e.parent_object_id=u.learning_object_id AND e.relation_type='contains'
  JOIN facodi.learning_objects m ON m.id=e.child_object_id
  WHERE c.id=p_course_id AND c.school='FACODI Escola'
   AND ((c.code='FACODI-ESCOLA-PT' AND c.slug='ensino-secundario-portugal' AND c.metadata->>'country'='PT')
    OR (c.code='FACODI-ESCOLA-BR' AND c.slug='ensino-medio-brasil' AND c.metadata->>'country'='BR'))
   AND ((c.status='draft' AND NOT c.published) OR (c.status='active' AND c.published))
   AND u.status IN ('draft','active')
   AND c.metadata->>'batch'='facodi_escola_pt_br_v1' AND u.metadata->>'batch'='facodi_escola_pt_br_v1'
   AND e.metadata->>'batch'='facodi_escola_pt_br_v1' AND m.metadata->>'batch'='facodi_escola_pt_br_v1'
   AND m.object_type='module' AND m.status='draft' AND NOT m.published
   AND m.metadata ?& array['concept_note','activity_prompt','suggested_deliverable','self_review_criteria','worked_solution','formative_quiz']
   AND (SELECT auth.uid()) IS NOT NULL AND (SELECT facodi.is_facodi_editor())
   AND NOT coalesce((SELECT auth.jwt()->>'is_anonymous')='true',false)
  GROUP BY c.id,m.id
 )
 SELECT t.course_id,t.module_id,t.module_slug,t.item_title,t.school_years,
  encode(sha256(convert_to(t.review_content::text,'UTF8')),'hex'),t.review_content
 FROM targets t;
$fn$;
REVOKE ALL ON FUNCTION facodi.list_editor_school_review_targets_v1(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION facodi.list_editor_school_review_targets_v1(uuid) TO authenticated;

-- Existing check currently accepts only ifes-admin26. Extend exactly this prefix; preserve old predicate.
ALTER TABLE facodi.course_editorial_review_decisions
 DROP CONSTRAINT course_editorial_review_decisions_issue_key_check,
 ADD CONSTRAINT course_editorial_review_decisions_issue_key_check CHECK (
  length(issue_key) BETWEEN 10 AND 200 AND
  (issue_key LIKE 'ifes-admin26:%' OR issue_key LIKE 'escola-v1:module:%')
 );

-- New INSERT policy is additive; existing Ifes policy remains unchanged.
CREATE POLICY facodi_editor_insert_school_module_reviews ON facodi.course_editorial_review_decisions
 FOR INSERT TO authenticated WITH CHECK (
  reviewed_by=(SELECT auth.uid()) AND (SELECT auth.uid()) IS NOT NULL
  AND (SELECT facodi.is_facodi_editor())
  AND NOT coalesce((SELECT auth.jwt()->>'is_anonymous')='true',false)
  AND issue_kind='study_module' AND reviewed_at=transaction_timestamp()
  AND EXISTS (
   SELECT 1 FROM facodi.list_editor_school_review_targets_v1(course_editorial_review_decisions.course_id) t
   WHERE t.module_id=course_editorial_review_decisions.target_object_id
    AND course_editorial_review_decisions.issue_key='escola-v1:module:'||t.module_slug
    AND course_editorial_review_decisions.metadata=jsonb_build_object(
     'recorded_via','record_editor_school_review_v1',
     'scope','school_original_module_content_v1',
     'content_fingerprint',t.content_fingerprint,
     'does_not_automatically_change_publication',true)
  )
 );

CREATE FUNCTION facodi.list_editor_school_review_queue_v1(p_course_id uuid)
RETURNS TABLE(course_id uuid,module_id uuid,module_slug text,item_title text,school_years integer[],content_fingerprint text,review_content jsonb,latest_editorial_decision text,latest_editorial_note text,last_reviewed_at timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=facodi,pg_temp
AS $fn$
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
$fn$;
REVOKE ALL ON FUNCTION facodi.list_editor_school_review_queue_v1(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION facodi.list_editor_school_review_queue_v1(uuid) TO authenticated;

CREATE FUNCTION facodi.record_editor_school_review_v1(p_course_id uuid,p_module_slug text,p_expected_fingerprint text,p_decision text,p_review_note text)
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
