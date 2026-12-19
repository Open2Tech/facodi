-- Disposable schema-fixture contract; never run against a hosted database.
\set ON_ERROR_STOP on
BEGIN;
INSERT INTO facodi.courses (id, slug, title, status, published)
VALUES (md5('facodi:catalog-counts:course')::uuid, 'catalog-counts-contract', 'Catalog counts contract', 'active', true);
INSERT INTO facodi.curricular_units (id, course_id, slug, title, status, published)
VALUES (md5('facodi:catalog-counts:unit')::uuid, md5('facodi:catalog-counts:course')::uuid, 'catalog-counts-contract-unit', 'Catalog counts contract unit', 'active', false);

SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);
DO $test$
DECLARE visible bigint; expected bigint; actual bigint;
BEGIN
  SELECT count(*) INTO visible FROM facodi.curricular_units WHERE id = md5('facodi:catalog-counts:unit')::uuid;
  IF visible <> 0 THEN RAISE EXCEPTION 'Unpublished active unit must remain hidden from anon'; END IF;
  SELECT count(*) INTO expected FROM facodi.curricular_units u
    JOIN facodi.courses c ON c.id = u.course_id
    WHERE u.published IS TRUE AND u.status = 'active' AND c.published IS TRUE AND c.status = 'active';
  SELECT units INTO actual FROM facodi.get_public_catalog_counts_v1();
  IF actual IS DISTINCT FROM expected THEN RAISE EXCEPTION 'Public unit count differs for anon: %, expected %', actual, expected; END IF;
END
$test$;

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
DO $test$
DECLARE expected bigint; actual bigint;
BEGIN
  SELECT count(*) INTO expected FROM facodi.curricular_units u
    JOIN facodi.courses c ON c.id = u.course_id
    WHERE u.published IS TRUE AND u.status = 'active' AND c.published IS TRUE AND c.status = 'active';
  SELECT units INTO actual FROM facodi.get_public_catalog_counts_v1();
  IF actual IS DISTINCT FROM expected THEN RAISE EXCEPTION 'Public unit count differs for learner: %, expected %', actual, expected; END IF;
END
$test$;

SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated","app_metadata":{"role":"editor"}}', true);
DO $test$
DECLARE visible bigint; expected bigint; actual bigint;
BEGIN
  SELECT count(*) INTO visible FROM facodi.curricular_units WHERE id = md5('facodi:catalog-counts:unit')::uuid;
  IF visible <> 1 THEN RAISE EXCEPTION 'Fixture needs an editor-visible unpublished active unit'; END IF;
  SELECT count(*) INTO expected FROM facodi.curricular_units u
    JOIN facodi.courses c ON c.id = u.course_id
    WHERE u.published IS TRUE AND u.status = 'active' AND c.published IS TRUE AND c.status = 'active';
  SELECT units INTO actual FROM facodi.get_public_catalog_counts_v1();
  IF actual IS DISTINCT FROM expected THEN RAISE EXCEPTION 'Public unit count differs for editor: %, expected %', actual, expected; END IF;
END
$test$;
ROLLBACK;
