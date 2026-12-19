-- Proposal: reuse existing course editorial decision ledger for pending curricular module associations.
-- This migration is not a content release. No changes to public visibility or roles.
CREATE OR REPLACE FUNCTION facodi.list_editor_curricular_review_targets_v1(
  p_course_id uuid, p_relation_id uuid DEFAULT NULL
)
RETURNS TABLE (
  course_id uuid, relation_id uuid, unit_id uuid, unit_title text,
  module_id uuid, module_slug text, item_title text, module_position integer,
  issue_key text, content_fingerprint text, review_content jsonb, reviewer_eligible boolean
)
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = facodi, pg_temp
AS $function$
 WITH targets AS (
   SELECT c.id AS course_id,r.id AS relation_id,u.id AS unit_id,u.title AS unit_title,
     m.id AS module_id,m.slug AS module_slug,m.title AS item_title,r.position AS module_position,
     'curricular-v1:relation:'||r.id::text AS issue_key,
     jsonb_build_object(
       'course',jsonb_build_object('id',c.id,'code',c.code,'title',c.title,'plan_url',c.plan_url,
         'source_url',c.source_url,'metadata',c.metadata),
       'unit',to_jsonb(u),
       'relation',to_jsonb(r),
       'module',to_jsonb(m),
       'direct_sources',coalesce(s.sources,'[]'::jsonb)
     ) AS review_content,
     ((r.created_by IS NULL OR r.created_by IS DISTINCT FROM (SELECT auth.uid()))
       AND (m.created_by IS NULL OR m.created_by IS DISTINCT FROM (SELECT auth.uid()))) AS reviewer_eligible
   FROM facodi.courses c
   JOIN facodi.curricular_units u ON u.course_id=c.id AND u.published AND u.status='active'
   JOIN facodi.learning_object_relations r ON r.parent_object_id=u.learning_object_id
     AND r.relation_type='contains'
   JOIN facodi.learning_objects m ON m.id=r.child_object_id AND m.object_type='module'
   LEFT JOIN LATERAL (
     SELECT jsonb_agg(jsonb_build_object('relation',to_jsonb(src),'object',to_jsonb(o))
          ORDER BY src.position NULLS LAST,src.id) AS sources
     FROM facodi.learning_object_relations src
     JOIN facodi.learning_objects o ON o.id=src.child_object_id
     WHERE src.parent_object_id=m.id AND src.relation_type='contains'
   ) s ON true
   WHERE c.id=p_course_id AND c.published AND c.status='active'
     AND (p_relation_id IS NULL OR r.id=p_relation_id)
     AND r.metadata->>'review_status'='thematic_candidate_pending_review'
     AND r.metadata->>'review_scope' IN ('official_ppc_topic_and_source_reference','curricular_mapping_candidate')
     AND r.created_by_mechanism='manual'
     AND ((m.status='draft' AND NOT m.published) OR (m.status IN ('active','published') AND m.published))
     AND (SELECT auth.uid()) IS NOT NULL AND (SELECT facodi.is_facodi_editor())
     AND NOT coalesce((SELECT auth.jwt()->>'is_anonymous')='true',false)
 )
 SELECT t.course_id,t.relation_id,t.unit_id,t.unit_title,t.module_id,t.module_slug,t.item_title,t.module_position,
   t.issue_key,encode(sha256(convert_to(t.review_content::text,'UTF8')),'hex'),
   t.review_content,t.reviewer_eligible
 FROM targets t;
$function$;
REVOKE ALL ON FUNCTION facodi.list_editor_curricular_review_targets_v1(uuid,uuid) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION facodi.list_editor_curricular_review_targets_v1(uuid,uuid) TO authenticated;

-- Preserve the existing queue and append-only ledger; no hardcoded course list.
ALTER TABLE facodi.course_editorial_review_decisions
 DROP CONSTRAINT course_editorial_review_decisions_issue_key_check,
 ADD CONSTRAINT course_editorial_review_decisions_issue_key_check
 CHECK (length(issue_key) BETWEEN 10 AND 200 AND (
   issue_key LIKE 'ifes-admin26:%' OR issue_key LIKE 'escola-v1:module:%'
   OR issue_key ~ '^curricular-v1:relation:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'));

