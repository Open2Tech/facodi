-- v1 repeats every child object once per relation; a material shared by several units of
-- a large course was serialized up to 4 times (biologia: 1178 relations, 456 objects).
-- v2 returns each visible object once with its links to the requested parents, ordered by
-- first appearance so the Data API gzip still sees related cards together. SECURITY
-- INVOKER keeps the caller's RLS on both reads; v1 stays for clients on the previous bundle.
CREATE OR REPLACE FUNCTION facodi.list_course_learning_assets_v2(p_parent_ids uuid[])
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO ''
AS $$
  WITH rel AS (
    SELECT r.parent_object_id, r.child_object_id, r.position, r.metadata->>'review_status' AS review_status,
      row_number() OVER (ORDER BY r.position NULLS LAST, r.parent_object_id, r.child_object_id) AS rn
    FROM facodi.learning_object_relations r
    JOIN facodi.learning_objects c ON c.id = r.child_object_id
    WHERE r.parent_object_id = ANY (p_parent_ids)
      AND r.relation_type = 'contains'
      AND c.object_type IN ('video', 'playlist', 'external_resource', 'document')
      AND c.published
      AND c.status IN ('active', 'published')
  )
  SELECT coalesce(jsonb_agg(o.object ORDER BY o.first_rn), '[]'::jsonb)
  FROM (
    SELECT min(rel.rn) AS first_rn, jsonb_build_object(
        'id', c.id, 'slug', c.slug, 'title', c.title, 'description', c.description,
        'source_url', c.source_url, 'object_type', c.object_type, 'source_type', c.source_type,
        'playlist_type', c.metadata->>'playlist_type',
        'youtube_video_id', c.metadata->>'youtube_video_id',
        'duration_seconds', c.metadata->'duration_seconds',
        'channel_name', c.metadata->>'channel_name',
        'publisher_channel', c.metadata->>'publisher_channel',
        'source_creator', c.metadata->>'source_creator',
        'publisher', c.metadata->>'publisher',
        'links', jsonb_agg(jsonb_build_object(
            'parent_object_id', rel.parent_object_id,
            'position', rel.position,
            'review_status', rel.review_status) ORDER BY rel.rn)) AS object
    FROM rel
    JOIN facodi.learning_objects c ON c.id = rel.child_object_id
    GROUP BY c.id
  ) o;
$$;

REVOKE ALL ON FUNCTION facodi.list_course_learning_assets_v2(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION facodi.list_course_learning_assets_v2(uuid[]) TO anon, authenticated, service_role;
