BEGIN;

CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN;
CREATE SCHEMA facodi;
GRANT USAGE ON SCHEMA facodi TO anon, authenticated;

CREATE TABLE facodi.learning_objects (
  id uuid PRIMARY KEY, slug text NOT NULL, title text NOT NULL, object_type text NOT NULL DEFAULT 'video',
  language text NOT NULL DEFAULT 'pt', metadata jsonb NOT NULL DEFAULT '{}', source_url text,
  published boolean NOT NULL DEFAULT true, status text NOT NULL DEFAULT 'active'
);
CREATE TABLE facodi.courses (
  id uuid PRIMARY KEY, slug text NOT NULL, title text NOT NULL, code text,
  published boolean NOT NULL DEFAULT true, status text NOT NULL DEFAULT 'active'
);
CREATE TABLE facodi.curricular_units (
  id uuid PRIMARY KEY, slug text, title text NOT NULL, code text, ects numeric, year integer, semester integer,
  learning_object_id uuid UNIQUE, course_id uuid REFERENCES facodi.courses,
  published boolean NOT NULL DEFAULT true, status text NOT NULL DEFAULT 'active'
);
CREATE TABLE facodi.learning_object_relations (
  parent_object_id uuid NOT NULL, child_object_id uuid NOT NULL,
  relation_type text NOT NULL DEFAULT 'contains', position integer, metadata jsonb NOT NULL,
  created_by_mechanism text NOT NULL DEFAULT 'editor',
  UNIQUE (parent_object_id, child_object_id, relation_type)
);

ALTER TABLE facodi.learning_objects ENABLE ROW LEVEL SECURITY;
ALTER TABLE facodi.learning_object_relations ENABLE ROW LEVEL SECURITY;
CREATE POLICY visible_objects ON facodi.learning_objects FOR SELECT TO anon USING (slug <> 'hidden-video');
CREATE POLICY visible_relations ON facodi.learning_object_relations FOR SELECT TO anon USING (NOT (metadata ? 'hidden'));
CREATE POLICY editorial_objects ON facodi.learning_objects FOR SELECT TO authenticated USING (true);
CREATE POLICY editorial_relations ON facodi.learning_object_relations FOR SELECT TO authenticated USING (true);
GRANT SELECT ON ALL TABLES IN SCHEMA facodi TO anon, authenticated;

INSERT INTO facodi.learning_objects (id, slug, title, published, status) VALUES
  (md5('current')::uuid, 'current', 'Current', true, 'active'),
  (md5('next')::uuid, 'next', 'Next', true, 'published'),
  (md5('last')::uuid, 'last', 'Last', true, 'active'),
  (md5('pending')::uuid, 'pending', 'Pending link', true, 'active'),
  (md5('hidden-video')::uuid, 'hidden-video', 'Hidden by object RLS', true, 'active'),
  (md5('hidden-link')::uuid, 'hidden-link', 'Hidden by relation RLS', true, 'active'),
  (md5('draft')::uuid, 'draft', 'Draft', false, 'draft');
INSERT INTO facodi.courses (id, slug, title, published) VALUES
  (md5('course')::uuid, 'course', 'Course', true),
  (md5('draft-course')::uuid, 'draft-course', 'Draft course', false);
INSERT INTO facodi.curricular_units (id, slug, title, learning_object_id, course_id, published) VALUES
  (md5('unit-a')::uuid, 'unit-a', 'Calculus', md5('parent-a')::uuid, md5('course')::uuid, true),
  (md5('unit-b')::uuid, 'unit-b', 'Geometry', md5('parent-b')::uuid, md5('course')::uuid, true),
  (md5('unit-draft')::uuid, 'unit-draft', 'A draft', md5('parent-draft')::uuid, md5('course')::uuid, false),
  (md5('unit-other')::uuid, 'unit-other', 'A hidden course', md5('parent-other')::uuid, md5('draft-course')::uuid, true);