CREATE POLICY facodi_editor_insert_curricular_module_reviews
 ON facodi.course_editorial_review_decisions FOR INSERT TO authenticated
 WITH CHECK (
   reviewed_by=(SELECT auth.uid()) AND (SELECT auth.uid()) IS NOT NULL
   AND (SELECT facodi.is_facodi_editor())
   AND NOT coalesce((SELECT auth.jwt()->>'is_anonymous')='true',false)
   AND issue_kind='study_module' AND reviewed_at=transaction_timestamp()
   AND EXISTS (
     SELECT 1
     FROM facodi.list_editor_curricular_review_targets_v1(
       course_editorial_review_decisions.course_id,
       CASE WHEN course_editorial_review_decisions.issue_key ~ '^curricular-v1:relation:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
         THEN substring(course_editorial_review_decisions.issue_key from 24)::uuid ELSE NULL END
     ) t
     WHERE t.issue_key=course_editorial_review_decisions.issue_key
       AND t.module_id=course_editorial_review_decisions.target_object_id
       AND t.reviewer_eligible
       AND course_editorial_review_decisions.metadata=jsonb_build_object(
         'recorded_via','record_editor_curricular_review_v1',
         'scope','curricular_module_association_v1',
         'relation_id',t.relation_id,
         'content_fingerprint',t.content_fingerprint,
         'does_not_automatically_change_publication',true)
   )
 );

CREATE OR REPLACE FUNCTION facodi.list_editor_curricular_review_queue_v1(p_course_id uuid)
RETURNS TABLE (
  course_id uuid, relation_id uuid, unit_id uuid, unit_title text,
  module_id uuid, module_slug text, item_title text, module_position integer,
  issue_key text, content_fingerprint text, review_content jsonb, reviewer_eligible boolean,
  latest_editorial_decision text, latest_editorial_note text, last_reviewed_at timestamptz,
  review_is_current boolean
)
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = facodi, pg_temp
AS $function$
 SELECT t.*,d.decision,d.review_note,d.reviewed_at,
   coalesce(d.metadata->>'content_fingerprint'=t.content_fingerprint,false)
 FROM facodi.list_editor_curricular_review_targets_v1(p_course_id) t
 LEFT JOIN LATERAL (
   SELECT r.decision,r.review_note,r.reviewed_at,r.metadata
   FROM facodi.course_editorial_review_decisions r
   WHERE r.course_id=t.course_id AND r.issue_key=t.issue_key
     AND r.target_object_id=t.module_id AND r.issue_kind='study_module'
   ORDER BY r.reviewed_at DESC,r.id DESC LIMIT 1
 ) d ON true
 ORDER BY t.unit_title,t.module_position NULLS LAST,t.relation_id;
$function$;
REVOKE ALL ON FUNCTION facodi.list_editor_curricular_review_queue_v1(uuid) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION facodi.list_editor_curricular_review_queue_v1(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION facodi.record_editor_curricular_review_v1(
 p_course_id uuid,p_relation_id uuid,p_expected_fingerprint text,p_decision text,p_review_note text
) RETURNS uuid
LANGUAGE plpgsql SECURITY INVOKER
SET search_path = facodi, pg_temp
AS $function$
DECLARE target record; result_id uuid;
BEGIN
 IF (SELECT auth.uid()) IS NULL OR NOT (SELECT facodi.is_facodi_editor())
    OR coalesce((SELECT auth.jwt()->>'is_anonymous')='true',false)
 THEN RAISE EXCEPTION 'FACODI editorial role required' USING ERRCODE='42501'; END IF;
 IF p_course_id IS NULL OR p_relation_id IS NULL OR p_decision IS NULL
    OR p_decision NOT IN ('editorial_verified','revision_required','not_suitable')
    OR length(btrim(coalesce(p_review_note,''))) NOT BETWEEN 8 AND 2000
 THEN RAISE EXCEPTION 'Invalid editorial decision or note' USING ERRCODE='22023'; END IF;
 SELECT * INTO target FROM facodi.list_editor_curricular_review_targets_v1(p_course_id,p_relation_id);
 IF NOT FOUND OR target.content_fingerprint IS DISTINCT FROM p_expected_fingerprint
 THEN RAISE EXCEPTION 'Curricular association unavailable or changed; reload before reviewing' USING ERRCODE='22023'; END IF;
 IF NOT target.reviewer_eligible
 THEN RAISE EXCEPTION 'Independent editorial reviewer required' USING ERRCODE='42501'; END IF;
 INSERT INTO facodi.course_editorial_review_decisions(
  course_id,issue_key,target_object_id,issue_kind,decision,review_note,reviewed_by,metadata
 ) VALUES (
  target.course_id,target.issue_key,target.module_id,'study_module',p_decision,btrim(p_review_note),(SELECT auth.uid()),
  jsonb_build_object('recorded_via','record_editor_curricular_review_v1','scope','curricular_module_association_v1',
    'relation_id',target.relation_id,'content_fingerprint',target.content_fingerprint,'does_not_automatically_change_publication',true)
 ) RETURNING id INTO result_id;
 RETURN result_id;
END;
$function$;
REVOKE ALL ON FUNCTION facodi.record_editor_curricular_review_v1(uuid,uuid,text,text,text) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION facodi.record_editor_curricular_review_v1(uuid,uuid,text,text,text) TO authenticated;
