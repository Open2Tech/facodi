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
