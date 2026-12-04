CREATE POLICY facodi_public_read_ualg_20261203_approved_links
ON facodi.learning_object_relations FOR SELECT TO anon, authenticated
USING (
 relation_type='contains' AND metadata->>'review_status'='approved'
 AND EXISTS (SELECT 1 FROM facodi.learning_objects ch WHERE ch.id=child_object_id AND ch.published AND ch.status IN ('active','published') AND (
 (ch.object_type='external_resource' AND (
 (learning_object_relations.created_by_mechanism='verified_external_reading_curation' AND learning_object_relations.metadata->>'curation_batch' IN ('ualg_reuse_20261203_r2','ualg_reuse_20261203_r3') AND learning_object_relations.metadata->>'review_scope'='external_landing_page_and_topic_only')
 OR (learning_object_relations.metadata->>'review_batch'='ualg_reuse_20261203_r3' AND learning_object_relations.metadata->>'review_scope'='previously_reviewed_source_and_explicit_topic_match')
 )) OR (ch.object_type='module' AND learning_object_relations.created_by_mechanism='curricular_content_reuse_v1' AND learning_object_relations.metadata->>'curation_batch'='ualg_reuse_20261203_r4' AND learning_object_relations.metadata->>'review_scope' IN ('explicit_topic_match_existing_public_module','source_first_activity_outline'))
 ))
 AND EXISTS (SELECT 1 FROM facodi.curricular_units u JOIN facodi.courses c ON c.id=u.course_id JOIN facodi.learning_objects p ON p.id=u.learning_object_id JOIN facodi.learning_objects cp ON cp.id=c.learning_object_id WHERE u.learning_object_id=parent_object_id AND c.slug IN ('engenharia-informatica','gestao-de-empresas') AND c.metadata->>'curation_batch'='ualg_reuse_20261203' AND c.published AND c.status='active' AND u.published AND u.status='active' AND p.object_type='curricular_unit' AND p.published AND p.status='active' AND cp.object_type='course' AND cp.published AND cp.status='active')
);
CREATE POLICY facodi_public_read_ualg_20261203_module_sources
ON facodi.learning_object_relations FOR SELECT TO anon, authenticated
USING (
 relation_type='contains' AND created_by_mechanism='verified_external_reading_curation' AND metadata->>'review_status'='approved' AND metadata->>'curation_batch'='ualg_reuse_20261203_r4' AND metadata->>'review_scope'='html_index_and_assignment_titles'
 AND EXISTS (SELECT 1 FROM facodi.learning_objects p WHERE p.id=parent_object_id AND p.object_type='module' AND p.published AND p.status='active' AND p.metadata->>'curation_batch'='ualg_reuse_20261203_r4' AND p.slug IN ('facodi-ualg-20261203-compiladores-back','facodi-ualg-20261203-compiladores-front','facodi-ualg-20261203-discreta-contagem','facodi-ualg-20261203-discreta-grafos','facodi-ualg-20261203-ipm-analise','facodi-ualg-20261203-ipm-avaliacao','facodi-ualg-20261203-logica-estados','facodi-ualg-20261203-logica-provas'))
 AND EXISTS (SELECT 1 FROM facodi.learning_objects ch WHERE ch.id=child_object_id AND ch.object_type='external_resource' AND ch.published AND ch.status IN ('active','published') AND ch.source_url LIKE 'https://%')
);
