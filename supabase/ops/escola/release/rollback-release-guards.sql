-- REVIEW ONLY: rollback candidate for deployed 20261201125521.
-- Run only with explicit operator authorization, after withdrawing all pilot modules.
-- Do not remove historical editorial decisions or manipulate migration history.
SET LOCAL lock_timeout='3s';
SET LOCAL statement_timeout='30s';
DO $check$
BEGIN
 IF EXISTS(SELECT 1 FROM facodi.courses WHERE school='FACODI Escola' AND (published OR status='active'))
 OR EXISTS(SELECT 1 FROM facodi.learning_objects WHERE object_type='module' AND metadata->>'batch'='facodi_escola_pt_br_v1' AND (published OR status='active' OR metadata ? 'school_withdrawn_at'))
 THEN RAISE EXCEPTION 'Pilot content released or previously withdrawn: do not remove protections'; END IF;
END $check$;
DROP TRIGGER guard_school_pilot_review_insert_v1 ON facodi.course_editorial_review_decisions;
DROP FUNCTION facodi.guard_school_pilot_review_insert_v1();
DROP POLICY facodi_public_read_reviewed_school_math_pilot_links ON facodi.learning_object_relations;
DROP POLICY facodi_guard_school_math_pilot_current_content ON facodi.learning_objects;

CREATE OR REPLACE FUNCTION facodi.list_editor_school_review_queue_v1(p_course_id uuid)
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

