-- REVIEW ONLY: run in an isolated database after review, not against production.
-- Self-reported criterion selections; never grades, course credit or inferred mastery.
SET LOCAL lock_timeout='3s';

CREATE FUNCTION facodi.school_outcome_review_fingerprint_v1(p_outcome_id uuid)
RETURNS text LANGUAGE sql STABLE SECURITY INVOKER SET search_path=''
AS $fn$
 SELECT encode(sha256(convert_to(jsonb_build_object(
   'version',1,'criteria',o.metadata->'facodi_formative_review_v1'->'criteria',
   'worked_check',o.metadata->'facodi_formative_review_v1'->'worked_check',
   'guidance',o.metadata->'assessment_activity_guidance_original',
   'reference_title',o.metadata->'assessment_reference_title',
   'reference_url',o.metadata->'assessment_reference_url',
   'reference_object_id',o.metadata->'assessment_resource_object_id',
   'reference_relation_id',o.metadata->'assessment_resource_relation_id')::text,'UTF8')),'hex')
 FROM facodi.learning_outcomes o
 JOIN facodi.curricular_units u ON u.learning_object_id=o.learning_object_id
 JOIN facodi.courses c ON c.id=u.course_id
 JOIN facodi.learning_objects parent ON parent.id=u.learning_object_id
 WHERE o.id=p_outcome_id AND (SELECT auth.uid()) IS NOT NULL
 AND NOT coalesce((SELECT auth.jwt()->>'is_anonymous')='true',false)
 AND c.code IN ('FACODI-ESCOLA-BR','FACODI-ESCOLA-PT')
 AND c.published AND c.status='active' AND u.published AND u.status='active'
 AND parent.published AND parent.status='active' AND parent.object_type='curricular_unit'
 AND o.metadata->>'source'='facodi.curricular_units.metadata.study_topics'
 AND o.metadata->'official_learning_outcome'='false'::jsonb
 AND o.metadata->'assessment_is_optional'='true'::jsonb
 AND o.metadata->'facodi_formative_review_v1'->>'scope'='original_editorial_self_review'
 AND o.metadata->'facodi_formative_review_v1'->'teacher_validated'='false'::jsonb
 AND o.metadata->'facodi_formative_review_v1'->'official_item_solution'='false'::jsonb
 AND o.metadata->'facodi_formative_review_v1'->'automated_grade'='false'::jsonb
 AND jsonb_typeof(o.metadata->'assessment_activity_guidance_original')='string'
 AND nullif(btrim(o.metadata->>'assessment_activity_guidance_original'),'') IS NOT NULL
 AND jsonb_typeof(o.metadata->'facodi_formative_review_v1'->'worked_check')='string'
 AND nullif(btrim(o.metadata->'facodi_formative_review_v1'->>'worked_check'),'') IS NOT NULL
 AND (SELECT count(*)=3 AND count(DISTINCT btrim(x #>> '{}'))=3
      AND bool_and(jsonb_typeof(x)='string' AND nullif(btrim(x #>> '{}'),'') IS NOT NULL)
      FROM jsonb_array_elements(CASE WHEN jsonb_typeof(o.metadata->'facodi_formative_review_v1'->'criteria')='array'
        THEN o.metadata->'facodi_formative_review_v1'->'criteria' ELSE '[]'::jsonb END) t(x))
 AND EXISTS (SELECT 1 FROM facodi.learning_object_relations r
 JOIN facodi.learning_objects l ON l.id=r.child_object_id
 WHERE r.parent_object_id=u.learning_object_id AND r.relation_type='contains'
 AND r.id=CASE WHEN o.metadata->>'assessment_resource_relation_id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}
 AND l.object_type='external_resource' AND l.published AND l.status='active'
 AND l.source_url=o.metadata->>'assessment_reference_url' AND l.source_url LIKE 'https://%')
 LIMIT 1;
$fn$;
REVOKE ALL ON FUNCTION facodi.school_outcome_review_fingerprint_v1(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION facodi.school_outcome_review_fingerprint_v1(uuid) TO authenticated;

CREATE TABLE facodi.school_outcome_review_checks (
 user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
 outcome_id uuid NOT NULL REFERENCES facodi.learning_outcomes(id) ON DELETE CASCADE,
 content_fingerprint text NOT NULL CHECK (content_fingerprint ~ '^[0-9a-f]{64}$'),
 criterion_index smallint NOT NULL CHECK (criterion_index BETWEEN 0 AND 2),
 checked_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,outcome_id,content_fingerprint,criterion_index)
);
COMMENT ON TABLE facodi.school_outcome_review_checks IS 'Private learner self-reported selections, version-bound; not grades or mastery.';
ALTER TABLE facodi.school_outcome_review_checks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE facodi.school_outcome_review_checks FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT,DELETE ON TABLE facodi.school_outcome_review_checks TO authenticated;
GRANT INSERT(outcome_id,content_fingerprint,criterion_index) ON TABLE facodi.school_outcome_review_checks TO authenticated;
CREATE POLICY school_outcome_checks_owner_select ON facodi.school_outcome_review_checks FOR SELECT TO authenticated
 USING (user_id=(SELECT auth.uid()) AND NOT coalesce((SELECT auth.jwt()->>'is_anonymous')='true',false));
CREATE POLICY school_outcome_checks_owner_insert ON facodi.school_outcome_review_checks FOR INSERT TO authenticated
 WITH CHECK (user_id=(SELECT auth.uid()) AND NOT coalesce((SELECT auth.jwt()->>'is_anonymous')='true',false)
 AND content_fingerprint=facodi.school_outcome_review_fingerprint_v1(outcome_id));
CREATE POLICY school_outcome_checks_owner_delete ON facodi.school_outcome_review_checks FOR DELETE TO authenticated
 USING (user_id=(SELECT auth.uid()) AND NOT coalesce((SELECT auth.jwt()->>'is_anonymous')='true',false));

   THEN (o.metadata->>'assessment_resource_relation_id')::uuid END
 AND l.id=CASE WHEN o.metadata->>'assessment_resource_object_id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}
 AND l.object_type='external_resource' AND l.published AND l.status='active'
 AND l.source_url=o.metadata->>'assessment_reference_url' AND l.source_url LIKE 'https://%')
 LIMIT 1;
$fn$;
REVOKE ALL ON FUNCTION facodi.school_outcome_review_fingerprint_v1(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION facodi.school_outcome_review_fingerprint_v1(uuid) TO authenticated;

CREATE TABLE facodi.school_outcome_review_checks (
 user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
 outcome_id uuid NOT NULL REFERENCES facodi.learning_outcomes(id) ON DELETE CASCADE,
 content_fingerprint text NOT NULL CHECK (content_fingerprint ~ '^[0-9a-f]{64}$'),
 criterion_index smallint NOT NULL CHECK (criterion_index BETWEEN 0 AND 2),
 checked_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,outcome_id,content_fingerprint,criterion_index)
);
COMMENT ON TABLE facodi.school_outcome_review_checks IS 'Private learner self-reported selections, version-bound; not grades or mastery.';
ALTER TABLE facodi.school_outcome_review_checks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE facodi.school_outcome_review_checks FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT,DELETE ON TABLE facodi.school_outcome_review_checks TO authenticated;
GRANT INSERT(outcome_id,content_fingerprint,criterion_index) ON TABLE facodi.school_outcome_review_checks TO authenticated;
CREATE POLICY school_outcome_checks_owner_select ON facodi.school_outcome_review_checks FOR SELECT TO authenticated
 USING (user_id=(SELECT auth.uid()) AND NOT coalesce((SELECT auth.jwt()->>'is_anonymous')='true',false));
CREATE POLICY school_outcome_checks_owner_insert ON facodi.school_outcome_review_checks FOR INSERT TO authenticated
 WITH CHECK (user_id=(SELECT auth.uid()) AND NOT coalesce((SELECT auth.jwt()->>'is_anonymous')='true',false)
 AND content_fingerprint=facodi.school_outcome_review_fingerprint_v1(outcome_id));
CREATE POLICY school_outcome_checks_owner_delete ON facodi.school_outcome_review_checks FOR DELETE TO authenticated
 USING (user_id=(SELECT auth.uid()) AND NOT coalesce((SELECT auth.jwt()->>'is_anonymous')='true',false));

   THEN (o.metadata->>'assessment_resource_object_id')::uuid END
 AND r.created_by_mechanism='verified_external_reading_curation'
 AND r.metadata->>'review_status'='approved'
 AND r.metadata->>'review_scope'='external_landing_page'
 AND l.object_type='external_resource' AND l.published AND l.status='active'
 AND l.source_url=o.metadata->>'assessment_reference_url' AND l.source_url LIKE 'https://%')
 LIMIT 1;
$fn$;
REVOKE ALL ON FUNCTION facodi.school_outcome_review_fingerprint_v1(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION facodi.school_outcome_review_fingerprint_v1(uuid) TO authenticated;

CREATE TABLE facodi.school_outcome_review_checks (
 user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
 outcome_id uuid NOT NULL REFERENCES facodi.learning_outcomes(id) ON DELETE CASCADE,
 content_fingerprint text NOT NULL CHECK (content_fingerprint ~ '^[0-9a-f]{64}$'),
 criterion_index smallint NOT NULL CHECK (criterion_index BETWEEN 0 AND 2),
 checked_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,outcome_id,content_fingerprint,criterion_index)
);
COMMENT ON TABLE facodi.school_outcome_review_checks IS 'Private learner self-reported selections, version-bound; not grades or mastery.';
ALTER TABLE facodi.school_outcome_review_checks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE facodi.school_outcome_review_checks FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT,DELETE ON TABLE facodi.school_outcome_review_checks TO authenticated;
GRANT INSERT(outcome_id,content_fingerprint,criterion_index) ON TABLE facodi.school_outcome_review_checks TO authenticated;
CREATE POLICY school_outcome_checks_owner_select ON facodi.school_outcome_review_checks FOR SELECT TO authenticated
 USING (user_id=(SELECT auth.uid()) AND NOT coalesce((SELECT auth.jwt()->>'is_anonymous')='true',false));
CREATE POLICY school_outcome_checks_owner_insert ON facodi.school_outcome_review_checks FOR INSERT TO authenticated
 WITH CHECK (user_id=(SELECT auth.uid()) AND NOT coalesce((SELECT auth.jwt()->>'is_anonymous')='true',false)
 AND content_fingerprint=facodi.school_outcome_review_fingerprint_v1(outcome_id));
CREATE POLICY school_outcome_checks_owner_delete ON facodi.school_outcome_review_checks FOR DELETE TO authenticated
 USING (user_id=(SELECT auth.uid()) AND NOT coalesce((SELECT auth.jwt()->>'is_anonymous')='true',false));
