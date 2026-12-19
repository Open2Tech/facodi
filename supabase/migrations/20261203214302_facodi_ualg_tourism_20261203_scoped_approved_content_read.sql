CREATE POLICY facodi_public_read_ualg_tourism_20261203_approved
ON facodi.learning_object_relations FOR SELECT TO anon, authenticated
USING (
 relation_type='contains' AND metadata->>'review_status'='approved'
 AND EXISTS (SELECT 1 FROM facodi.learning_objects ch WHERE ch.id=child_object_id AND ch.published AND ch.status IN ('active','published') AND (
 (ch.object_type='external_resource' AND learning_object_relations.metadata->>'review_batch'='ualg_tourism_reuse_20261203_r6' AND learning_object_relations.metadata->>'review_scope'='previously_reviewed_source_and_explicit_topic_match')
 OR (ch.object_type='module' AND learning_object_relations.created_by_mechanism='curricular_content_reuse_v1' AND (
 (learning_object_relations.metadata->>'review_batch'='ualg_tourism_reuse_20261203_r4' AND learning_object_relations.metadata->>'review_scope'='explicit_topic_match_existing_public_module')
 OR (learning_object_relations.metadata->>'curation_batch'='ualg_tourism_reuse_20261203_r5' AND learning_object_relations.metadata->>'review_scope'='source_first_activity_outline' AND ch.metadata->>'curation_batch'='ualg_tourism_reuse_20261203_r5' AND ch.metadata->>'editorial_release_review'='source_and_activity_checked')
 ))
 ))
 AND EXISTS (SELECT 1 FROM facodi.curricular_units u JOIN facodi.courses c ON c.id=u.course_id JOIN facodi.learning_objects p ON p.id=u.learning_object_id JOIN facodi.learning_objects cp ON cp.id=c.learning_object_id WHERE u.learning_object_id=parent_object_id AND c.slug IN ('turismo','gestao-hoteleira') AND c.metadata->>'curation_batch'='ualg_tourism_reuse_20261203' AND c.published AND c.status='active' AND u.published AND u.status='active' AND p.object_type='curricular_unit' AND p.published AND p.status='active' AND cp.object_type='course' AND cp.published AND cp.status='active')
);
CREATE POLICY facodi_public_read_ualg_tourism_20261203_module_sources
ON facodi.learning_object_relations FOR SELECT TO anon, authenticated
USING (
 relation_type='contains' AND created_by_mechanism='verified_external_reading_curation' AND metadata->>'review_status'='approved' AND metadata->>'curation_batch'='ualg_tourism_reuse_20261203_r5' AND metadata->>'review_scope'='external_landing_page'
 AND EXISTS (SELECT 1 FROM facodi.learning_objects p WHERE p.id=parent_object_id AND p.object_type='module' AND p.published AND p.status='active' AND p.metadata->>'curation_batch'='ualg_tourism_reuse_20261203_r5' AND p.metadata->>'editorial_release_review'='source_and_activity_checked' AND p.slug IN ('facodi-ualg-tourism-20261203-alojamento','facodi-ualg-tourism-20261203-direito','facodi-ualg-tourism-20261203-english-emails','facodi-ualg-tourism-20261203-estagio','facodi-ualg-tourism-20261203-gastronomia','facodi-ualg-tourism-20261203-gestao-alojamento','facodi-ualg-tourism-20261203-intro','facodi-ualg-tourism-20261203-maritimo','facodi-ualg-tourism-20261203-planeamento','facodi-ualg-tourism-20261203-rececao','facodi-ualg-tourism-20261203-sistema','facodi-ualg-tourism-20261203-sociologia','facodi-ualg-tourism-20261203-transportes'))
 AND EXISTS (SELECT 1 FROM facodi.learning_objects ch WHERE ch.id=child_object_id AND ch.object_type='external_resource' AND ch.published AND ch.status IN ('active','published') AND ch.source_url LIKE 'https://%')
);
