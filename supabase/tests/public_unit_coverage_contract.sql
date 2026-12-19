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

ROLLBACK;
