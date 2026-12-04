-- Read-only live preflight checks. No independent review is manufactured.
-- Negative hash mutations occur only in SELECT expressions.
WITH candidates AS MATERIALIZED (
  SELECT m.* FROM facodi.learning_objects m
  WHERE m.object_type='module' AND m.status='draft' AND NOT m.published
    AND m.metadata->>'editorial_review_status'='approved_pending_publication'
    AND m.metadata->>'curation_batch' LIKE 'ualg%'
), unit_edges AS MATERIALIZED (
  SELECT m.id module_id,c.id course_id,c.slug course_slug,
    bool_and(c.published AND c.status='active' AND u.published AND u.status='active'
      AND p.published AND p.status='active' AND cp.published AND cp.status='active') all_units_live,
    jsonb_agg(jsonb_build_object('relation_id',r.id,'parent_id',r.parent_object_id,
      'child_id',r.child_object_id,'unit_id',u.id,'unit_code',u.code,'unit_title',u.title,
      'position',r.position,'relation_revision',r.updated_at) ORDER BY r.id) links
  FROM candidates m JOIN facodi.learning_object_relations r ON r.child_object_id=m.id
    AND r.relation_type='contains' AND r.metadata->>'review_status'='approved'
  JOIN facodi.curricular_units u ON u.learning_object_id=r.parent_object_id
  JOIN facodi.courses c ON c.id=u.course_id
  JOIN facodi.learning_objects p ON p.id=u.learning_object_id AND p.object_type='curricular_unit'
  JOIN facodi.learning_objects cp ON cp.id=c.learning_object_id AND cp.object_type='course'
  GROUP BY m.id,c.id,c.slug
), source_edges AS MATERIALIZED (
  SELECT m.id module_id,
    count(*) FILTER(WHERE s.id::text=m.metadata->'source_first_assessment'->>'resource_id'
      AND s.source_url=m.source_url AND s.published AND s.status IN ('active','published')) primary_live,
    bool_and(s.published AND s.status IN ('active','published')) all_sources_live,
    jsonb_agg(jsonb_build_object('relation_id',r.id,'parent_id',r.parent_object_id,
      'child_id',s.id,'title',s.title,'source_url',s.source_url,'source_revision',s.updated_at,
      'relation_revision',r.updated_at,'position',r.position) ORDER BY r.id) links
  FROM candidates m JOIN facodi.learning_object_relations r ON r.parent_object_id=m.id
    AND r.relation_type='contains' AND r.metadata->>'review_status'='approved'
  JOIN facodi.learning_objects s ON s.id=r.child_object_id AND s.object_type='external_resource'
  GROUP BY m.id
), manifests AS MATERIALIZED (
  SELECT m.id module_id,m.slug module_slug,u.course_id,u.course_slug,m.created_by,
    u.all_units_live,coalesce(s.primary_live,0) primary_live,coalesce(s.all_sources_live,false) all_sources_live,
    jsonb_build_object('contract','facodi-curricular-module-review-v1',
      'course_id',u.course_id,'module',jsonb_build_object('id',m.id,'slug',m.slug,'title',m.title,
        'author_id',m.created_by,'source_url',m.source_url,'language',m.language,'description',m.description,
        'objectives',m.objectives,'metadata',m.metadata,'revision',m.updated_at),
      'unit_relations',u.links,'source_relations',coalesce(s.links,'[]'::jsonb)) manifest
  FROM candidates m JOIN unit_edges u ON u.module_id=m.id
  LEFT JOIN source_edges s ON s.module_id=m.id
), hashed AS MATERIALIZED (
  SELECT x.*,encode(sha256(convert_to(x.manifest::text,'UTF8')),'hex') fingerprint
  FROM manifests x
), decision_state AS MATERIALIZED (
  SELECT h.*,d.id decision_id,d.decision,d.reviewed_by,d.metadata decision_metadata
  FROM hashed h LEFT JOIN LATERAL (
    SELECT r.id,r.decision,r.reviewed_by,r.metadata
    FROM facodi.course_editorial_review_decisions r
    WHERE r.course_id=h.course_id AND r.target_object_id=h.module_id
      AND r.issue_kind='study_module' AND r.issue_key='curricular-v1:module:'||h.module_slug
    ORDER BY r.reviewed_at DESC,r.id DESC LIMIT 1
  ) d ON true
), evaluated AS (
  SELECT d.*,
    CASE WHEN NOT d.all_units_live THEN 'course_or_unit_not_live'
      WHEN d.primary_live<>1 OR NOT d.all_sources_live THEN 'source_not_live_approved'
      WHEN d.created_by IS NULL THEN 'author_attribution_missing'
      WHEN d.decision_id IS NULL THEN 'independent_decision_missing'
      WHEN d.reviewed_by=d.created_by THEN 'self_review_rejected'
      WHEN d.decision IS DISTINCT FROM 'editorial_verified' THEN 'decision_not_approved'
      WHEN d.decision_metadata->>'content_fingerprint' IS DISTINCT FROM d.fingerprint
        OR d.decision_metadata->>'scope' IS DISTINCT FROM 'curricular_module_content_v1'
        THEN 'revision_or_scope_mismatch'
      ELSE 'requires_trusted_release_transaction_and_visibility_test' END AS next_gate
  FROM decision_state d
)
SELECT count(*) manifests,count(DISTINCT module_id) modules,
 count(*) FILTER(WHERE next_gate='course_or_unit_not_live') nonlive,
 count(*) FILTER(WHERE next_gate='author_attribution_missing') missing_author,
 count(*) FILTER(WHERE decision_id IS NOT NULL) recorded_decisions,
 count(*) FILTER(WHERE next_gate='requires_trusted_release_transaction_and_visibility_test') eligible,
 bool_and(length(fingerprint)=64) valid_hash_lengths,
 bool_and(fingerprint=encode(sha256(convert_to(manifest::text,'UTF8')),'hex')) repeatable,
 bool_and(fingerprint<>encode(sha256(convert_to(jsonb_set(manifest,'{module,title}',to_jsonb((manifest->'module'->>'title')||' [changed]'))::text,'UTF8')),'hex')) rejects_content_change,
 bool_and(fingerprint<>encode(sha256(convert_to(jsonb_set(manifest,'{unit_relations}', '[]'::jsonb)::text,'UTF8')),'hex')) rejects_unit_removal,
 bool_and(fingerprint<>encode(sha256(convert_to(jsonb_set(manifest,'{source_relations}', '[]'::jsonb)::text,'UTF8')),'hex')) rejects_source_removal
FROM evaluated;
