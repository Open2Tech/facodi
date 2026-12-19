SET LOCAL lock_timeout = '5s';

CREATE OR REPLACE FUNCTION facodi.list_public_editorial_sequences_v2(
  p_unit_id uuid DEFAULT NULL,
  p_unit_code text DEFAULT NULL
)
RETURNS TABLE(
  playlist_id uuid,
  playlist_slug text,
  playlist_title text,
  playlist_description text,
  language text,
  item_count integer,
  unit_codes text[],
  cover_youtube_id text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = facodi, pg_temp
AS $function$
  select pl.id, pl.slug, pl.title, pl.description, pl.language,
    coalesce(vi.item_count, 0), coalesce(uc.codes, '{}'::text[]), vi.cover_youtube_id
  from facodi.learning_objects pl
  left join lateral (
    select count(*)::integer item_count,
      (array_agg(y.youtube_video_id order by lr.position, y.youtube_video_id))[1] cover_youtube_id
    from facodi.learning_object_relations lr
    join facodi.learning_objects v on v.id = lr.child_object_id
    join facodi.youtube_videos y on y.learning_object_id = v.id
    where lr.parent_object_id = pl.id
      and lr.relation_type = 'contains'
      and lr.metadata->>'review_status' = 'approved'
      and lr.metadata->>'review_scope' = 'title_and_channel_only'
      and v.object_type = 'video' and v.published and v.status = 'active'
      and y.status = 'published'
  ) vi on true
  left join lateral (
    select array_agg(distinct u.code order by u.code) codes,
      bool_or(u.id = p_unit_id) matches_unit
    from facodi.learning_object_relations rel
    join facodi.curricular_units u on u.learning_object_id = rel.parent_object_id
    join facodi.courses c on c.id = u.course_id
    where rel.child_object_id = pl.id
      and rel.relation_type = 'contains'
      and (
        (
          rel.metadata->>'review_status' = 'approved'
          and (
            rel.metadata->>'review_scope' in (
              'title_and_channel_only',
              'editorial_topic_and_existing_catalog_availability',
              'uc_programme_topic_match'
            )
            or rel.created_by_mechanism = 'existing_public_playlist_mapping'
          )
        )
        or (
          rel.created_by_mechanism = 'curricular_content_reuse_v1'
          and rel.metadata->>'basis' in ('same_institution_code_title','reviewed_shared_curricular_topics')
          and exists (
            select 1
            from facodi.curricular_units tu
            join facodi.courses tc on tc.id = tu.course_id
            join facodi.curricular_units du on du.learning_object_id::text = rel.metadata->>'donor_object_id'
            join facodi.courses dc on dc.id = du.course_id
            join facodi.learning_objects tp on tp.id = tu.learning_object_id
            join facodi.learning_objects dp on dp.id = du.learning_object_id
            where tu.learning_object_id = rel.parent_object_id
              and du.id <> tu.id
              and tu.code = rel.metadata->>'target_unit_code'
              and du.code = rel.metadata->>'donor_unit_code'
              and dc.slug = rel.metadata->>'donor_course'
              and lower(btrim(tu.title)) = lower(btrim(du.title))
              and nullif(btrim(tc.institution),'') is not null
              and tc.institution = dc.institution
              and (rel.metadata->>'basis' = 'reviewed_shared_curricular_topics' or tu.code = du.code)
              and tu.published and du.published
              and tc.published and dc.published
              and tp.published and dp.published
              and tu.status = 'active' and du.status = 'active'
              and tc.status = 'active' and dc.status = 'active'
              and tp.status = 'active' and dp.status = 'active'
          )
          and exists (
            select 1
            from facodi.learning_object_relations donor
            where donor.parent_object_id::text = rel.metadata->>'donor_object_id'
              and donor.child_object_id = rel.child_object_id
              and donor.relation_type = 'contains'
              and donor.metadata->>'review_status' = 'approved'
              and (
                donor.metadata->>'review_scope' in ('title_and_channel_only','uc_programme_topic_match')
                or donor.created_by_mechanism = 'existing_public_playlist_mapping'
              )
          )
        )
      )
      and u.published and u.status = 'active'
      and c.published and c.status = 'active'
  ) uc on true
  where pl.object_type = 'playlist'
    and pl.published and pl.status = 'active'
    and pl.metadata->>'playlist_type' = 'facodi_owned_editorial_sequence'
    and nullif(pl.metadata->>'canonical_playlist_slug','') is null
    and (
      p_unit_id is null
      or pl.id in (
        select candidate.child_object_id
        from facodi.curricular_units target
        join facodi.learning_object_relations candidate
          on candidate.parent_object_id = target.learning_object_id
        where candidate.relation_type = 'contains'
          and target.id = p_unit_id
      )
    )
    and (
      p_unit_code is null
      or pl.id in (
        select candidate.child_object_id
        from facodi.curricular_units target
        join facodi.learning_object_relations candidate
          on candidate.parent_object_id = target.learning_object_id
        where candidate.relation_type = 'contains'
          and target.code = p_unit_code
      )
    )
    and (p_unit_code is null or p_unit_code = any(uc.codes))
    and (p_unit_id is null or uc.matches_unit)
  order by pl.title, pl.id
  limit 500;
$function$;

REVOKE ALL ON FUNCTION facodi.list_public_editorial_sequences_v2(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION facodi.list_public_editorial_sequences_v2(uuid, text) TO anon, authenticated;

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
             and exists (
               select 1
               from facodi.learning_object_relations lr
               join facodi.learning_objects v on v.id = lr.child_object_id
               join facodi.youtube_videos y on y.learning_object_id = v.id
               where lr.parent_object_id = d.id
                 and lr.relation_type = 'contains'
                 and lr.metadata->>'review_status' = 'approved'
                 and lr.metadata->>'review_scope' = 'title_and_channel_only'
                 and v.object_type = 'video'
                 and v.published
                 and v.status = 'active'
                 and y.status = 'published'
             )
         ) AS sequence_count
  FROM (
    SELECT id, object_type, object_metadata, relation_metadata, relation_mechanism
    FROM direct
    UNION ALL
    SELECT v.id, v.object_type, v.metadata, null::jsonb, null::text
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

CREATE OR REPLACE VIEW facodi.public_unit_coverage_v1
WITH (security_invoker = true)
AS
SELECT course_id,
       course_code,
       curricular_unit_id AS unit_id,
       curricular_unit_object_id AS unit_object_id,
       curricular_unit_code AS unit_code,
       curricular_unit_title AS unit_title,
       year,
       semester,
       curricular_category,
       elective_group,
       official_hours,
       video_count,
       reading_count,
       collection_count,
       coverage_status,
       sequence_count
FROM facodi.course_unit_content_coverage;

REVOKE ALL ON facodi.public_unit_coverage_v1 FROM PUBLIC, anon, authenticated;
GRANT SELECT ON facodi.public_unit_coverage_v1 TO anon, authenticated;

COMMENT ON VIEW facodi.public_unit_coverage_v1 IS
  'Stable public coverage contract backed by course_unit_content_coverage. '
  'Exposes canonical approved, visible video, external-resource, collection and editorial-sequence counts per published unit. '
  'Coverage status reflects video and reading presence only, not curriculum alignment, pedagogical quality or sufficiency.';

NOTIFY pgrst, 'reload schema';
