CREATE POLICY facodi_public_read_ualg_biotech_20261203_approved
ON facodi.learning_object_relations FOR SELECT TO anon, authenticated
USING (
 relation_type='contains' AND metadata->>'review_status'='approved'
 AND created_by_mechanism='curricular_content_reuse_v1'
 AND EXISTS (SELECT 1 FROM facodi.learning_objects ch WHERE ch.id=learning_object_relations.child_object_id AND ch.published AND ch.status IN ('active','published') AND (
 (ch.object_type='external_resource' AND learning_object_relations.metadata->>'review_batch'='ualg_science_engineering_20261203_biotech_r6' AND learning_object_relations.metadata->>'review_scope'='previously_reviewed_source_and_explicit_topic_match')
 OR (ch.object_type='module' AND learning_object_relations.metadata->>'review_batch'='ualg_science_engineering_20261203_r4' AND learning_object_relations.metadata->>'review_scope'='module_title_and_same_code_or_explicit_topic_match')
 ))
 AND EXISTS (SELECT 1 FROM facodi.curricular_units u JOIN facodi.courses c ON c.id=u.course_id JOIN facodi.learning_objects p ON p.id=u.learning_object_id JOIN facodi.learning_objects cp ON cp.id=c.learning_object_id WHERE u.learning_object_id=learning_object_relations.parent_object_id AND c.slug='biotecnologia' AND c.metadata->>'curation_batch'='ualg_science_engineering_20261203' AND c.published AND c.status='active' AND u.published AND u.status='active' AND coalesce(u.metadata->>'is_placeholder','false')='false' AND p.object_type='curricular_unit' AND p.published AND p.status='active' AND cp.object_type='course' AND cp.published AND cp.status='active')
);
