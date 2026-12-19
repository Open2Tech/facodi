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
ROLLBACK;
