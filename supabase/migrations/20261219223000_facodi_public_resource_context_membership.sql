-- Select memberships by child ID before filtering review status, so this lookup
-- does not scan the position-first partial index used by featured videos.
CREATE OR REPLACE FUNCTION facodi.get_public_resource_context_v1(p_resource_id uuid)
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
  )
  SELECT jsonb_build_object(
    'units', (
      SELECT coalesce(jsonb_agg(to_jsonb(u) ORDER BY u.title, u.id), '[]'::jsonb)
      FROM units u
    ),
    'sequence', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', v.id, 'slug', v.slug, 'title', v.title, 'object_type', v.object_type,
        'language', v.language, 'metadata', v.metadata, 'source_url', v.source_url
      ) ORDER BY r.position NULLS LAST, r.child_object_id), '[]'::jsonb)
      FROM facodi.learning_object_relations r
      JOIN facodi.learning_objects v ON v.id = r.child_object_id
      WHERE r.parent_object_id = (SELECT learning_object_id FROM units ORDER BY title, id LIMIT 1)
        AND r.relation_type = 'contains' AND r.metadata->>'review_status' = 'approved'
        AND v.object_type = 'video' AND v.published AND v.status IN ('active', 'published')
    )
  );
$$;
