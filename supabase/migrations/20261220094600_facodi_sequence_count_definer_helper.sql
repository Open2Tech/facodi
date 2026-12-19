SET LOCAL lock_timeout = '5s';

CREATE OR REPLACE FUNCTION facodi.get_public_editorial_sequence_count_v1(p_unit_id uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = facodi, pg_temp
AS $function$
  select count(distinct pl.id)::integer
  from facodi.curricular_units u
  join facodi.learning_object_relations rel
    on rel.parent_object_id = u.learning_object_id
   and rel.relation_type = 'contains'
   and rel.metadata->>'review_status' = 'approved'
  join facodi.learning_objects pl
    on pl.id = rel.child_object_id
   and pl.object_type = 'playlist'
   and pl.published
   and pl.status = 'active'
   and pl.metadata->>'playlist_type' = 'facodi_owned_editorial_sequence'
   and nullif(pl.metadata->>'canonical_playlist_slug','') is null
  join facodi.courses c
    on c.id = u.course_id
   and c.published
   and c.status = 'active'
  where u.id = p_unit_id
    and u.published
    and u.status = 'active'
    and (
      rel.metadata->>'review_scope' in (
        'title_and_channel_only',
        'editorial_topic_and_existing_catalog_availability',
        'uc_programme_topic_match'
      )
      or rel.created_by_mechanism = 'existing_public_playlist_mapping'
    )
    and exists (
      select 1
      from facodi.learning_object_relations lr
      join facodi.learning_objects v on v.id = lr.child_object_id
      join facodi.youtube_videos y on y.learning_object_id = v.id
      where lr.parent_object_id = pl.id
        and lr.relation_type = 'contains'
        and lr.metadata->>'review_status' = 'approved'
        and lr.metadata->>'review_scope' = 'title_and_channel_only'
        and v.object_type = 'video'
        and v.published
        and v.status = 'active'
        and y.status = 'published'
    );
$function$;

REVOKE ALL ON FUNCTION facodi.get_public_editorial_sequence_count_v1(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION facodi.get_public_editorial_sequence_count_v1(uuid) TO anon, authenticated;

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
       facodi.get_public_editorial_sequence_count_v1(u.id) AS sequence_count
FROM facodi.courses c
JOIN facodi.curricular_units u ON u.course_id = c.id
CROSS JOIN LATERAL (
  WITH direct AS MATERIALIZED (
    SELECT child.id,
           child.object_type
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
         count(distinct x.id) filter(where x.object_type = 'collection')::integer AS collection_count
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
