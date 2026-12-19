BEGIN;

CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN;
CREATE SCHEMA facodi;
CREATE SCHEMA extensions;
CREATE EXTENSION unaccent WITH SCHEMA extensions;
GRANT USAGE ON SCHEMA facodi, extensions TO anon;

CREATE TABLE facodi.learning_objects (
  id uuid PRIMARY KEY,
  title text NOT NULL,
  slug text NOT NULL,
  description text,
  source_url text,
  object_type text NOT NULL,
  tags text[],
  keywords text[],
  language text,
  published boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'active',
  metadata jsonb NOT NULL DEFAULT '{}'
);

ALTER TABLE facodi.learning_objects ENABLE ROW LEVEL SECURITY;
CREATE POLICY public_read ON facodi.learning_objects FOR SELECT TO anon
  USING (NOT (metadata ? 'restricted'));
GRANT SELECT ON facodi.learning_objects TO anon;

INSERT INTO facodi.learning_objects (id, slug, title, object_type, language, tags, published, status, metadata)
VALUES
  (md5('algebra')::uuid, 'algebra', 'Álgebra', 'video', 'pt-BR',
    ARRAY[' Álgebra ', 'algebra', 'MATEMÁTICA', 'Bases_de_dados', 'bases de dados', 'not-curated', NULL], true, 'active', '{}'),
  (md5('curso')::uuid, 'curso', 'Curso de matemática', 'playlist', 'pt-PT',
    ARRAY['matematica', 'algebra'], true, 'published', '{}'),
  (md5('python')::uuid, 'python', 'Python', 'video', 'en',
    ARRAY['python', 'bases-de-dados'], true, 'active', '{}'),
  (md5('untagged')::uuid, 'untagged', 'Álgebra sem etiquetas', 'video', 'pt',
    NULL, true, 'active', '{}'),
  (md5('draft')::uuid, 'draft', 'Álgebra em preparação', 'video', 'pt',
    ARRAY['algebra', 'matematica'], false, 'draft', '{}'),
  (md5('restricted')::uuid, 'restricted', 'Álgebra restrita', 'video', 'pt',
    ARRAY['algebra', 'matematica'], true, 'active', '{"restricted":true}'),
  (md5('alias')::uuid, 'alias', 'Álgebra (alias)', 'video', 'pt',
    ARRAY['algebra', 'matematica'], true, 'active', '{"canonical_playlist_slug":"algebra"}');

\ir ../migrations/20261208215220_facodi_catalog_subjects.sql
\ir ../migrations/20261219134807_facodi_resource_topic_facet_counts.sql

SET LOCAL ROLE anon;
DO $contract$
DECLARE
  scenario record;
  actual jsonb;
BEGIN
  FOR scenario IN SELECT * FROM (VALUES
    ('all', '', NULL, NULL, NULL, '[["algebra",2],["bases-de-dados",2],["matematica",2],["python",1]]'::jsonb),
    ('filtered', '', 'pt', ' video ', 'mathematics', '[["algebra",1],["bases-de-dados",1],["matematica",1]]'),
    ('search', 'álgebra', 'pt-BR', NULL, NULL, '[["algebra",1],["bases-de-dados",1],["matematica",1]]'),
    ('no matches', 'xyzzy', NULL, NULL, NULL, '[]')
  ) AS cases(name, query, language, object_type, area, expected)
  LOOP
    SELECT coalesce(jsonb_agg(jsonb_build_array(r.tag, r.item_count) ORDER BY r.ordinality), '[]')
    INTO actual
    FROM facodi.list_public_resource_topics_v1(scenario.query, scenario.language, scenario.object_type, scenario.area)
      WITH ORDINALITY AS r;
    IF actual IS DISTINCT FROM scenario.expected THEN
      RAISE EXCEPTION 'Topic facets for %: expected %, got %', scenario.name, scenario.expected, actual;
    END IF;
  END LOOP;
END
$contract$;

ROLLBACK;
