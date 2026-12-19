-- Restore the other three previously released Ifes courses under the same narrow rule.
ALTER POLICY facodi_public_read_ifes_enpro_release_20261203
ON facodi.learning_object_relations
USING (
  CASE WHEN relation_type = 'contains'
    AND metadata->>'review_status' = 'approved'
    AND metadata->>'approval_batch' IN (
      'ifes_enpro_release_20261203_v1',
      'ifes_ibatiba_release_20261203_v1',
      'ifes_cachoeiro_release_20261203_v1',
      'ifes_log_release_20261203_v1')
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
    JOIN (VALUES
      ('ifes-cariacica-engenharia-producao-2023','ifes_enpro_release_20261203_v1'),
      ('ifes-ibatiba-informatica-subsequente-2025','ifes_ibatiba_release_20261203_v1'),
      ('ifes-cachoeiro-informatica-internet-concomitante','ifes_cachoeiro_release_20261203_v1'),
      ('ifes-cariacica-logistica-subsequente','ifes_log_release_20261203_v1')
    ) AS release(course_slug, batch) ON release.course_slug = co.slug
      AND release.batch = learning_object_relations.metadata->>'approval_batch'
    WHERE p.id = learning_object_relations.parent_object_id
      AND p.published AND p.status IN ('active','published')
      AND ch.published AND ch.status IN ('active','published')
      AND u.published AND u.status = 'active'
      AND co.published AND co.status = 'active'
      AND (
        (p.object_type = 'curricular_unit' AND (
          (ch.object_type = 'module'
            AND learning_object_relations.metadata->>'review_scope' = 'complementary_editorial_sequence'
            AND ch.metadata->>'publication_batch' = release.batch
            AND ch.metadata->>'editorial_status' = 'published_complementary'
            AND ch.metadata->>'associated_unit_id' = u.id::text)
          OR (ch.object_type IN ('playlist','video','document','external_resource')
            AND learning_object_relations.metadata->>'review_scope' = 'editorial_topic_and_existing_catalog_availability')
        ))
        OR (p.object_type = 'module'
          AND p.metadata->>'publication_batch' = release.batch
          AND p.metadata->>'editorial_status' = 'published_complementary'
          AND ch.object_type IN ('playlist','video','document','external_resource')
          AND learning_object_relations.metadata->>'review_scope' = 'editorial_topic_and_existing_catalog_availability')
      )
  ) ELSE false END
);
ALTER POLICY facodi_public_read_ifes_enpro_release_20261203
ON facodi.learning_object_relations
RENAME TO facodi_public_read_ifes_historical_release_20261203;
