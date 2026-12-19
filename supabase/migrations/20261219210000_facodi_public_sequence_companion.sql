-- Extend the canonical sequence read without changing the v2 contract for older clients.
CREATE FUNCTION facodi.get_public_editorial_playlist_v3(p_slug text)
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
  SELECT sequence.*, (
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
  FROM facodi.get_public_editorial_playlist_v2(p_slug) sequence;
$$;

REVOKE ALL ON FUNCTION facodi.get_public_editorial_playlist_v3(text) FROM PUBLIC, service_role;
GRANT EXECUTE ON FUNCTION facodi.get_public_editorial_playlist_v3(text) TO anon, authenticated;