INSERT INTO facodi.learning_object_relations (parent_object_id, child_object_id, position, metadata)
SELECT md5(parent)::uuid, md5(child)::uuid, position, evidence::jsonb
FROM (VALUES
  ('parent-a', 'current', 1, '{"review_status":"approved"}'),
  ('parent-a', 'next', 1, '{"review_status":"approved"}'),
  ('parent-a', 'last', NULL, '{"review_status":"approved"}'),
  ('parent-a', 'pending', 3, '{"review_status":"pending"}'),
  ('parent-a', 'draft', 4, '{"review_status":"approved"}'),
  ('parent-a', 'hidden-video', 5, '{"review_status":"approved"}'),
  ('parent-a', 'hidden-link', 6, '{"review_status":"approved","hidden":true}'),
  ('parent-b', 'current', 1, '{"review_status":"approved"}'),
  ('parent-draft', 'current', 1, '{"review_status":"approved"}'),
  ('parent-other', 'current', 1, '{"review_status":"approved"}')
) AS links(parent, child, position, evidence);
INSERT INTO facodi.learning_object_relations (parent_object_id, child_object_id, relation_type, metadata) VALUES
  (md5('parent-b')::uuid, md5('pending')::uuid, 'references', '{"review_status":"approved"}');

\ir ../migrations/20261219201500_facodi_public_resource_context.sql
\ir ../migrations/20261219223000_facodi_public_resource_context_membership.sql

DO $test$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_proc proc
    CROSS JOIN LATERAL aclexplode(proc.proacl) grant_entry
    WHERE proc.oid = 'facodi.get_public_resource_context_v1(uuid)'::regprocedure
      AND grant_entry.grantee IN (0, 'service_role'::regrole::oid)
      AND grant_entry.privilege_type = 'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'Execution must not be granted to PUBLIC or service_role';
  END IF;
END
$test$;

SET LOCAL ROLE anon;
DO $test$
DECLARE
  result jsonb := facodi.get_public_resource_context_v1(md5('current')::uuid);
BEGIN
  IF jsonb_path_query_array(result, '$.units[*].slug') IS DISTINCT FROM '["unit-a","unit-b"]'::jsonb
     OR jsonb_path_query_array(result, '$.sequence[*].slug') IS DISTINCT FROM '["current","next","last"]'::jsonb THEN
    RAISE EXCEPTION 'Unexpected anonymous public context: %', result;
  END IF;
  IF facodi.get_public_resource_context_v1(md5('missing')::uuid)
      IS DISTINCT FROM '{"units":[],"sequence":[]}'::jsonb THEN
    RAISE EXCEPTION 'An unknown resource must have empty context';
  END IF;
  IF facodi.get_public_resource_context_v1(md5('pending')::uuid)
      IS DISTINCT FROM '{"units":[],"sequence":[]}'::jsonb THEN
    RAISE EXCEPTION 'Pending containment and approved references do not grant curricular membership';
  END IF;
END
$test$;

RESET ROLE;
SET LOCAL ROLE authenticated;
DO $test$
DECLARE
  result jsonb := facodi.get_public_resource_context_v1(md5('current')::uuid);
BEGIN
  IF jsonb_path_query_array(result, '$.units[*].slug') IS DISTINCT FROM '["unit-a","unit-b"]'::jsonb
     OR jsonb_path_query_array(result, '$.sequence[*].slug')
        IS DISTINCT FROM '["current","next","hidden-video","hidden-link","last"]'::jsonb THEN
    RAISE EXCEPTION 'Unexpected authenticated context: %', result;
  END IF;
  IF facodi.get_public_resource_context_v1(md5('draft')::uuid)
      IS DISTINCT FROM '{"units":[],"sequence":[]}'::jsonb THEN
    RAISE EXCEPTION 'A visible draft must not be accepted as a public resource';
  END IF;
END
$test$;

