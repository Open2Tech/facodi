\set ON_ERROR_STOP on
-- Run ONLY against a newly created disposable database.
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN;
CREATE SCHEMA facodi;
CREATE TABLE facodi.courses(id integer PRIMARY KEY, published boolean NOT NULL);
CREATE TABLE facodi.curricular_units(LIKE facodi.courses INCLUDING ALL);
CREATE TABLE facodi.learning_objects(LIKE facodi.courses INCLUDING ALL);
CREATE TABLE facodi.learning_object_relations(LIKE facodi.courses INCLUDING ALL);
CREATE TABLE facodi.youtube_videos(LIKE facodi.courses INCLUDING ALL);
GRANT USAGE ON SCHEMA facodi TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON facodi.courses TO authenticated;
\ir rehearsal-revision-provider.sql

DO $$
BEGIN
 BEGIN
   PERFORM facodi_seo_private.catalogue_revision_v1();
   RAISE EXCEPTION 'expected unconfigured source to fail';
 EXCEPTION WHEN raise_exception THEN
   IF SQLERRM <> 'SEO revision source not configured' THEN RAISE; END IF;
 END;
 FOR i IN 1..3 LOOP
   DECLARE role_name text := (ARRAY['anon','authenticated','service_role'])[i];
   BEGIN
     IF has_schema_privilege(role_name,'facodi_seo_private','USAGE')
       OR has_table_privilege(role_name,'facodi_seo_private.revision_state','SELECT,INSERT,UPDATE,DELETE')
       OR has_table_privilege(role_name,'facodi_seo_private.revision_config','SELECT,INSERT,UPDATE,DELETE')
       OR has_function_privilege(role_name,'facodi_seo_private.catalogue_revision_v1()','EXECUTE')
       OR has_function_privilege(role_name,'facodi_seo_private.bump_revision_v1()','EXECUTE') THEN
       RAISE EXCEPTION 'Unexpected private privilege for %',role_name;
     END IF;
   END;
 END LOOP;
END $$;
INSERT INTO facodi_seo_private.revision_config(source_id) VALUES ('disposable-test');
CREATE TEMP TABLE baseline AS SELECT facodi_seo_private.catalogue_revision_v1() AS revision;
-- The normal editorial DML still works without access to the private schema.
SET ROLE authenticated;
INSERT INTO facodi.courses VALUES (1,true),(2,true);
RESET ROLE;
DO $$
DECLARE before_rev jsonb := (SELECT revision FROM baseline);
DECLARE after_rev jsonb := facodi_seo_private.catalogue_revision_v1();
BEGIN
 IF after_rev->'dependencies'->>'courses'=before_rev->'dependencies'->>'courses'
   OR ((after_rev->'dependencies')-'courses'::text) IS DISTINCT FROM ((before_rev->'dependencies')-'courses'::text)
   OR (SELECT generation FROM facodi_seo_private.revision_state WHERE dependency='courses')<>1 THEN
   RAISE EXCEPTION 'Statement trigger did not isolate dependency or fired per row';
 END IF;
END $$;
-- Every dependency changes on insertion, update, removal and truncate.
DO $$
DECLARE dep text; previous text; action text;
BEGIN
 FOREACH dep IN ARRAY ARRAY['courses','curricular_units','learning_objects','learning_object_relations','youtube_videos'] LOOP
   FOREACH action IN ARRAY ARRAY['INSERT','UPDATE','DELETE','TRUNCATE'] LOOP
     previous := facodi_seo_private.catalogue_revision_v1()->'dependencies'->>dep;
     CASE action
       WHEN 'INSERT' THEN EXECUTE format('INSERT INTO facodi.%I VALUES (3,true)',dep);
       WHEN 'UPDATE' THEN EXECUTE format('UPDATE facodi.%I SET published=false WHERE id=3',dep);
       WHEN 'DELETE' THEN EXECUTE format('DELETE FROM facodi.%I WHERE id=3',dep);
       WHEN 'TRUNCATE' THEN EXECUTE format('TRUNCATE facodi.%I',dep);
     END CASE;
     IF previous IS NOT DISTINCT FROM facodi_seo_private.catalogue_revision_v1()->'dependencies'->>dep THEN
       RAISE EXCEPTION 'Missing revision change for % %',dep,action;
     END IF;
   END LOOP;
 END LOOP;
END $$;
UPDATE baseline SET revision=facodi_seo_private.catalogue_revision_v1();
BEGIN;
INSERT INTO facodi.learning_objects VALUES(99,true);
ROLLBACK;
DO $$ BEGIN
 IF (SELECT revision FROM baseline) IS DISTINCT FROM facodi_seo_private.catalogue_revision_v1() THEN
   RAISE EXCEPTION 'Rolled back DML changed committed revision';
 END IF;
END $$;
UPDATE facodi_seo_private.revision_config SET policy_epoch=gen_random_uuid();
DO $$ BEGIN
 IF (SELECT revision->>'policy_epoch' FROM baseline) IS NOT DISTINCT FROM facodi_seo_private.catalogue_revision_v1()->>'policy_epoch' THEN
   RAISE EXCEPTION 'Policy rotation did not invalidate revision';
 END IF;
END $$;
ALTER TABLE facodi.learning_objects DISABLE TRIGGER seo_revision_v1;
DO $$ BEGIN
 BEGIN
   PERFORM facodi_seo_private.catalogue_revision_v1();
   RAISE EXCEPTION 'expected disabled trigger to fail';
 EXCEPTION WHEN raise_exception THEN
   IF SQLERRM <> 'SEO revision triggers incomplete or disabled' THEN RAISE; END IF;
 END;
END $$;
ALTER TABLE facodi.learning_objects ENABLE TRIGGER seo_revision_v1;
-- Re-enable alone cannot prove no missed writes. Rotate nonce before trusting
-- the provider again, as required by the operational contract.
UPDATE facodi_seo_private.revision_state SET nonce=gen_random_uuid() WHERE dependency='learning_objects';
SELECT 'SEO private revision rehearsal passed' AS result;
