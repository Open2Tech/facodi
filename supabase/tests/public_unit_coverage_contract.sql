BEGIN;

DO $$
DECLARE
  view_options text[];
  source_options text[];
BEGIN
  SELECT reloptions
  INTO view_options
  FROM pg_class
  WHERE oid = 'facodi.public_unit_coverage_v1'::regclass;

  IF NOT ('security_invoker=true' = ANY(view_options)) THEN
    RAISE EXCEPTION 'Public coverage contract must preserve caller RLS';
  END IF;

  SELECT reloptions
  INTO source_options
  FROM pg_class
  WHERE oid = 'facodi.course_unit_content_coverage'::regclass;

  IF NOT ('security_invoker=true' = ANY(source_options)) THEN
    RAISE EXCEPTION 'Canonical coverage source must preserve caller RLS';
  END IF;

  IF NOT has_table_privilege('anon', 'facodi.public_unit_coverage_v1', 'SELECT')
    OR NOT has_table_privilege('authenticated', 'facodi.public_unit_coverage_v1', 'SELECT') THEN
    RAISE EXCEPTION 'Expected public coverage read grants are missing';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_class c
    CROSS JOIN LATERAL aclexplode(c.relacl) acl
    WHERE c.oid = 'facodi.public_unit_coverage_v1'::regclass
      AND acl.grantee = 0
      AND acl.privilege_type = 'SELECT'
  ) THEN
    RAISE EXCEPTION 'Public coverage must not grant through PUBLIC';
  END IF;
END;
$$;

SET LOCAL ROLE anon;

DO $$
DECLARE
  different_rows bigint;
BEGIN
  SELECT count(*)
  INTO different_rows
  FROM (
    (
      SELECT * FROM facodi.public_unit_coverage_v1
      EXCEPT ALL
      SELECT
        course_id, course_code, curricular_unit_id, curricular_unit_object_id,
        curricular_unit_code, curricular_unit_title, year, semester,
        curricular_category, elective_group, official_hours,
        video_count, reading_count, collection_count, coverage_status, sequence_count
      FROM facodi.course_unit_content_coverage
    )
    UNION ALL
    (
      SELECT
        course_id, course_code, curricular_unit_id, curricular_unit_object_id,
        curricular_unit_code, curricular_unit_title, year, semester,
        curricular_category, elective_group, official_hours,
        video_count, reading_count, collection_count, coverage_status, sequence_count
      FROM facodi.course_unit_content_coverage
      EXCEPT ALL
      SELECT * FROM facodi.public_unit_coverage_v1
    )
  ) differences;

  IF different_rows <> 0 THEN
    RAISE EXCEPTION 'Public coverage contract changed source rows: % differences', different_rows;
  END IF;
END;
$$;


-- A matching row set is insufficient if both views count the wrong resources.
-- The fixture has one usable sequence, plus pending, empty, private and alias cases.
DO $$
BEGIN
  IF (SELECT count(*) FROM facodi.public_unit_coverage_v1) <> 2 THEN
    RAISE EXCEPTION 'Expected exactly two public units';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM facodi.public_unit_coverage_v1
    WHERE unit_id=md5('course-a-unit-a')::uuid
      AND video_count=1 AND reading_count=1 AND sequence_count=1
      AND coverage_status='video_and_reading'
  ) THEN
    RAISE EXCEPTION 'Incorrect approved sequence or resource count for A1';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM facodi.public_unit_coverage_v1
    WHERE unit_id=md5('course-a-unit-b')::uuid
      AND video_count=0 AND reading_count=0 AND sequence_count=0
      AND coverage_status='no_approved_resources'
  ) THEN
    RAISE EXCEPTION 'Empty unit should have zero coverage';
  END IF;
  IF facodi.get_public_editorial_sequence_count_v1(md5('private-unit')::uuid) <> 0 THEN
    RAISE EXCEPTION 'Private unit count leaked';
  END IF;
END;
$$;

RESET ROLE;
SET LOCAL ROLE authenticated;
DO $$
BEGIN
  IF (SELECT count(*) FROM facodi.public_unit_coverage_v1) <> 2
    OR (SELECT sequence_count FROM facodi.public_unit_coverage_v1
        WHERE unit_id=md5('course-a-unit-a')::uuid) IS DISTINCT FROM 1
    OR facodi.get_public_editorial_sequence_count_v1(md5('private-unit')::uuid) <> 0 THEN
    RAISE EXCEPTION 'Authenticated reader coverage or isolation changed';
  END IF;