RESET ROLE;
CREATE TABLE facodi.youtube_videos (
  youtube_video_id text PRIMARY KEY, learning_object_id uuid NOT NULL, status text NOT NULL DEFAULT 'published'
);
GRANT SELECT ON facodi.youtube_videos TO anon, authenticated;
INSERT INTO facodi.youtube_videos (youtube_video_id, learning_object_id)
SELECT name, md5(name)::uuid FROM unnest(ARRAY['current','last','pending','draft']) AS name;
INSERT INTO facodi.learning_objects (id, slug, title, object_type, published, metadata)
SELECT md5(slug)::uuid, slug, title, kind, published, details::jsonb
FROM (VALUES
  ('activity', 'Original reflection', 'topic', true, '{"guiding_question":"What changes?","suggested_practice":"Try it."}'),
  ('draft-activity', 'Draft reflection', 'topic', false, '{}'),
  ('activities', 'Study sequence', 'playlist', true, '{"playlist_type":"facodi_owned_editorial_sequence"}'),
  ('other-activities', 'Reused video', 'playlist', true, '{"playlist_type":"facodi_owned_editorial_sequence"}'),
  ('draft-sequence', 'Draft sequence', 'playlist', false, '{"playlist_type":"facodi_owned_editorial_sequence"}')
) AS objects(slug, title, kind, published, details);
INSERT INTO facodi.learning_object_relations (parent_object_id, child_object_id, position, metadata, created_by_mechanism)
SELECT md5(parent)::uuid, md5(child)::uuid, position,
  '{"relationship":"original_study_checkpoint_for_youtube_video"}'::jsonb || details::jsonb, mechanism
FROM (VALUES
  ('current', 'activity', 3, '{}', 'structured_catalog_import'),
  ('current', 'draft-activity', 1, '{"review_status":"approved"}', 'editor'),
  ('last', 'activity', 1, '{"review_status":"approved"}', 'editor'),
  ('pending', 'activity', 1, '{"review_status":"approved"}', 'editor'),
  ('draft', 'activity', 1, '{"review_status":"approved"}', 'editor'),
  ('hidden-link', 'activity', 1, '{"review_status":"approved","hidden":true}', 'editor')
) AS refs(parent, child, position, details, mechanism);
INSERT INTO facodi.youtube_videos (youtube_video_id, learning_object_id) VALUES ('hidden-link', md5('hidden-link')::uuid);
INSERT INTO facodi.learning_object_relations (parent_object_id, child_object_id, position, metadata)
SELECT md5(parent)::uuid, md5('current')::uuid, 1,
  '{"review_status":"approved","review_scope":"title_and_channel_only"}'::jsonb || details::jsonb
FROM (VALUES ('activities','{"show_study_reflection":true}'), ('other-activities','{}'),
  ('draft-sequence','{"show_study_reflection":true}')) AS placements(parent, details);

\ir ../migrations/20261219220000_facodi_public_video_study_reflection.sql
\ir ../migrations/20261219220500_facodi_public_video_study_reflection_plan.sql

