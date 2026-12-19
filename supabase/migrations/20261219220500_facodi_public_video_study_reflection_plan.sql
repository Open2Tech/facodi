-- Evaluate relation RLS once for the known video instead of planning three reads.
CREATE OR REPLACE FUNCTION facodi.get_public_video_study_reflection_v1(p_youtube_id text)
RETURNS TABLE (guiding_question text, practice_activity text, editorial_playlists jsonb)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO ''
AS $$
  WITH video AS MATERIALIZED (
    SELECT resource.id
    FROM facodi.youtube_videos source
    JOIN facodi.learning_objects resource ON resource.id = source.learning_object_id
    WHERE source.youtube_video_id = p_youtube_id AND source.status = 'published'
      AND resource.object_type = 'video' AND resource.published AND resource.status = 'active'
  ), links AS MATERIALIZED (
    SELECT link.parent_object_id, link.child_object_id, link.position, link.metadata, link.created_by_mechanism
    FROM video
    JOIN facodi.learning_object_relations link
      ON link.parent_object_id = video.id OR link.child_object_id = video.id
    WHERE link.relation_type = 'contains'
      AND (link.metadata->>'review_status' = 'approved'
        OR link.metadata->>'relationship' = 'original_study_checkpoint_for_youtube_video')
  )
  SELECT checkpoint.guiding_question, checkpoint.practice_activity, coalesce((
    SELECT jsonb_agg(jsonb_build_object('playlist_slug', sequence.slug, 'playlist_title', sequence.title)
                     ORDER BY sequence.title, placement.position, sequence.slug)
    FROM links placement
    JOIN facodi.learning_objects sequence ON sequence.id = placement.parent_object_id
    WHERE placement.child_object_id = video.id
      AND placement.metadata @> '{"show_study_reflection":true,"review_status":"approved","review_scope":"title_and_channel_only"}'::jsonb
      AND sequence.object_type = 'playlist'
      AND sequence.published AND sequence.status = 'active'
      AND sequence.metadata->>'playlist_type' = 'facodi_owned_editorial_sequence'
  ), '[]'::jsonb)
  FROM video
  CROSS JOIN LATERAL (
    SELECT reflection.metadata->>'guiding_question' AS guiding_question,
           reflection.metadata->>'suggested_practice' AS practice_activity
    FROM links link
    JOIN facodi.learning_objects reflection ON reflection.id = link.child_object_id
    WHERE link.parent_object_id = video.id
      AND link.metadata->>'relationship' = 'original_study_checkpoint_for_youtube_video'
      AND (link.metadata->>'review_status' = 'approved'
        OR (NOT (link.metadata ? 'review_status') AND link.created_by_mechanism = 'structured_catalog_import'))
      AND reflection.object_type = 'topic'
      AND reflection.published AND reflection.status = 'active'
    ORDER BY link.position NULLS LAST, reflection.id
    LIMIT 1
  ) checkpoint
  WHERE EXISTS (
    SELECT 1
    FROM links link
    JOIN facodi.curricular_units unit ON unit.learning_object_id = link.parent_object_id
    JOIN facodi.courses course ON course.id = unit.course_id
    WHERE link.child_object_id = video.id
      AND link.metadata->>'review_status' = 'approved'
      AND unit.published AND unit.status = 'active'
      AND course.published AND course.status = 'active'
  );
$$;
