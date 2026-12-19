-- FACODI Escola: private, on-demand editorial coverage audit.
-- Run with an authorized database operator. No grants, views, publication or writes.
-- Published catalogue inventory below is an approved-link approximation, not an RLS visibility proof.
-- Draft module counts are per country; do not sum them to obtain global unique modules.
-- Structural readiness is not pedagogical approval, rights clearance or authorization to release.
WITH school_units AS (
  SELECT c.slug AS course, u.id AS unit_id, u.learning_object_id AS object_id
  FROM facodi.courses c
  JOIN facodi.curricular_units u ON u.course_id=c.id
  WHERE c.slug IN ('ensino-secundario-portugal','ensino-medio-brasil')
    AND c.published AND c.status='active' AND u.published AND u.status='active'
), direct_links AS (
  SELECT DISTINCT s.course, s.unit_id, child.id AS object_id, child.object_type,
    child.status, child.published, child.metadata, r.metadata AS link_metadata
  FROM school_units s
  JOIN facodi.learning_object_relations r ON r.parent_object_id=s.object_id AND r.relation_type='contains'
  JOIN facodi.learning_objects child ON child.id=r.child_object_id
), draft_modules AS (
  SELECT DISTINCT object_id, metadata FROM direct_links
  WHERE object_type='module' AND status='draft' AND NOT published
    AND metadata->>'curation_batch' ~ '^facodi_school_real_cases_[0-9]{8}(_[a-z]+)?$'
), draft_quality AS (
  SELECT d.object_id,
    NOT EXISTS (SELECT 1 FROM unnest(ARRAY['concept_note','activity_prompt','suggested_deliverable','self_review_criteria','worked_solution']) k
      WHERE jsonb_typeof(d.metadata->k) IS DISTINCT FROM 'string' OR nullif(btrim(d.metadata->>k),'') IS NULL)
    AS content_complete,
    (SELECT count(*)=4 AND coalesce(sum(CASE WHEN jsonb_typeof(v->1)='number' THEN (v->>1)::numeric END),0)=100
       AND coalesce(bool_and(jsonb_typeof(v)='array' AND jsonb_typeof(v->1)='number'
          AND nullif(btrim(v->>0),'') IS NOT NULL AND nullif(btrim(v->>2),'') IS NOT NULL
          AND CASE WHEN jsonb_typeof(v->1)='number' THEN (v->>1)::numeric BETWEEN 1 AND 100 ELSE false END),false)
     FROM jsonb_array_elements(CASE WHEN jsonb_typeof(d.metadata->'assessment_rubric')='array'
       THEN d.metadata->'assessment_rubric' ELSE '[]'::jsonb END) v) AS rubric_valid,
    EXISTS (SELECT 1 FROM facodi.learning_object_relations r
      JOIN facodi.learning_objects src ON src.id=r.child_object_id
      WHERE r.parent_object_id=d.object_id AND r.relation_type='contains'
        AND src.object_type='external_resource' AND src.source_url LIKE 'https://%') AS has_source
  FROM draft_modules d
), published_cases AS (
  SELECT course, unit_id FROM direct_links
  WHERE object_type='external_resource' AND published AND status IN ('active','published')
    AND link_metadata->>'review_status'='approved'
    AND lower(coalesce(metadata->>'resource_kind','')) IN ('case_study','real_case','real_case_study','estudo de caso','estudo_de_caso')
  UNION
  SELECT d.course,d.unit_id FROM direct_links d
  JOIN facodi.learning_object_relations r ON r.parent_object_id=d.object_id AND r.relation_type='contains'
  JOIN facodi.learning_objects src ON src.id=r.child_object_id
  WHERE d.object_type='module' AND d.published AND d.status IN ('active','published')
    AND d.link_metadata->>'review_status'='approved' AND r.metadata->>'review_status'='approved'
    AND src.object_type='external_resource' AND src.published AND src.status IN ('active','published')
    AND lower(coalesce(src.metadata->>'resource_kind','')) IN ('case_study','real_case','real_case_study','estudo de caso','estudo_de_caso')
)
SELECT s.course, count(DISTINCT s.unit_id) AS active_units,
  count(DISTINCT p.unit_id) AS units_with_approved_published_case,
  count(DISTINCT s.unit_id) FILTER (WHERE q.object_id IS NOT NULL) AS units_with_draft_case,
  count(DISTINCT q.object_id) AS draft_modules,
  count(DISTINCT q.object_id) FILTER (WHERE q.content_complete AND q.rubric_valid AND q.has_source) AS structurally_ready_drafts,
  count(DISTINCT (s.unit_id,q.object_id)) FILTER (WHERE q.object_id IS NOT NULL) AS draft_curricular_links
FROM school_units s
LEFT JOIN published_cases p ON p.course=s.course AND p.unit_id=s.unit_id
LEFT JOIN direct_links d ON d.course=s.course AND d.unit_id=s.unit_id AND d.object_type='module'
LEFT JOIN draft_quality q ON q.object_id=d.object_id
GROUP BY s.course ORDER BY s.course;