SET LOCAL ROLE anon;
DO $test$
BEGIN
  IF (SELECT to_jsonb(result) FROM facodi.get_public_video_study_reflection_v1('current') result)
      IS DISTINCT FROM '{"guiding_question":"What changes?","practice_activity":"Try it.","editorial_playlists":[{"playlist_slug":"activities","playlist_title":"Study sequence"}]}'::jsonb
    OR (SELECT editorial_playlists FROM facodi.get_public_video_study_reflection_v1('last')) IS DISTINCT FROM '[]'::jsonb
    OR EXISTS (SELECT FROM unnest(ARRAY['not-a-video','pending','draft','hidden-link']) id
      CROSS JOIN LATERAL facodi.get_public_video_study_reflection_v1(id)) THEN
    RAISE EXCEPTION 'Expected only published, curricular reflections with their opted-in sequence links';
  END IF;
  IF has_function_privilege('service_role', 'facodi.get_public_video_study_reflection_v1(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Unexpected service_role or PUBLIC execute grant';
  END IF;
END
$test$;

RESET ROLE;
SET LOCAL ROLE authenticated;
DO $test$
BEGIN
  IF NOT EXISTS (SELECT FROM facodi.get_public_video_study_reflection_v1('hidden-link'))
    OR EXISTS (SELECT FROM unnest(ARRAY['pending','draft']) id
      CROSS JOIN LATERAL facodi.get_public_video_study_reflection_v1(id)) THEN
    RAISE EXCEPTION 'Expected invoker-specific visibility without pending or draft content';
  END IF;
END
$test$;

-- v2 returns the five-lesson window of v1's trail, its total and the current position.
RESET ROLE;
INSERT INTO facodi.learning_objects (id, slug, title, object_type, metadata)
SELECT md5(slug)::uuid, slug, initcap(slug), kind, details::jsonb
FROM (VALUES
  ('t1', 'video', '{"duration_seconds":600,"channel_name":"Channel","youtube_video_id":"aaaaaaaaaaa"}'),
  ('t2', 'video', '{"publisher":"Publisher","duration_seconds":null}'),
  ('t3', 'video', '{"source_creator":"Creator","description":"Not used by the trail"}'),
  ('t4', 'video', '{"publisher_channel":"Publisher channel"}'),
  ('t5', 'video', '{}'),
  ('t6', 'video', '{}'),
  ('t7', 'video', '{}'),
  ('doc-a', 'document', '{}'),
  ('doc-z', 'document', '{}')
) AS objects(slug, kind, details);
INSERT INTO facodi.curricular_units (id, slug, title, learning_object_id, course_id) VALUES
  (md5('unit-alg')::uuid, 'unit-alg', 'Algebra', md5('parent-alg')::uuid, md5('course')::uuid),
  (md5('unit-z')::uuid, 'unit-z', 'Zeta', md5('parent-z')::uuid, md5('course')::uuid);
INSERT INTO facodi.learning_object_relations (parent_object_id, child_object_id, position, metadata)
SELECT md5(parent)::uuid, md5(child)::uuid, position, '{"review_status":"approved"}'::jsonb
FROM (VALUES ('parent-alg', 't1', 1), ('parent-alg', 'hidden-video', 2), ('parent-alg', 't2', 2),
  ('parent-alg', 't3', 3), ('parent-alg', 't4', 4), ('parent-alg', 't5', 4), ('parent-alg', 't6', NULL),
  ('parent-alg', 't7', NULL), ('parent-alg', 'doc-a', 0), ('parent-z', 'doc-z', 1)) AS links(parent, child, position);

\ir ../migrations/20261219233000_facodi_public_resource_context_window.sql

CREATE FUNCTION facodi.test_window_from_v1(p_id uuid) RETURNS jsonb LANGUAGE sql STABLE AS $$
  WITH ctx AS (SELECT facodi.get_public_resource_context_v1(p_id) AS v1),
  items AS (SELECT item, (n - 1)::integer AS idx FROM ctx, jsonb_array_elements(v1->'sequence') WITH ORDINALITY AS e(item, n)),
  frame AS (SELECT jsonb_array_length(v1->'sequence') AS total,
    (SELECT idx FROM items WHERE item->>'id' = p_id::text) AS position FROM ctx),
  framed AS (SELECT total, position, greatest(0, least(coalesce(position, -1) - 2, total - 5)) AS start FROM frame)
  SELECT jsonb_build_object('units', (SELECT v1->'units' FROM ctx), 'trail', jsonb_build_object(
    'total', total, 'position', position, 'start', start,
    'items', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', item->'id', 'slug', item->'slug', 'title', item->'title',
      'metadata', jsonb_strip_nulls(jsonb_build_object(
        'duration_seconds', item->'metadata'->'duration_seconds', 'channel_name', item->'metadata'->'channel_name',
        'publisher_channel', item->'metadata'->'publisher_channel', 'source_creator', item->'metadata'->'source_creator',
        'publisher', item->'metadata'->'publisher'))) ORDER BY idx), '[]'::jsonb)
      FROM items WHERE idx >= start AND idx < start + 5)))
  FROM framed;
