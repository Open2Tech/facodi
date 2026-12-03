-- REHEARSAL ONLY. Not an automatic migration. Never run on production without
-- a separate lock-contention, dependency and privilege review.
-- Requires five ordinary facodi tables; run as trusted database owner.
BEGIN;
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '20s';
CREATE SCHEMA facodi_seo_private;
REVOKE ALL ON SCHEMA facodi_seo_private FROM PUBLIC, anon, authenticated, service_role;
CREATE TABLE facodi_seo_private.revision_state (
  dependency text PRIMARY KEY CHECK (dependency IN ('courses','curricular_units','learning_objects','learning_object_relations','youtube_videos')),
  generation bigint NOT NULL DEFAULT 0 CHECK (generation >= 0),
  nonce uuid NOT NULL DEFAULT pg_catalog.gen_random_uuid()
);
ALTER TABLE facodi_seo_private.revision_state ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON facodi_seo_private.revision_state FROM PUBLIC, anon, authenticated, service_role;
INSERT INTO facodi_seo_private.revision_state(dependency) VALUES
 ('courses'),('curricular_units'),('learning_objects'),('learning_object_relations'),('youtube_videos');
CREATE TABLE facodi_seo_private.revision_config (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  source_id text NOT NULL CHECK (source_id ~ '^[a-z0-9][a-z0-9._-]{0,127}$'),
  policy_epoch uuid NOT NULL DEFAULT pg_catalog.gen_random_uuid()
);
ALTER TABLE facodi_seo_private.revision_config ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON facodi_seo_private.revision_config FROM PUBLIC, anon, authenticated, service_role;
-- Intentionally no config row. A trusted operator must configure source_id
-- and rotate policy_epoch on policy, function, grant or dependency changes.
-- This is NOT a complete policy-change detector.

-- Only the attached trigger uses owner privileges to update private counters.
-- No content is read or exposed, no dynamic SQL, no direct API execution.
CREATE FUNCTION facodi_seo_private.bump_revision_v1()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
 IF TG_LEVEL <> 'STATEMENT' OR TG_WHEN <> 'AFTER' OR TG_TABLE_SCHEMA <> 'facodi'
    OR TG_TABLE_NAME NOT IN ('courses','curricular_units','learning_objects','learning_object_relations','youtube_videos') THEN
   RAISE EXCEPTION 'Unexpected SEO revision trigger context';
 END IF;
 UPDATE facodi_seo_private.revision_state SET generation = generation + 1
 WHERE dependency = TG_TABLE_NAME;
 IF NOT FOUND THEN RAISE EXCEPTION 'Missing SEO revision dependency'; END IF;
 RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION facodi_seo_private.bump_revision_v1() FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER seo_revision_v1 AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON facodi.courses
 FOR EACH STATEMENT EXECUTE FUNCTION facodi_seo_private.bump_revision_v1();
CREATE TRIGGER seo_revision_v1 AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON facodi.curricular_units
 FOR EACH STATEMENT EXECUTE FUNCTION facodi_seo_private.bump_revision_v1();
CREATE TRIGGER seo_revision_v1 AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON facodi.learning_objects
 FOR EACH STATEMENT EXECUTE FUNCTION facodi_seo_private.bump_revision_v1();
CREATE TRIGGER seo_revision_v1 AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON facodi.learning_object_relations
 FOR EACH STATEMENT EXECUTE FUNCTION facodi_seo_private.bump_revision_v1();
CREATE TRIGGER seo_revision_v1 AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON facodi.youtube_videos
 FOR EACH STATEMENT EXECUTE FUNCTION facodi_seo_private.bump_revision_v1();

-- No API exposure. A trusted, separately authenticated reader may eventually
-- call this through a server-side connection, never via a browser.
CREATE FUNCTION facodi_seo_private.catalogue_revision_v1()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = ''
AS $$
DECLARE result jsonb;
BEGIN
 IF (SELECT count(*) FROM facodi_seo_private.revision_state) <> 5 THEN
   RAISE EXCEPTION 'Incomplete SEO revision dependencies';
 END IF;
 -- Disabled/missing or changed trigger identity must invalidate the provider.
 IF (SELECT count(*) FROM pg_catalog.pg_trigger t
      JOIN pg_catalog.pg_class c ON c.oid=t.tgrelid
      JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='facodi'
        AND c.relname IN ('courses','curricular_units','learning_objects','learning_object_relations','youtube_videos')
        AND t.tgname='seo_revision_v1' AND NOT t.tgisinternal
        AND t.tgenabled IN ('O','A') AND t.tgtype=60
        AND t.tgfoid='facodi_seo_private.bump_revision_v1()'::regprocedure) <> 5 THEN
   RAISE EXCEPTION 'SEO revision triggers incomplete or disabled';
 END IF;
 SELECT pg_catalog.jsonb_build_object(
   'version',1,'source_id',c.source_id,
   'policy_epoch',pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(c.policy_epoch::text,'UTF8')),'hex'),
   'dependencies',(SELECT pg_catalog.jsonb_object_agg(s.dependency,
       pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(s.nonce::text||':'||s.generation::text,'UTF8')),'hex'))
     FROM facodi_seo_private.revision_state s))
 INTO result FROM facodi_seo_private.revision_config c WHERE c.singleton;
 IF result IS NULL THEN RAISE EXCEPTION 'SEO revision source not configured'; END IF;
 RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION facodi_seo_private.catalogue_revision_v1() FROM PUBLIC, anon, authenticated, service_role;
COMMIT;