END;
$$;

RESET ROLE;
-- Published unit under a hidden course, and public unit with a hidden learning
-- object anchor. An elevated aggregate must not bypass their publication guards.
INSERT INTO facodi.learning_objects (id,slug,title,language,object_type,metadata,published,status)
VALUES
  (md5('hidden-course-anchor')::uuid,'hidden-course-anchor','Hidden course anchor','pt','curricular_unit','{}',true,'active'),
  (md5('hidden-anchor')::uuid,'hidden-anchor','Hidden anchor','pt','curricular_unit','{}',false,'active');
INSERT INTO facodi.curricular_units VALUES
  (md5('hidden-course-active-unit')::uuid,md5('course-private')::uuid,md5('hidden-course-anchor')::uuid,'P2','Hidden parent',1,1,'{}',true,'active'),
  (md5('hidden-anchor-active-unit')::uuid,md5('course-a')::uuid,md5('hidden-anchor')::uuid,'A3','Hidden anchor',1,1,'{}',true,'active');
INSERT INTO facodi.learning_object_relations
SELECT md5(parent)::uuid,md5(child)::uuid,'contains',position,
  '{"review_status":"approved","review_scope":"title_and_channel_only"}'::jsonb,'fixture'
FROM (VALUES
  ('hidden-course-anchor','playlist-a',1),
  ('hidden-anchor','playlist-a',1),
  ('hidden-anchor','reading-a',2)
) v(parent,child,position);

DO $test$ BEGIN
  IF NOT has_function_privilege('facodi_control_center','facodi.get_public_unit_coverage_v1()','EXECUTE') OR EXISTS (
    SELECT 1 FROM pg_proc p CROSS JOIN LATERAL aclexplode(p.proacl) acl
    WHERE p.oid='facodi.get_public_unit_coverage_v1()'::regprocedure
      AND acl.grantee=0 AND acl.privilege_type='EXECUTE'
  ) THEN
    RAISE EXCEPTION 'Public aggregate changed existing role grants';
  END IF;
END $test$;

SET LOCAL ROLE anon;
DO $test$ BEGIN
  IF EXISTS (SELECT 1 FROM facodi.get_public_unit_coverage_v1() WHERE unit_id=md5('hidden-course-active-unit')::uuid)
    OR EXISTS (SELECT 1 FROM facodi.get_public_unit_coverage_v1() WHERE unit_id=md5('private-unit')::uuid)
    OR (SELECT resources FROM facodi.get_public_unit_coverage_v1() WHERE unit_id=md5('hidden-anchor-active-unit')::uuid) IS DISTINCT FROM 0
    OR (SELECT resources FROM facodi.get_public_unit_coverage_v1() WHERE unit_id=md5('course-a-unit-a')::uuid) IS DISTINCT FROM 5
    OR facodi.get_public_editorial_sequence_count_v1(md5('hidden-course-active-unit')::uuid) <> 0
    OR facodi.get_public_editorial_sequence_count_v1(md5('hidden-anchor-active-unit')::uuid) <> 0
    OR facodi.get_public_editorial_sequence_count_v1(md5('course-a-unit-a')::uuid) <> 1
  THEN RAISE EXCEPTION 'Anonymous publication guard or valid coverage changed'; END IF;
END $test$;
RESET ROLE;
SET LOCAL ROLE authenticated;
DO $test$ BEGIN
  IF EXISTS (SELECT 1 FROM facodi.get_public_unit_coverage_v1() WHERE unit_id=md5('hidden-course-active-unit')::uuid)
    OR (SELECT resources FROM facodi.get_public_unit_coverage_v1() WHERE unit_id=md5('hidden-anchor-active-unit')::uuid) IS DISTINCT FROM 0
    OR facodi.get_public_editorial_sequence_count_v1(md5('hidden-anchor-active-unit')::uuid) <> 0
    OR facodi.get_public_editorial_sequence_count_v1(md5('course-a-unit-a')::uuid) <> 1
  THEN RAISE EXCEPTION 'Authenticated publication guard changed'; END IF;
END $test$;

ROLLBACK;
