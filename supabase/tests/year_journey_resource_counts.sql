-- Disposable pre-migration catalog snapshot only; no production writes.
-- Compare complete outputs under public, learner and editor RLS before/after.
\set ON_ERROR_STOP on
BEGIN;
CREATE TEMP TABLE journey_before(role_name text, course_code text, year_filter integer, payload jsonb);
GRANT SELECT, INSERT ON journey_before TO anon, authenticated;
CREATE FUNCTION pg_temp.capture_journeys() RETURNS void LANGUAGE plpgsql SECURITY INVOKER AS $$
DECLARE c text; y integer;
BEGIN
 FOREACH c IN ARRAY ARRAY['IFES-CAR-ADM-INT-2026','missing-course'] LOOP
  FOREACH y IN ARRAY ARRAY[NULL::integer,1,3,99] LOOP
   INSERT INTO journey_before
   SELECT current_user||coalesce(auth.jwt()->'app_metadata'->>'role',''),c,y,
    coalesce(jsonb_agg(to_jsonb(r) ORDER BY school_year),'[]'::jsonb)
   FROM facodi.get_public_course_year_journey_v1(c,y) r;
  END LOOP;
 END LOOP;
END;
$$;
CREATE FUNCTION pg_temp.assert_journeys() RETURNS void LANGUAGE plpgsql SECURITY INVOKER AS $$
DECLARE expected record; actual jsonb;
BEGIN
 FOR expected IN SELECT * FROM journey_before
  WHERE role_name=current_user||coalesce(auth.jwt()->'app_metadata'->>'role','') LOOP
  SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY school_year),'[]'::jsonb)
   INTO actual FROM facodi.get_public_course_year_journey_v1(expected.course_code,expected.year_filter) r;
  IF actual IS DISTINCT FROM expected.payload THEN
   RAISE EXCEPTION 'Journey changed for role %, course %, year %',
    expected.role_name,expected.course_code,expected.year_filter;
  END IF;
 END LOOP;
END;
$$;
DO $$ BEGIN
 IF (SELECT count(*) FROM facodi.get_public_course_year_journey_v1('IFES-CAR-ADM-INT-2026'))<>3 THEN
  RAISE EXCEPTION 'Fixture must contain the three public IFES years';
 END IF;
END $$;
SET LOCAL ROLE anon;
SELECT pg_temp.capture_journeys();
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}',true);
SELECT pg_temp.capture_journeys();
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated","app_metadata":{"role":"editor"}}',true);
SELECT pg_temp.capture_journeys();
RESET ROLE;
\ir ../migrations/20261201174921_facodi_year_journey_resource_counts.sql
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims','{}',true);
SELECT pg_temp.assert_journeys();
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}',true);
SELECT pg_temp.assert_journeys();
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated","app_metadata":{"role":"editor"}}',true);
SELECT pg_temp.assert_journeys();
ROLLBACK;
