-- Resource detail shows five trail lessons around the current one, so return
-- that window with its total and position instead of the whole unit trail.
-- v1 remains for clients built before this contract.
CREATE OR REPLACE FUNCTION facodi.get_public_resource_context_v2(p_resource_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO ''
AS $$
  WITH memberships AS MATERIALIZED (
    SELECT r.parent_object_id, r.child_object_id, r.metadata->>'review_status' AS review_status
    FROM facodi.learning_object_relations r
    WHERE r.child_object_id = p_resource_id AND r.relation_type = 'contains'
  ), units AS MATERIALIZED (
    SELECT u.id, u.slug, u.title, u.code, u.ects, u.year, u.semester, u.learning_object_id,
           jsonb_build_object('slug', c.slug, 'title', c.title, 'code', c.code) AS courses
    FROM memberships r
    JOIN facodi.learning_objects resource ON resource.id = r.child_object_id
    JOIN facodi.curricular_units u ON u.learning_object_id = r.parent_object_id
    JOIN facodi.courses c ON c.id = u.course_id
    WHERE r.review_status = 'approved'
      AND resource.published AND resource.status IN ('active', 'published')
      AND u.published AND u.status = 'active'
      AND c.published AND c.status = 'active'
  ), trail AS MATERIALIZED (
    SELECT r.child_object_id AS id,
           (row_number() OVER (ORDER BY r.position NULLS LAST, r.child_object_id) - 1)::integer AS idx
    FROM facodi.learning_object_relations r
    JOIN facodi.learning_objects v ON v.id = r.child_object_id
    WHERE r.parent_object_id = (SELECT learning_object_id FROM units ORDER BY title, id LIMIT 1)
      AND r.relation_type = 'contains' AND r.metadata->>'review_status' = 'approved'
      AND v.object_type = 'video' AND v.published AND v.status IN ('active', 'published')
  ), frame AS (
    SELECT count(*)::integer AS total, max(idx) FILTER (WHERE id = p_resource_id) AS position
    FROM trail
  ), framed AS (
    -- Centre the current lesson; without one, start at the beginning of the trail.
    SELECT total, position, greatest(0, least(coalesce(position, -1) - 2, total - 5)) AS start
    FROM frame
  )
  SELECT jsonb_build_object(
    'units', (
      SELECT coalesce(jsonb_agg(to_jsonb(u) ORDER BY u.title, u.id), '[]'::jsonb)
      FROM units u
    ),
    'trail', (
      SELECT jsonb_build_object(
        'total', f.total, 'position', f.position, 'start', f.start,
        'items', (
          SELECT coalesce(jsonb_agg(jsonb_build_object(
            'id', v.id, 'slug', v.slug, 'title', v.title,
            -- Only the duration and creator keys read by the trail rows.
            'metadata', jsonb_strip_nulls(jsonb_build_object(
              'duration_seconds', v.metadata->'duration_seconds',
              'channel_name', v.metadata->'channel_name',
              'publisher_channel', v.metadata->'publisher_channel',
              'source_creator', v.metadata->'source_creator',
              'publisher', v.metadata->'publisher'
            ))
          ) ORDER BY t.idx), '[]'::jsonb)
          FROM trail t
          JOIN facodi.learning_objects v ON v.id = t.id
          WHERE t.idx >= f.start AND t.idx < f.start + 5
        )
      )
      FROM framed f
    )
  );
$$;

REVOKE ALL ON FUNCTION facodi.get_public_resource_context_v2(uuid) FROM PUBLIC, service_role;
GRANT EXECUTE ON FUNCTION facodi.get_public_resource_context_v2(uuid) TO anon, authenticated;
