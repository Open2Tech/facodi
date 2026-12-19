CREATE POLICY facodi_public_read_usp_audiovisual_preview ON facodi.learning_object_relations FOR SELECT TO anon,authenticated USING (
CASE WHEN relation_type='contains' AND metadata->>'publication_batch'='usp_audiovisual_public_preview_v1' AND metadata->>'publication_review_status'='approved_reference_preview' THEN EXISTS (
SELECT 1 FROM facodi.learning_objects p JOIN facodi.learning_objects ch ON ch.id=learning_object_relations.child_object_id
WHERE p.id=learning_object_relations.parent_object_id AND p.published AND ch.published AND p.status IN ('active','published') AND ch.status IN ('active','published')
AND (
(p.object_type='course' AND p.slug='usp-cinema-audiovisual' AND ch.object_type='curricular_unit' AND ch.metadata->>'publication_batch'='usp_audiovisual_public_preview_v1')
OR (p.object_type='curricular_unit' AND p.metadata->>'publication_batch'='usp_audiovisual_public_preview_v1' AND ch.object_type IN ('video','external_resource','playlist'))
OR (p.object_type='playlist' AND p.slug LIKE 'usp-av-sequencia-%' AND p.metadata->>'publication_batch'='usp_audiovisual_public_preview_v1' AND ch.object_type='topic' AND ch.metadata->>'sequence_slug'=p.slug AND ch.metadata->>'publication_batch'='usp_audiovisual_public_preview_v1')
))
ELSE false END
);
