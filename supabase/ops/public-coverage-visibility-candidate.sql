-- FACODI-only publication guard; preserves signatures, owners, grants and existing count semantics.
SET LOCAL lock_timeout = '3s';

CREATE OR REPLACE FUNCTION facodi.get_public_unit_coverage_v1()
 RETURNS TABLE(unit_id uuid, course_id uuid, title text, resources integer, types jsonb)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'facodi', 'pg_temp'
AS $function$
  WITH links AS (
    SELECT DISTINCT r.parent_object_id, lo.id, lo.object_type
    FROM learning_object_relations r
    JOIN learning_objects parent ON parent.id = r.parent_object_id
      AND parent.published AND parent.status IN ('active', 'published')
    JOIN learning_objects lo ON lo.id = r.child_object_id
    WHERE r.relation_type = 'contains'
      AND r.metadata->>'review_status' = 'approved'
      AND lo.published AND lo.status IN ('active', 'published')
      AND lo.object_type NOT IN ('course', 'curricular_unit')
  ), per_unit AS (
    SELECT parent_object_id, sum(n)::int AS resources, jsonb_object_agg(object_type, n) AS types
    FROM (SELECT parent_object_id, object_type, count(*)::int AS n FROM links GROUP BY 1, 2) t
    GROUP BY parent_object_id
  )
  SELECT u.id, u.course_id, u.title, coalesce(p.resources, 0), coalesce(p.types, '{}')
  FROM curricular_units u
  JOIN courses c ON c.id = u.course_id AND c.published AND c.status = 'active'
  LEFT JOIN per_unit p ON p.parent_object_id = u.learning_object_id
  WHERE u.published AND u.status = 'active'
$function$
;

CREATE OR REPLACE FUNCTION facodi.get_public_editorial_sequence_count_v1(p_unit_id uuid)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'facodi', 'pg_temp'
AS $function$
  select count(distinct pl.id)::integer
  from facodi.curricular_units u
  join facodi.learning_objects anchor on anchor.id = u.learning_object_id
    and anchor.published and anchor.status in ('active', 'published')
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
$function$
;
