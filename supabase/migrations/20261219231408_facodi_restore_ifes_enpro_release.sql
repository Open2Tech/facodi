-- Restore the previously released Ifes complementary study resources (2026-12-03).
-- This policy does not approve any new association or change existing editorial evidence.
CREATE POLICY facodi_public_read_ifes_enpro_release_20261203
ON facodi.learning_object_relations
FOR SELECT TO anon, authenticated
USING (
  CASE WHEN relation_type = 'contains'
    AND metadata->>'review_status' = 'approved'
    AND metadata->>'approval_batch' = 'ifes_enpro_release_20261203_v1'
    AND created_at < timestamptz '2026-12-04 00:00:00+00'
  THEN EXISTS (
    SELECT 1
    FROM facodi.learning_objects p
    JOIN facodi.learning_objects ch ON ch.id = learning_object_relations.child_object_id
    JOIN facodi.curricular_units u ON (
      (p.object_type = 'curricular_unit' AND u.learning_object_id = p.id)
      OR (p.object_type = 'module' AND u.id::text = p.metadata->>'associated_unit_id')
    )
    JOIN facodi.courses co ON co.id = u.course_id
    WHERE p.id = learning_object_relations.parent_object_id
      AND p.published AND p.status IN ('active','published')
      AND ch.published AND ch.status IN ('active','published')
      AND u.published AND u.status = 'active'
      AND co.published AND co.status = 'active'
      AND co.slug = 'ifes-cariacica-engenharia-producao-2023'
      AND (
        (p.object_type = 'curricular_unit' AND (
          (ch.object_type = 'module'
            AND learning_object_relations.metadata->>'review_scope' = 'complementary_editorial_sequence'
            AND ch.metadata->>'publication_batch' = 'ifes_enpro_release_20261203_v1'
            AND ch.metadata->>'editorial_status' = 'published_complementary'
            AND ch.metadata->>'associated_unit_id' = u.id::text)
          OR (ch.object_type IN ('playlist','video','document','external_resource')
            AND learning_object_relations.metadata->>'review_scope' = 'editorial_topic_and_existing_catalog_availability')
        ))
        OR (p.object_type = 'module'
          AND p.metadata->>'publication_batch' = 'ifes_enpro_release_20261203_v1'
          AND p.metadata->>'editorial_status' = 'published_complementary'
          AND ch.object_type IN ('playlist','video','document','external_resource')
          AND learning_object_relations.metadata->>'review_scope' = 'editorial_topic_and_existing_catalog_availability')
      )
  ) ELSE false END
);
