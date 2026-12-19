BEGIN;

CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN;
CREATE SCHEMA facodi;
GRANT USAGE ON SCHEMA facodi TO anon, authenticated, service_role;

CREATE TABLE facodi.learning_objects (
  id uuid PRIMARY KEY, slug text NOT NULL, title text NOT NULL,
  object_type text NOT NULL, published boolean NOT NULL, status text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'
);
CREATE TABLE facodi.learning_object_relations (
  parent_object_id uuid NOT NULL, child_object_id uuid NOT NULL,
  relation_type text NOT NULL DEFAULT 'contains', position integer NOT NULL,
  created_by_mechanism text NOT NULL, metadata jsonb NOT NULL
);

ALTER TABLE facodi.learning_objects ENABLE ROW LEVEL SECURITY;
ALTER TABLE facodi.learning_object_relations ENABLE ROW LEVEL SECURITY;
CREATE POLICY visible_objects ON facodi.learning_objects FOR SELECT TO anon USING (slug <> 'hidden-guide');
CREATE POLICY visible_links ON facodi.learning_object_relations FOR SELECT TO anon USING (NOT (metadata ? 'hidden'));
CREATE POLICY editorial_objects ON facodi.learning_objects FOR SELECT TO authenticated USING (true);
CREATE POLICY editorial_links ON facodi.learning_object_relations FOR SELECT TO authenticated USING (true);
GRANT SELECT ON ALL TABLES IN SCHEMA facodi TO anon, authenticated;

INSERT INTO facodi.learning_objects (id, slug, title, object_type, published, status, metadata)
SELECT md5(slug)::uuid, slug, title, kind, published, CASE WHEN published THEN 'active' ELSE 'draft' END, details::jsonb
FROM (VALUES
  ('documented-sequence', 'Documented sequence', 'playlist', true, '{}'),
  ('empty-sequence', 'Empty sequence', 'playlist', true, '{}'),
  ('legacy-sequence', 'Legacy sequence', 'playlist', true, '{}'),
  ('draft-sequence', 'Draft sequence', 'playlist', false, '{}'),
  ('public-guide', 'Public guide', 'document', true, '{"guiding_questions":["Question?"],"teacher_approved":false}'),
  ('hidden-guide', 'Hidden from visitors', 'document', true, '{}'),
  ('hidden-link-guide', 'Visible document with hidden link', 'document', true, '{}'),
  ('legacy-guide', 'Legacy published guide', 'document', true, '{}'),
  ('draft-guide', 'Draft guide', 'document', false, '{}'),
  ('pending-guide', 'Pending relation', 'document', true, '{}'),
  ('wrong-type', 'Not a guide', 'topic', true, '{}')
) fixtures(slug, title, kind, published, details);

INSERT INTO facodi.learning_object_relations (parent_object_id, child_object_id, position, created_by_mechanism, metadata)
SELECT md5(parent)::uuid, md5(child)::uuid, position, mechanism,
       jsonb_build_object('relationship', 'original_facodi_study_guide') || evidence::jsonb
FROM (VALUES
  ('documented-sequence', 'pending-guide', 0, 'structured_catalog_import', '{"review_status":"pending"}'),
  ('documented-sequence', 'draft-guide', 1, 'editor', '{"review_status":"approved"}'),
  ('documented-sequence', 'wrong-type', 2, 'editor', '{"review_status":"approved"}'),
  ('documented-sequence', 'hidden-guide', 3, 'editor', '{"review_status":"approved"}'),
  ('documented-sequence', 'hidden-link-guide', 4, 'editor', '{"review_status":"approved","hidden":true}'),
  ('documented-sequence', 'public-guide', 5, 'editor', '{"review_status":"approved"}'),
  ('legacy-sequence', 'legacy-guide', 1, 'structured_catalog_import', '{}'),
  ('empty-sequence', 'public-guide', 1, 'editor', '{}'),
  ('draft-sequence', 'public-guide', 1, 'editor', '{"review_status":"approved"}')
) links(parent, child, position, mechanism, evidence);

