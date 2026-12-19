\set ON_ERROR_STOP on

CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE SCHEMA facodi;

CREATE VIEW facodi.course_unit_content_coverage
WITH (security_invoker = true)
AS
SELECT
  course_id,
  course_code,
  curricular_unit_id,
  curricular_unit_object_id,
  curricular_unit_code,
  curricular_unit_title,
  year,
  semester,
  curricular_category,
  elective_group,
  official_hours,
  video_count,
  reading_count,
  collection_count,
  coverage_status
FROM (
  VALUES
    (true, md5('course-a')::uuid, 'A', md5('course-a-unit-a')::uuid, md5('object-a')::uuid, 'A1', 'Introduction', 1, 1, 'core', NULL::text, 30::numeric, 2, 1, 0, 'video_and_reading'),
    (true, md5('course-a')::uuid, 'A', md5('course-a-unit-b')::uuid, md5('object-b')::uuid, 'A2', 'Further study', 1, 2, 'core', NULL::text, NULL::numeric, 0, 0, 0, 'no_approved_resources'),
    (false, md5('course-private')::uuid, 'P', md5('private-unit')::uuid, md5('private-object')::uuid, 'P1', 'Unpublished', 1, 1, 'core', NULL::text, 30::numeric, 9, 8, 0, 'video_and_reading')
) AS source(
  is_public,
  course_id,
  course_code,
  curricular_unit_id,
  curricular_unit_object_id,
  curricular_unit_code,
  curricular_unit_title,
  year,
  semester,
  curricular_category,
  elective_group,
  official_hours,
  video_count,
  reading_count,
  collection_count,
  coverage_status
)
WHERE is_public;

GRANT USAGE ON SCHEMA facodi TO anon, authenticated;
GRANT SELECT ON facodi.course_unit_content_coverage TO anon, authenticated;
