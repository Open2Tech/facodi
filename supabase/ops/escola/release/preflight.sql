-- Read-only operational audit; no publication, decisions, or role changes.
WITH expected(course_slug,unit_slug,module_slug) AS (VALUES
 ('ensino-secundario-portugal','ensino-secundario-portugal-10-matematica-a','facodi-escola-pratica-pt-10-matematica-a-funcoes'),
 ('ensino-secundario-portugal','ensino-secundario-portugal-11-matematica-a','facodi-escola-pratica-pt-11-matematica-a-sucessoes'),
 ('ensino-secundario-portugal','ensino-secundario-portugal-12-matematica-a','facodi-escola-pratica-pt-12-matematica-a-exponenciais'),
 ('ensino-medio-brasil','ensino-medio-brasil-1-matematica','facodi-escola-pratica-br-1-matematica-funcoes'),
 ('ensino-medio-brasil','ensino-medio-brasil-2-matematica','facodi-escola-pratica-br-2-matematica-estatistica'),
 ('ensino-medio-brasil','ensino-medio-brasil-3-matematica','facodi-escola-pratica-br-3-matematica-volumes')
), candidates AS (
 SELECT x.*,c.id course_id,u.id unit_id,m.id module_id,e.id edge_id,m.metadata->>'school_withdrawn_at' withdrawn_at,
 encode(sha256(convert_to(jsonb_build_object('title',m.title,'description',m.description,'language',m.language,'objectives',m.objectives,'concept_note',m.metadata->'concept_note','activity_prompt',m.metadata->'activity_prompt','suggested_deliverable',m.metadata->'suggested_deliverable','self_review_criteria',m.metadata->'self_review_criteria','worked_solution',m.metadata->'worked_solution','formative_quiz',m.metadata->'formative_quiz')::text,'UTF8')),'hex') AS fingerprint,
 coalesce(c.school='FACODI Escola' AND c.metadata->>'batch'='facodi_escola_pt_br_v1'
 AND u.metadata->>'batch'='facodi_escola_pt_br_v1' AND cp.object_type='course' AND cp.metadata->>'batch'='facodi_escola_pt_br_v1'
 AND up.object_type='curricular_unit' AND up.metadata->>'batch'='facodi_escola_pt_br_v1'
 AND m.metadata->>'batch'='facodi_escola_pt_br_v1' AND m.metadata->>'pilot_math_batch'='escola_math_pilot_v1'
 AND m.metadata->>'pilot_readiness_batch'='escola_math_readiness_v1'
 AND m.object_type='module' AND m.source_type='generated' AND m.source_url IS NULL
 AND m.metadata->>'teacher_approved'='false'
 AND jsonb_array_length(m.objectives)=3
 AND m.metadata ?& array['concept_note','activity_prompt','suggested_deliverable','self_review_criteria','worked_solution','formative_quiz']
 AND jsonb_array_length(m.metadata->'formative_quiz'->'questions')=3
 AND e.metadata->>'batch'='facodi_escola_pt_br_v1'
 AND e.created_by_mechanism='manual' AND e.metadata->>'review_status'='candidate_pending'
 AND m.status='draft' AND NOT m.published
 AND ((u.status='draft' AND NOT u.published AND up.status='draft' AND NOT up.published) OR (c.status='active' AND c.published AND cp.status='active' AND cp.published AND u.status='active' AND u.published AND up.status='active' AND up.published))
 AND ((c.status='draft' AND NOT c.published AND cp.status='draft' AND NOT cp.published)
 OR (c.status='active' AND c.published AND cp.status='active' AND cp.published)),false) AS exact_draft_graph,
 coalesce((c.status='active' AND c.published AND cp.status='active' AND cp.published AND u.status='active' AND u.published AND up.status='active' AND up.published),false) parents_already_public,
 (select count(*) from facodi.learning_object_relations r where r.parent_object_id=m.id and r.relation_type='contains') child_links,
 (select count(*) from facodi.learning_object_relations r where r.id is distinct from e.id AND (
   (r.parent_object_id=m.id AND (r.relation_type IS DISTINCT FROM 'contains' OR r.created_by_mechanism IS DISTINCT FROM 'manual' OR coalesce(r.metadata->>'review_status','') NOT IN ('candidate_pending','reference_pending')))
   OR r.child_object_id=m.id
   OR (NOT coalesce((c.status='active' AND c.published AND cp.status='active' AND cp.published AND u.status='active' AND u.published AND up.status='active' AND up.published),false) AND r.parent_object_id=u.learning_object_id AND r.relation_type='contains'
     AND (r.created_by_mechanism IS DISTINCT FROM 'manual' OR coalesce(r.metadata->>'review_status','') NOT IN ('candidate_pending','reference_pending')))
 )) unexpected_support_links
 FROM expected x
 LEFT JOIN facodi.courses c ON c.slug=x.course_slug
 LEFT JOIN facodi.curricular_units u ON u.course_id=c.id AND u.slug=x.unit_slug
 LEFT JOIN facodi.learning_objects cp ON cp.id=c.learning_object_id
 LEFT JOIN facodi.learning_objects up ON up.id=u.learning_object_id
 LEFT JOIN facodi.learning_objects m ON m.slug=x.module_slug AND m.object_type='module'
 LEFT JOIN facodi.learning_object_relations e ON e.parent_object_id=up.id AND e.child_object_id=m.id AND e.relation_type='contains'
)
SELECT x.course_slug,x.unit_slug,x.module_slug,x.fingerprint,x.exact_draft_graph,x.parents_already_public,x.child_links,x.unexpected_support_links,
 CASE WHEN NOT x.exact_draft_graph THEN 'graph_mismatch_or_already_released'
 WHEN x.unexpected_support_links<>0 THEN 'support_scope_changed'
 WHEN d.id IS NULL THEN 'awaiting_independent_review'
 WHEN x.withdrawn_at IS NOT NULL AND d.reviewed_at <= x.withdrawn_at::timestamptz THEN 'awaiting_fresh_review_after_withdrawal'
 WHEN d.metadata->>'content_fingerprint' IS DISTINCT FROM x.fingerprint THEN 'stale_review'
 WHEN d.metadata->>'scope' IS DISTINCT FROM 'school_original_module_content_v1' OR d.decision<>'editorial_verified' THEN 'review_not_approved'
 ELSE 'eligible_for_explicit_release_review' END AS readiness
FROM candidates x
LEFT JOIN LATERAL (
 SELECT d.id,d.decision,d.metadata,d.reviewed_at FROM facodi.course_editorial_review_decisions d
 WHERE d.course_id=x.course_id AND d.target_object_id=x.module_id AND d.issue_kind='study_module' AND d.issue_key='escola-v1:module:'||x.module_slug
 ORDER BY d.reviewed_at DESC,d.id DESC LIMIT 1
) d ON true
ORDER BY x.course_slug,x.unit_slug;
