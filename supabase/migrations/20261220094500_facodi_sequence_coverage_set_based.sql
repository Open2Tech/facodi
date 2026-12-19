SET LOCAL lock_timeout = '5s';

CREATE OR REPLACE VIEW facodi.course_unit_content_coverage
WITH (security_invoker = true)
AS
SELECT c.id AS course_id,
       c.code AS course_code,
       u.id AS curricular_unit_id,
       u.learning_object_id AS curricular_unit_object_id,
       u.code AS curricular_unit_code,
       u.title AS curricular_unit_title,
       u.year,
       u.semester,
       u.metadata->>'curricular_category' AS curricular_category,
       u.metadata->>'elective_group' AS elective_group,
       CASE WHEN jsonb_typeof(u.metadata->'official_hours') = 'number'
            THEN (u.metadata->>'official_hours')::numeric ELSE null END AS official_hours,
       a.video_count,
       a.reading_count,
       a.collection_count,
       CASE
         WHEN a.video_count > 0 AND a.reading_count > 0 THEN 'video_and_reading'
         WHEN a.video_count > 0 THEN 'video_only'
         WHEN a.reading_count > 0 THEN 'reading_only'
         ELSE 'no_approved_resources'
       END AS coverage_status,
       a.sequence_count
FROM facodi.courses c
JOIN facodi.curricular_units u ON u.course_id = c.id
CROSS JOIN LATERAL (
  WITH direct AS MATERIALIZED (
    SELECT child.id,
           child.object_type,
           child.metadata AS object_metadata,
           r.metadata AS relation_metadata,
           r.created_by_mechanism AS relation_mechanism
    FROM facodi.learning_object_relations r
    JOIN facodi.learning_objects child ON child.id = r.child_object_id
    WHERE r.parent_object_id = u.learning_object_id
      AND r.relation_type = 'contains'
      AND r.metadata->>'review_status' = 'approved'
      AND child.published = true
      AND child.status in ('active','published')
  )
  SELECT count(distinct x.id) filter(where x.object_type = 'video')::integer AS video_count,
         count(distinct x.id) filter(where x.object_type = 'external_resource')::integer AS reading_count,
         count(distinct x.id) filter(where x.object_type = 'collection')::integer AS collection_count,
         (
           select count(distinct d.id)::integer
           from direct d
           where d.object_type = 'playlist'
             and d.object_metadata->>'playlist_type' = 'facodi_owned_editorial_sequence'
             and nullif(d.object_metadata->>'canonical_playlist_slug','') is null
             and (
               d.relation_metadata->>'review_scope' in (
                 'title_and_channel_only',
                 'editorial_topic_and_existing_catalog_availability',
                 'uc_programme_topic_match'
               )
               or d.relation_mechanism = 'existing_public_playlist_mapping'
             )
         ) AS sequence_count
  FROM (
    SELECT id, object_type
    FROM direct
    UNION ALL
    SELECT v.id, v.object_type
    FROM direct d
    JOIN facodi.learning_object_relations pr
      ON pr.parent_object_id = d.id
     AND pr.relation_type = 'contains'
     AND pr.metadata->>'review_status' = 'approved'
    JOIN facodi.learning_objects v
      ON v.id = pr.child_object_id
     AND v.published = true
     AND v.status in ('active','published')
     AND v.object_type = 'video'
    WHERE d.object_type = 'playlist'
      AND c.slug like 'idiomas-%'
  ) x
) a
WHERE c.published = true
  AND c.status = 'active'
  AND u.published = true
  AND u.status = 'active';

REVOKE ALL ON facodi.course_unit_content_coverage FROM PUBLIC;
GRANT SELECT ON facodi.course_unit_content_coverage TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
