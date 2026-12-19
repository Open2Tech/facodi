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

\ir ../migrations/20261219201500_facodi_public_resource_context.sql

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
ROLLBACK;
