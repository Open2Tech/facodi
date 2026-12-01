-- LCEF 14481114 Psicologia do Desenvolvimento: reuse two resources already approved for the
-- homologous LPSI 14521013 Psicologia do Desenvolvimento I (OpenStax Psychology 2e ch. 9 and a
-- Piaget lecture). Topic-level partial coverage; no new objects, no academic equivalence claimed.
DO $reuse$
DECLARE
  v_target uuid;
  v_source uuid;
  v_count integer;
BEGIN
  SELECT u.learning_object_id INTO v_target FROM facodi.curricular_units u
    JOIN facodi.courses c ON c.id = u.course_id
   WHERE c.code = 'LCEF' AND u.code = '14481114' AND u.status = 'active' AND c.published AND c.status = 'active';
  SELECT u.learning_object_id INTO v_source FROM facodi.curricular_units u
    JOIN facodi.courses c ON c.id = u.course_id
   WHERE c.code = 'LPSI' AND u.code = '14521013' AND u.status = 'active';
  IF v_target IS NULL OR v_source IS NULL THEN
    RAISE EXCEPTION 'LCEF/LPSI developmental psychology units not found; aborted';
  END IF;

  WITH picked AS (
    SELECT r.child_object_id, r.metadata AS source_metadata, row_number() OVER (ORDER BY ch.slug) AS n
      FROM facodi.learning_object_relations r
      JOIN facodi.learning_objects ch ON ch.id = r.child_object_id
     WHERE r.parent_object_id = v_source AND r.relation_type = 'contains'
       AND r.metadata->>'review_status' = 'approved'
       AND ch.slug IN ('facodi-reading-psy-neuro-psy9', 'youtube-m7eaxogn_ng')
       AND ch.published AND ch.status IN ('active', 'published')
  )
  SELECT count(*) INTO v_count FROM picked;
  IF v_count <> 2 THEN
    RAISE EXCEPTION 'Expected 2 approved source resources, found %; aborted', v_count;
  END IF;

  INSERT INTO facodi.learning_object_relations
    (parent_object_id, child_object_id, relation_type, position, created_by_mechanism, metadata)
  SELECT v_target, r.child_object_id, 'contains', 91100 + row_number() OVER (ORDER BY ch.slug),
         'existing_public_playlist_mapping',
         jsonb_build_object(
           'review_status', 'approved',
           'review_scope', 'uc_programme_topic_match',
           'coverage_claim', 'partial_only',
           'curation_batch', 'facodi_lcef_dev_psych_reuse_20261201',
           'reused_from_unit', 'LPSI/14521013',
           'source_review_scope', r.metadata->>'review_scope',
           'full_video_reviewed', false,
           'academic_approval_claimed', false)
    FROM facodi.learning_object_relations r
    JOIN facodi.learning_objects ch ON ch.id = r.child_object_id
   WHERE r.parent_object_id = v_source AND r.relation_type = 'contains'
     AND r.metadata->>'review_status' = 'approved'
     AND ch.slug IN ('facodi-reading-psy-neuro-psy9', 'youtube-m7eaxogn_ng')
     AND NOT EXISTS (
       SELECT 1 FROM facodi.learning_object_relations x
        WHERE x.parent_object_id = v_target AND x.child_object_id = r.child_object_id AND x.relation_type = 'contains');
END
$reuse$;
