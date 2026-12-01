-- Disposable pre-migration public catalog snapshot only.
\set ON_ERROR_STOP on
BEGIN;
CREATE TEMP TABLE sequence_cases(unit_id uuid,unit_code text);
INSERT INTO sequence_cases VALUES (NULL,NULL),(NULL,'missing-unit'),(md5('missing-unit')::uuid,NULL);
INSERT INTO sequence_cases
SELECT p.unit_id,p.unit_code FROM (
 SELECT u.id,u.code FROM facodi.curricular_units u
 JOIN facodi.learning_object_relations r ON r.parent_object_id=u.learning_object_id
 JOIN facodi.learning_objects pl ON pl.id=r.child_object_id
 WHERE u.published AND u.status='active' AND pl.published AND pl.status='active'
  AND pl.metadata->>'playlist_type'='facodi_owned_editorial_sequence'
 ORDER BY u.id LIMIT 1
) u CROSS JOIN LATERAL (VALUES (u.id,NULL::text),(NULL::uuid,u.code),(u.id,u.code),(u.id,'missing-unit')) p(unit_id,unit_code);
INSERT INTO sequence_cases
SELECT p.unit_id,p.unit_code FROM (
 SELECT u.id,u.code FROM facodi.curricular_units u
 JOIN facodi.learning_object_relations r ON r.parent_object_id=u.learning_object_id
 WHERE r.created_by_mechanism='curricular_content_reuse_v1' AND u.published AND u.status='active'
 ORDER BY u.id LIMIT 1
) u CROSS JOIN LATERAL (VALUES (u.id,NULL::text),(NULL::uuid,u.code),(u.id,u.code)) p(unit_id,unit_code);
CREATE TEMP TABLE sequences_before(role_name text,unit_id uuid,unit_code text,payload jsonb);
GRANT SELECT ON sequence_cases TO anon,authenticated;
GRANT SELECT,INSERT ON sequences_before TO anon,authenticated;
CREATE FUNCTION pg_temp.capture_sequences() RETURNS void LANGUAGE plpgsql SECURITY INVOKER AS $$
DECLARE p record;
BEGIN
 FOR p IN SELECT * FROM sequence_cases LOOP
  INSERT INTO sequences_before
  SELECT current_user||coalesce(auth.jwt()->'app_metadata'->>'role',''),p.unit_id,p.unit_code,
   coalesce(jsonb_agg(to_jsonb(r) ORDER BY playlist_title,playlist_id),'[]'::jsonb)
  FROM facodi.list_public_editorial_sequences_v2(p.unit_id,p.unit_code) r;
 END LOOP;
END;
$$;
CREATE FUNCTION pg_temp.assert_sequences() RETURNS void LANGUAGE plpgsql SECURITY INVOKER AS $$
DECLARE expected record; actual jsonb;
BEGIN
 FOR expected IN SELECT * FROM sequences_before
  WHERE role_name=current_user||coalesce(auth.jwt()->'app_metadata'->>'role','') LOOP
  SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY playlist_title,playlist_id),'[]'::jsonb)
   INTO actual FROM facodi.list_public_editorial_sequences_v2(expected.unit_id,expected.unit_code) r;
  IF actual IS DISTINCT FROM expected.payload THEN
   RAISE EXCEPTION 'Sequence catalog changed for role %, unit %, code %',
    expected.role_name,expected.unit_id,expected.unit_code;
  END IF;
 END LOOP;
END;
$$;
SET LOCAL ROLE anon;
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM facodi.list_public_editorial_sequences_v2() WHERE item_count>0)
  OR (SELECT count(*) FROM sequence_cases)<>10 THEN
  RAISE EXCEPTION 'Fixture needs public lessons, linked units and curricular reuse';
 END IF;
END $$;
SELECT pg_temp.capture_sequences();
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}',true);
SELECT pg_temp.capture_sequences();
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated","app_metadata":{"role":"editor"}}',true);
SELECT pg_temp.capture_sequences();
RESET ROLE;
\ir ../migrations/20261201175431_facodi_sequence_catalog_custom_plan.sql
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims','{}',true);
SELECT pg_temp.assert_sequences();
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}',true);
SELECT pg_temp.assert_sequences();
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated","app_metadata":{"role":"editor"}}',true);
SELECT pg_temp.assert_sequences();
ROLLBACK;
