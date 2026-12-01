-- Review-only candidate; preserve existing return shape and invoker permissions.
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
  AND NOT EXISTS (SELECT 1 FROM facodi.learning_objects m WHERE m.id=t.module_id AND m.metadata ? 'school_withdrawn_at' AND recent.reviewed_at <= (m.metadata->>'school_withdrawn_at')::timestamptz)
 ORDER BY t.school_years,t.item_title,t.module_slug;
$fn$;
REVOKE ALL ON FUNCTION facodi.list_editor_school_review_queue_v1(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION facodi.list_editor_school_review_queue_v1(uuid) TO authenticated;

