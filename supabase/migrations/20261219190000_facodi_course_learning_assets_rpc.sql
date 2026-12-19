-- Course pages read the materials of a course and its units in one statement.
-- The client previously issued one PostgREST embed per 20 parents in parallel; on the
-- shared micro instance those concurrent plans of the 24 relation policies hit the anon
-- statement timeout. SECURITY INVOKER keeps the caller's RLS on both tables, and a jsonb
-- scalar is not truncated by the Data API row cap.
CREATE OR REPLACE FUNCTION facodi.list_course_learning_assets_v1(p_parent_ids uuid[])
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO ''
AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object(
      'parent_object_id', r.parent_object_id,
      'child_object_id', r.child_object_id,
      'position', r.position,
      'review_status', r.metadata->>'review_status',
      'child', jsonb_build_object(
        'id', c.id, 'slug', c.slug, 'title', c.title, 'description', c.description,
        'source_url', c.source_url, 'object_type', c.object_type, 'source_type', c.source_type,
        'playlist_type', c.metadata->>'playlist_type',
        'youtube_video_id', c.metadata->>'youtube_video_id',
        'duration_seconds', c.metadata->'duration_seconds',
        'channel_name', c.metadata->>'channel_name',
        'publisher_channel', c.metadata->>'publisher_channel',
        'source_creator', c.metadata->>'source_creator',
        'publisher', c.metadata->>'publisher'))
    ORDER BY r.position NULLS LAST, r.parent_object_id, r.child_object_id), '[]'::jsonb)
  FROM facodi.learning_object_relations r
  JOIN facodi.learning_objects c ON c.id = r.child_object_id
  WHERE r.parent_object_id = ANY (p_parent_ids)
    AND r.relation_type = 'contains'
    AND c.object_type IN ('video', 'playlist', 'external_resource', 'document')
    AND c.published
    AND c.status IN ('active', 'published');
$$;

REVOKE ALL ON FUNCTION facodi.list_course_learning_assets_v1(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION facodi.list_course_learning_assets_v1(uuid[]) TO anon, authenticated, service_role;
