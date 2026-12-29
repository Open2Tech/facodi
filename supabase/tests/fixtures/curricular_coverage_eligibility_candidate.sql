-- Canonical narrow curriculum eligibility, independent of resource/sequence counts.
-- No data access or privileged execution in the classifier.
CREATE FUNCTION facodi.curricular_coverage_eligibility_v1(p_title text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SECURITY INVOKER
SET search_path TO pg_catalog, pg_temp
AS $function$
  WITH normalized AS (
    SELECT translate(lower(regexp_replace(normalize(coalesce(p_title,''), NFC),
      '^[[:space:]]+|[[:space:]]+$','','g')),
      'áàâãäéèêëíìîïóòôõöúùûüç','aaaaaeeeeiiiiooooouuuuc') AS title
  )
  SELECT CASE
    WHEN title='' THEN 'unknown'
    WHEN title ~ '^(opcao a escolher([[:space:]]|$)|opcao [ivx]+ ualg/ise$|outra \(definida anualmente pela uo\)$)'
      THEN 'generic_choice_slot'
    ELSE 'eligible_for_review'
  END
  FROM normalized
$function$;

REVOKE ALL ON FUNCTION facodi.curricular_coverage_eligibility_v1(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION facodi.curricular_coverage_eligibility_v1(text) TO anon, authenticated;
-- The optional read-only Control Center may classify its already authorized rows.
-- No new access to the underlying tables or protected role provisioning.
DO $grant$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='facodi_control_center') THEN
    GRANT EXECUTE ON FUNCTION facodi.curricular_coverage_eligibility_v1(text) TO facodi_control_center;
  END IF;
END
$grant$;

CREATE VIEW facodi.public_unit_curricular_eligibility_v1
WITH (security_invoker=true) AS
SELECT u.id AS unit_id, u.course_id,
  u.metadata->>'curricular_category' AS curricular_category,
  facodi.curricular_coverage_eligibility_v1(u.title) AS coverage_eligibility
FROM facodi.curricular_units u
JOIN facodi.courses c ON c.id=u.course_id AND c.published AND c.status='active'
WHERE u.published AND u.status='active';

REVOKE ALL ON facodi.public_unit_curricular_eligibility_v1 FROM PUBLIC, anon, authenticated;
GRANT SELECT ON facodi.public_unit_curricular_eligibility_v1 TO anon, authenticated;

COMMENT ON FUNCTION facodi.curricular_coverage_eligibility_v1(text) IS
  'Narrow title-based triage only: generic unspecified choice slots, eligible for investigation, or unknown. Not official curriculum verification or coverage.';
COMMENT ON VIEW facodi.public_unit_curricular_eligibility_v1 IS
  'One row per published active UC in a published active course; caller RLS. Classification is independent of resource presence and editorial approval.';
