-- Preserve the original reflection placements, not every reuse of the same video.
UPDATE facodi.learning_object_relations link
SET metadata = link.metadata || '{"show_study_reflection":true}'::jsonb
FROM facodi.learning_objects sequence
WHERE sequence.id = link.parent_object_id
  AND sequence.object_type = 'playlist'
  AND sequence.published AND sequence.status = 'active'
  AND sequence.metadata->>'playlist_type' = 'facodi_owned_editorial_sequence'
  AND sequence.slug LIKE 'facodi-playlist-ifes-%'
  AND link.relation_type = 'contains'
  AND link.metadata->>'review_status' = 'approved'
  AND link.metadata->>'review_scope' = 'title_and_channel_only'
  AND link.metadata->>'curation_batch' = 'facodi_ifes_2026_three_edu_channels_playlist_curation_20261115'
  AND NOT (link.metadata ? 'show_study_reflection')
  AND EXISTS (
    SELECT 1
    FROM facodi.youtube_videos video
    CROSS JOIN LATERAL facodi.get_public_course_creator_video_study_v1(video.youtube_video_id) reflection
    WHERE video.learning_object_id = link.child_object_id
      AND reflection.video_id = video.youtube_video_id
  );

-- Add optional lesson metadata without changing the v3 signature or the v2 payload.
CREATE OR REPLACE FUNCTION facodi.get_public_editorial_playlist_v3(p_slug text)
RETURNS TABLE (
  playlist_id uuid,
  playlist_slug text,
  playlist_title text,
  playlist_description text,
  language text,
  item_count integer,
  verified_metadata_count integer,
  items jsonb,
  curricular_units jsonb,
  companion_guide jsonb
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO ''
AS $$
  SELECT sequence.playlist_id, sequence.playlist_slug, sequence.playlist_title,
    sequence.playlist_description, sequence.language, sequence.item_count, sequence.verified_metadata_count,
    CASE WHEN placement.video_ids IS NULL THEN sequence.items ELSE coalesce((
      SELECT jsonb_agg(
        CASE WHEN item->>'video_id' = ANY (placement.video_ids)
          THEN item || '{"show_study_reflection":true}'::jsonb
          ELSE item END
        ORDER BY ordinal
      )
      FROM jsonb_array_elements(sequence.items) WITH ORDINALITY AS lesson(item, ordinal)
    ), sequence.items) END,
    sequence.curricular_units, (
    SELECT jsonb_build_object(
      'slug', guide.slug,
      'title', guide.title,
      'learningGoal', guide.metadata->>'learning_goal',
      'guidingQuestions', coalesce(guide.metadata->'guiding_questions', '[]'::jsonb),
      'activity', guide.metadata->>'original_practical_activity',
      'deliverable', guide.metadata->>'suggested_deliverable',
      'teacherApproved', coalesce(guide.metadata->'teacher_approved', 'false'::jsonb)
    )
    FROM facodi.learning_object_relations link
    JOIN facodi.learning_objects guide ON guide.id = link.child_object_id
    WHERE link.parent_object_id = sequence.playlist_id
      AND link.relation_type = 'contains'
      AND link.metadata->>'relationship' = 'original_facodi_study_guide'
      -- Preserve public historical imports without inferring an editorial review.
      AND (link.metadata->>'review_status' = 'approved'
        OR (NOT (link.metadata ? 'review_status') AND link.created_by_mechanism = 'structured_catalog_import'))
      AND guide.object_type = 'document'
      AND guide.published AND guide.status = 'active'
    ORDER BY link.position NULLS LAST, guide.id
    LIMIT 1
  )
  FROM facodi.get_public_editorial_playlist_v2(p_slug) sequence
  LEFT JOIN LATERAL (
    SELECT array_agg(link.child_object_id::text) AS video_ids
    FROM facodi.learning_object_relations link
    WHERE link.parent_object_id = sequence.playlist_id
      AND link.relation_type = 'contains'
      AND link.metadata @> '{"show_study_reflection":true,"review_status":"approved","review_scope":"title_and_channel_only"}'::jsonb
  ) placement ON true;
$$;
