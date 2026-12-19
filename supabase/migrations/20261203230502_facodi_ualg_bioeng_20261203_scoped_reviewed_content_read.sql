CREATE POLICY facodi_public_read_ualg_bioeng_20261203_reviewed ON facodi.learning_object_relations FOR SELECT TO anon,authenticated USING (
 relation_type='contains' AND created_by_mechanism='curricular_content_reuse_v1' AND metadata->>'review_status'='approved'
 AND (
 (
   ((metadata->>'review_batch'='ualg_food_agro_bioeng_20261203_bioeng_r4' AND metadata->>'review_scope' IN ('previously_reviewed_source_and_explicit_topic_match','module_title_and_explicit_topic_match'))
    OR (metadata->>'review_batch'='ualg_food_agro_bioeng_20261203_bioeng_r5' AND metadata->>'review_scope'='source_first_activity_outline'))
   AND EXISTS(SELECT 1 FROM facodi.curricular_units u JOIN facodi.courses c ON c.id=u.course_id JOIN facodi.learning_objects p ON p.id=u.learning_object_id JOIN facodi.learning_objects cp ON cp.id=c.learning_object_id WHERE u.learning_object_id=learning_object_relations.parent_object_id AND c.slug='bioengenharia' AND c.metadata->>'curation_batch'='ualg_food_agro_bioeng_20261203' AND c.published AND c.status='active' AND u.published AND u.status='active' AND p.object_type='curricular_unit' AND p.published AND p.status='active' AND cp.object_type='course' AND cp.published AND cp.status='active')
   AND EXISTS(SELECT 1 FROM facodi.learning_objects ch WHERE ch.id=learning_object_relations.child_object_id AND ch.published AND ch.status IN ('active','published') AND (
    (ch.object_type='external_resource' AND learning_object_relations.metadata->>'review_batch'='ualg_food_agro_bioeng_20261203_bioeng_r4' AND learning_object_relations.metadata->>'review_scope'='previously_reviewed_source_and_explicit_topic_match')
    OR (ch.object_type='module' AND learning_object_relations.metadata->>'review_batch'='ualg_food_agro_bioeng_20261203_bioeng_r4' AND learning_object_relations.metadata->>'review_scope'='module_title_and_explicit_topic_match')
    OR (ch.object_type='module' AND learning_object_relations.metadata->>'review_batch'='ualg_food_agro_bioeng_20261203_bioeng_r5' AND learning_object_relations.metadata->>'review_scope'='source_first_activity_outline' AND ch.metadata->>'curation_batch'='ualg_food_agro_bioeng_20261203_bioeng_r5' AND ch.metadata->>'editorial_release_review'='source_and_activity_checked')
   ))
 )
 OR (
 metadata->>'review_batch'='ualg_food_agro_bioeng_20261203_bioeng_r5' AND metadata->>'review_scope'='publisher_html_page_and_topic'
 AND EXISTS(SELECT 1 FROM facodi.learning_objects p WHERE p.id=learning_object_relations.parent_object_id AND p.object_type='module' AND p.published AND p.status='active' AND p.metadata->>'curation_batch'='ualg_food_agro_bioeng_20261203_bioeng_r5' AND p.metadata->>'editorial_release_review'='source_and_activity_checked' AND p.slug IN ('facodi-ualg-bioeng-20261203-biosignals','facodi-ualg-bioeng-20261203-circuits','facodi-ualg-bioeng-20261203-biomaterials','facodi-ualg-bioeng-20261203-bio-project','facodi-ualg-bioeng-20261203-biomechanics','facodi-ualg-bioeng-20261203-lab-evidence'))
 AND EXISTS(SELECT 1 FROM facodi.learning_objects ch WHERE ch.id=learning_object_relations.child_object_id AND ch.object_type='external_resource' AND ch.published AND ch.status IN ('active','published') AND ch.source_url LIKE 'https://%')
 )
 )
);
