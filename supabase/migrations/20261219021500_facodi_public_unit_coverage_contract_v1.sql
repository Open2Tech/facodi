CREATE OR REPLACE VIEW facodi.public_unit_coverage_v1
WITH (security_invoker = true)
AS
SELECT
  course_id,
  course_code,
  curricular_unit_id AS unit_id,
  curricular_unit_object_id AS unit_object_id,
  curricular_unit_code AS unit_code,
  curricular_unit_title AS unit_title,
  year,
  semester,
  curricular_category,
  elective_group,
  official_hours,
  video_count,
  reading_count,
  collection_count,
  coverage_status
FROM facodi.course_unit_content_coverage;

REVOKE ALL ON facodi.public_unit_coverage_v1 FROM PUBLIC, anon, authenticated;
GRANT SELECT ON facodi.public_unit_coverage_v1 TO anon, authenticated;

COMMENT ON VIEW facodi.public_unit_coverage_v1 IS
  'Stable public coverage contract backed by course_unit_content_coverage. '
  'Exposes the canonical approved, visible video, external-resource and collection counts per published unit. '
  'Coverage status reflects video and reading presence only, not curriculum alignment, pedagogical quality or sufficiency. '
  'Live RLS applies; this is not a historical snapshot.';

NOTIFY pgrst, 'reload schema';
