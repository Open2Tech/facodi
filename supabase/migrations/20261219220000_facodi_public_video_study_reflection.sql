-- Read the published reflection from its resource, independently of sequence placement.
CREATE FUNCTION facodi.get_public_video_study_reflection_v1(p_youtube_id text)
RETURNS TABLE (guiding_question text, practice_activity text, editorial_playlists jsonb)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO ''
AS $$
  SELECT checkpoint.guiding_question, checkpoint.practice_activity, coalesce((
    SELECT jsonb_agg(jsonb_build_object('playlist_slug', sequence.slug, 'playlist_title', sequence.title)
                     ORDER BY sequence.title, placement.position, sequence.slug)
    FROM facodi.learning_object_relations placement
    JOIN facodi.learning_objects sequence ON sequence.id = placement.parent_object_id
    WHERE placement.child_object_id = video.id
      AND placement.relation_type = 'contains'
      AND placement.metadata @> '{"show_study_reflection":true,"review_status":"approved","review_scope":"title_and_channel_only"}'::jsonb
      AND sequence.object_type = 'playlist'
      AND sequence.published AND sequence.status = 'active'
      AND sequence.metadata->>'playlist_type' = 'facodi_owned_editorial_sequence'
  ), '[]'::jsonb)
  FROM facodi.youtube_videos source
  JOIN facodi.learning_objects video ON video.id = source.learning_object_id
  CROSS JOIN LATERAL (
    SELECT reflection.metadata->>'guiding_question' AS guiding_question,
           reflection.metadata->>'suggested_practice' AS practice_activity
    FROM facodi.learning_object_relations link
    JOIN facodi.learning_objects reflection ON reflection.id = link.child_object_id
    WHERE link.parent_object_id = video.id
      AND link.relation_type = 'contains'
      AND link.metadata->>'relationship' = 'original_study_checkpoint_for_youtube_video'
      AND (link.metadata->>'review_status' = 'approved'
        OR (NOT (link.metadata ? 'review_status') AND link.created_by_mechanism = 'structured_catalog_import'))
      AND reflection.object_type = 'topic'
      AND reflection.published AND reflection.status = 'active'
    ORDER BY link.position NULLS LAST, reflection.id
    LIMIT 1
  ) checkpoint
  WHERE source.youtube_video_id = p_youtube_id AND source.status = 'published'
    AND video.object_type = 'video' AND video.published AND video.status = 'active'
    AND EXISTS (
      SELECT 1
      FROM facodi.learning_object_relations link
      JOIN facodi.curricular_units unit ON unit.learning_object_id = link.parent_object_id
      JOIN facodi.courses course ON course.id = unit.course_id
      WHERE link.child_object_id = video.id
        AND link.relation_type = 'contains'
        AND link.metadata->>'review_status' = 'approved'
        AND unit.published AND unit.status = 'active'
        AND course.published AND course.status = 'active'
    );
$$;

REVOKE ALL ON FUNCTION facodi.get_public_video_study_reflection_v1(text) FROM PUBLIC, service_role;
GRANT EXECUTE ON FUNCTION facodi.get_public_video_study_reflection_v1(text) TO anon, authenticated;