$$;
GRANT EXECUTE ON FUNCTION facodi.test_window_from_v1(uuid) TO anon, authenticated;

DO $test$
BEGIN
  IF has_function_privilege('service_role', 'facodi.get_public_resource_context_v2(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Unexpected service_role or PUBLIC execute grant on v2';
  END IF;
END
$test$;

SET LOCAL ROLE anon;
DO $test$
DECLARE
  mismatch uuid;
BEGIN
  SELECT id INTO mismatch FROM (SELECT id FROM facodi.learning_objects UNION ALL SELECT md5('missing')::uuid) ids
  WHERE facodi.get_public_resource_context_v2(id) IS DISTINCT FROM facodi.test_window_from_v1(id) LIMIT 1;
  IF mismatch IS NOT NULL THEN
    RAISE EXCEPTION 'Anonymous v2 differs from the v1 window for %: %', mismatch, facodi.get_public_resource_context_v2(mismatch);
  END IF;
  -- Equal and missing positions keep v1's child-ID tie order (t4 < t5, t7 < t6).
  IF jsonb_path_query_array(facodi.get_public_resource_context_v2(md5('t6')::uuid), '$.trail.items[*].slug')
      IS DISTINCT FROM '["t3","t4","t5","t7","t6"]'::jsonb
    OR facodi.get_public_resource_context_v2(md5('t6')::uuid)->'trail'->'position' IS DISTINCT FROM '6'::jsonb
    OR facodi.get_public_resource_context_v2(md5('t1')::uuid)->'trail'->'items'->0->'metadata'
      IS DISTINCT FROM '{"duration_seconds":600,"channel_name":"Channel"}'::jsonb
    OR facodi.get_public_resource_context_v2(md5('doc-a')::uuid)->'trail'
      IS DISTINCT FROM jsonb_build_object('total', 7, 'position', null, 'start', 0,
        'items', facodi.get_public_resource_context_v2(md5('t1')::uuid)->'trail'->'items')
    OR facodi.get_public_resource_context_v2(md5('doc-z')::uuid)->'trail'
      IS DISTINCT FROM '{"total":0,"position":null,"start":0,"items":[]}'::jsonb
    OR facodi.get_public_resource_context_v2(md5('missing')::uuid)
      IS DISTINCT FROM '{"units":[],"trail":{"total":0,"position":null,"start":0,"items":[]}}'::jsonb THEN
    RAISE EXCEPTION 'Unexpected anonymous trail windows';
  END IF;
END
$test$;

RESET ROLE;
SET LOCAL ROLE authenticated;
DO $test$
DECLARE
  mismatch uuid;
BEGIN
  SELECT id INTO mismatch FROM (SELECT id FROM facodi.learning_objects UNION ALL SELECT md5('missing')::uuid) ids
  WHERE facodi.get_public_resource_context_v2(id) IS DISTINCT FROM facodi.test_window_from_v1(id) LIMIT 1;
  IF mismatch IS NOT NULL THEN
    RAISE EXCEPTION 'Authenticated v2 differs from the v1 window for %: %', mismatch, facodi.get_public_resource_context_v2(mismatch);
  END IF;
  IF jsonb_path_query_array(facodi.get_public_resource_context_v2(md5('t2')::uuid), '$.trail.items[*].slug')
      IS DISTINCT FROM '["t1","t2","hidden-video","t3","t4"]'::jsonb
    OR facodi.get_public_resource_context_v2(md5('t2')::uuid)->'trail'->'total' IS DISTINCT FROM '8'::jsonb THEN
    RAISE EXCEPTION 'Expected invoker visibility in the authenticated trail window';
  END IF;
END
$test$;
ROLLBACK;