CREATE FUNCTION facodi.get_public_editorial_playlist_v2(p_slug text)
RETURNS TABLE (
  playlist_id uuid, playlist_slug text, playlist_title text, playlist_description text, language text,
  item_count integer, verified_metadata_count integer, items jsonb, curricular_units jsonb
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
  SELECT id, slug, title, 'Description', 'pt', 1, 1, '[{"title":"Lesson"}]'::jsonb, '[]'::jsonb
  FROM facodi.learning_objects
  WHERE slug = CASE p_slug WHEN 'alias' THEN 'documented-sequence' ELSE p_slug END
    AND object_type = 'playlist' AND published AND status = 'active';
$$;

\ir ../migrations/20261219210000_facodi_public_sequence_companion.sql

SET LOCAL ROLE anon;
DO $test$
DECLARE
  alias_result jsonb := (SELECT to_jsonb(v3) FROM facodi.get_public_editorial_playlist_v3('alias') v3);
BEGIN
  IF alias_result - 'companion_guide' IS DISTINCT FROM
       (SELECT to_jsonb(v2) FROM facodi.get_public_editorial_playlist_v2('alias') v2)
     OR alias_result->'companion_guide' IS DISTINCT FROM
       '{"slug":"public-guide","title":"Public guide","learningGoal":null,"guidingQuestions":["Question?"],"activity":null,"deliverable":null,"teacherApproved":false}'::jsonb THEN
    RAISE EXCEPTION 'Anonymous sequence or companion payload changed: %', alias_result;
  END IF;
  IF (SELECT companion_guide->>'slug' FROM facodi.get_public_editorial_playlist_v3('legacy-sequence')) IS DISTINCT FROM 'legacy-guide'
     OR (SELECT companion_guide FROM facodi.get_public_editorial_playlist_v3('empty-sequence')) IS NOT NULL
     OR EXISTS (SELECT FROM facodi.get_public_editorial_playlist_v3('draft-sequence')) THEN
    RAISE EXCEPTION 'Expected a legacy guide, public empty sequence, and no draft sequence';
  END IF;
END
$test$;

RESET ROLE;
SET LOCAL ROLE authenticated;
DO $test$
BEGIN
  IF (SELECT companion_guide->>'slug' FROM facodi.get_public_editorial_playlist_v3('documented-sequence'))
      IS DISTINCT FROM 'hidden-guide' THEN
    RAISE EXCEPTION 'Expected invoker-specific visibility without pending or draft guides';
  END IF;
  IF has_function_privilege('service_role', 'facodi.get_public_editorial_playlist_v3(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Unexpected service_role or PUBLIC execute grant';
  END IF;
END
$test$;

RESET ROLE;

CREATE TABLE facodi.youtube_videos (learning_object_id uuid, youtube_video_id text);
INSERT INTO facodi.youtube_videos VALUES (md5('first')::uuid, 'legacy-video');
CREATE FUNCTION facodi.get_public_course_creator_video_study_v1(p_youtube_id text)
RETURNS TABLE (video_id text) LANGUAGE sql STABLE AS $$
  SELECT p_youtube_id WHERE p_youtube_id = 'legacy-video';
$$;

INSERT INTO facodi.learning_objects (id, slug, title, object_type, published, status, metadata)
SELECT md5(slug)::uuid, slug, slug, 'playlist', true, 'active', '{"playlist_type":"facodi_owned_editorial_sequence"}'
FROM (VALUES ('facodi-playlist-ifes-fixture'), ('reuses-video'), ('contextual-placement')) AS sequences(slug);

INSERT INTO facodi.learning_object_relations (parent_object_id, child_object_id, position, created_by_mechanism, metadata)
SELECT md5(parent)::uuid, md5(child)::uuid, position, 'editor',
       '{"review_status":"approved","review_scope":"title_and_channel_only"}'::jsonb || details::jsonb
FROM (VALUES
  ('facodi-playlist-ifes-fixture', 'first', 1, '{"curation_batch":"facodi_ifes_2026_three_edu_channels_playlist_curation_20261115"}'),
  ('reuses-video', 'first', 1, '{}'),
  ('contextual-placement', 'first', 1, '{"show_study_reflection":true}'),
  ('contextual-placement', 'second', 2, '{"show_study_reflection":true,"hidden":true}'),
  ('contextual-placement', 'third', 3, '{"show_study_reflection":true,"review_status":"pending"}')
) links(parent, child, position, details);

CREATE OR REPLACE FUNCTION facodi.get_public_editorial_playlist_v2(p_slug text)
RETURNS TABLE (
  playlist_id uuid, playlist_slug text, playlist_title text, playlist_description text, language text,
  item_count integer, verified_metadata_count integer, items jsonb, curricular_units jsonb
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
  SELECT id, slug, title, 'Description', 'pt', 3, 3,
    (SELECT jsonb_agg(jsonb_build_object('title', v.title, 'video_id', md5(v.title)::uuid) ORDER BY v.position)
     FROM (VALUES ('first', 1), ('second', 2), ('third', 3)) AS v(title, position)),
    '[]'::jsonb
  FROM facodi.learning_objects
  WHERE slug = CASE p_slug WHEN 'alias' THEN 'contextual-placement' ELSE p_slug END
    AND object_type = 'playlist' AND published AND status = 'active';
$$;

\ir ../migrations/20261219213000_facodi_public_sequence_reflection_placement.sql

SET LOCAL ROLE anon;
DO $test$
DECLARE
  lessons jsonb := (SELECT items FROM facodi.get_public_editorial_playlist_v3('alias'));
BEGIN
  IF lessons->0->'show_study_reflection' IS DISTINCT FROM 'true'::jsonb
    OR (lessons->1) ? 'show_study_reflection' OR (lessons->2) ? 'show_study_reflection'
    OR ((lessons->0) - 'show_study_reflection') IS DISTINCT FROM
       (SELECT items->0 FROM facodi.get_public_editorial_playlist_v2('alias'))
    OR (SELECT items->0->'show_study_reflection' FROM facodi.get_public_editorial_playlist_v3('facodi-playlist-ifes-fixture'))
       IS DISTINCT FROM 'true'::jsonb
    OR (SELECT items FROM facodi.get_public_editorial_playlist_v3('reuses-video')) IS DISTINCT FROM
       (SELECT items FROM facodi.get_public_editorial_playlist_v2('reuses-video')) THEN
    RAISE EXCEPTION 'Reflection placement must be visible, approved and specific to the sequence: %', lessons;
  END IF;
END
$test$;

RESET ROLE;
UPDATE facodi.learning_object_relations
SET metadata = metadata || '{"show_study_reflection":false}'::jsonb
WHERE parent_object_id = md5('facodi-playlist-ifes-fixture')::uuid;
\ir ../migrations/20261219213000_facodi_public_sequence_reflection_placement.sql
SET LOCAL ROLE anon;
DO $test$
BEGIN
  IF (SELECT items->0->'show_study_reflection' FROM facodi.get_public_editorial_playlist_v3('facodi-playlist-ifes-fixture')) IS NOT NULL THEN
    RAISE EXCEPTION 'The historical backfill must not overwrite an explicit editorial opt-out';
  END IF;
END
$test$;
ROLLBACK;
