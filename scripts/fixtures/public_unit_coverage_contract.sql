\set ON_ERROR_STOP on

CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE facodi_control_center NOLOGIN;
CREATE SCHEMA facodi;

-- Minimal relational fixture for the real coverage migrations, not a mocked view.
CREATE TABLE facodi.courses (
  id uuid PRIMARY KEY, code text, slug text, institution text,
  published boolean NOT NULL, status text NOT NULL
);
CREATE TABLE facodi.learning_objects (
  id uuid PRIMARY KEY, slug text, title text, description text, language text,
  object_type text NOT NULL, metadata jsonb NOT NULL DEFAULT '{}',
  published boolean NOT NULL, status text NOT NULL
);
CREATE TABLE facodi.curricular_units (
  id uuid PRIMARY KEY, course_id uuid REFERENCES facodi.courses(id),
  learning_object_id uuid REFERENCES facodi.learning_objects(id),
  code text, title text, year integer, semester integer,
  metadata jsonb NOT NULL DEFAULT '{}', published boolean NOT NULL, status text NOT NULL
);
CREATE TABLE facodi.learning_object_relations (
  parent_object_id uuid REFERENCES facodi.learning_objects(id),
  child_object_id uuid REFERENCES facodi.learning_objects(id),
  relation_type text NOT NULL, position integer NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}', created_by_mechanism text
);
CREATE TABLE facodi.youtube_videos (
  learning_object_id uuid REFERENCES facodi.learning_objects(id),
  youtube_video_id text NOT NULL, status text NOT NULL
);

INSERT INTO facodi.courses VALUES
  (md5('course-a')::uuid, 'A', 'course-a', 'Test university', true, 'active'),
  (md5('course-private')::uuid, 'P', 'course-private', 'Test university', false, 'active');
INSERT INTO facodi.learning_objects (id,slug,title,language,object_type,metadata,published,status)
SELECT md5(slug)::uuid,slug,slug,'pt',kind,meta,published,'active'
FROM (VALUES
  ('object-a','curricular_unit','{}'::jsonb,true),
  ('object-b','curricular_unit','{}'::jsonb,true),
  ('private-object','curricular_unit','{}'::jsonb,false),
  ('video-a','video','{}'::jsonb,true),
  ('reading-a','external_resource','{}'::jsonb,true),
  ('private-reading','external_resource','{}'::jsonb,false),
  ('playlist-a','playlist','{"playlist_type":"facodi_owned_editorial_sequence"}'::jsonb,true),
  ('playlist-pending','playlist','{"playlist_type":"facodi_owned_editorial_sequence"}'::jsonb,true),
  ('playlist-empty','playlist','{"playlist_type":"facodi_owned_editorial_sequence"}'::jsonb,true),
  ('playlist-private','playlist','{"playlist_type":"facodi_owned_editorial_sequence"}'::jsonb,false),
  ('playlist-alias','playlist','{"playlist_type":"facodi_owned_editorial_sequence","canonical_playlist_slug":"playlist-a"}'::jsonb,true)
) AS v(slug,kind,meta,published);
INSERT INTO facodi.curricular_units VALUES
  (md5('course-a-unit-a')::uuid,md5('course-a')::uuid,md5('object-a')::uuid,'A1','Introduction',1,1,'{"curricular_category":"core","official_hours":30}',true,'active'),
  (md5('course-a-unit-b')::uuid,md5('course-a')::uuid,md5('object-b')::uuid,'A2','Further study',1,2,'{"curricular_category":"core"}',true,'active'),
  (md5('private-unit')::uuid,md5('course-private')::uuid,md5('private-object')::uuid,'P1','Unpublished',1,1,'{}',false,'active');
INSERT INTO facodi.youtube_videos VALUES (md5('video-a')::uuid,'testvideo01','published');

INSERT INTO facodi.learning_object_relations
SELECT md5(parent)::uuid,md5(child)::uuid,'contains',position,
  jsonb_build_object('review_status',review,'review_scope','title_and_channel_only'),'fixture'
FROM (VALUES
  ('object-a','video-a',1,'approved'),
  ('object-a','reading-a',2,'approved'),
  ('object-a','playlist-a',3,'approved'),
  ('playlist-a','video-a',1,'approved'),
  ('object-a','playlist-pending',4,'pending'),
  ('playlist-pending','video-a',1,'approved'),
  ('object-a','playlist-empty',5,'approved'),
  ('object-a','playlist-private',6,'approved'),
  ('playlist-private','video-a',1,'approved'),
  ('object-a','playlist-alias',7,'approved'),
  ('playlist-alias','video-a',1,'approved'),
  ('object-a','private-reading',8,'approved'),
  ('private-object','playlist-a',1,'approved')
) AS v(parent,child,position,review);

-- Exercise caller RLS independently from the function's explicit publication predicates.
ALTER TABLE facodi.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE facodi.curricular_units ENABLE ROW LEVEL SECURITY;
ALTER TABLE facodi.learning_objects ENABLE ROW LEVEL SECURITY;
ALTER TABLE facodi.learning_object_relations ENABLE ROW LEVEL SECURITY;
ALTER TABLE facodi.youtube_videos ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_public_courses ON facodi.courses FOR SELECT TO anon, authenticated USING (published AND status='active');
CREATE POLICY fixture_public_units ON facodi.curricular_units FOR SELECT TO anon, authenticated USING (published AND status='active' AND EXISTS (SELECT 1 FROM facodi.courses c WHERE c.id=course_id AND c.published AND c.status='active'));
CREATE POLICY fixture_public_objects ON facodi.learning_objects FOR SELECT TO anon, authenticated USING (published AND status='active');
CREATE POLICY fixture_public_relations ON facodi.learning_object_relations FOR SELECT TO anon, authenticated USING (
  metadata->>'review_status'='approved'
  AND EXISTS (SELECT 1 FROM facodi.learning_objects p WHERE p.id=parent_object_id)
  AND EXISTS (SELECT 1 FROM facodi.learning_objects c WHERE c.id=child_object_id)
);
CREATE POLICY fixture_public_youtube ON facodi.youtube_videos FOR SELECT TO anon, authenticated USING (status='published');
GRANT USAGE ON SCHEMA facodi TO anon, authenticated;
GRANT SELECT ON ALL TABLES IN SCHEMA facodi TO anon, authenticated;

-- Historical public aggregate with the same explicit ACL as production.
CREATE OR REPLACE FUNCTION facodi.get_public_unit_coverage_v1()
 RETURNS TABLE(unit_id uuid, course_id uuid, title text, resources integer, types jsonb)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'facodi', 'pg_temp'
AS $function$
  WITH links AS (
    SELECT DISTINCT r.parent_object_id, lo.id, lo.object_type
    FROM learning_object_relations r
    JOIN learning_objects lo ON lo.id = r.child_object_id
    WHERE r.relation_type = 'contains'
      AND r.metadata->>'review_status' = 'approved'
      AND lo.published AND lo.status IN ('active', 'published')
      AND lo.object_type NOT IN ('course', 'curricular_unit')
  ), per_unit AS (
    SELECT parent_object_id, sum(n)::int AS resources, jsonb_object_agg(object_type, n) AS types
    FROM (SELECT parent_object_id, object_type, count(*)::int AS n FROM links GROUP BY 1, 2) t
    GROUP BY parent_object_id
  )
  SELECT u.id, u.course_id, u.title, coalesce(p.resources, 0), coalesce(p.types, '{}')
  FROM curricular_units u
  LEFT JOIN per_unit p ON p.parent_object_id = u.learning_object_id
  WHERE u.published AND u.status = 'active'
$function$
;
REVOKE ALL ON FUNCTION facodi.get_public_unit_coverage_v1() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION facodi.get_public_unit_coverage_v1() TO anon, authenticated, facodi_control_center;

-- Existing optional Control Center bridge, installed separately from FACODI.
ALTER TABLE facodi.curricular_units ADD COLUMN slug text;
ALTER TABLE facodi.curricular_units ADD COLUMN updated_at timestamptz;
CREATE SCHEMA facodi_control_center;
CREATE VIEW facodi_control_center.cc_units WITH (security_barrier=true) AS
SELECT id,course_id,learning_object_id,code,slug,title,metadata,updated_at
FROM facodi.curricular_units WHERE published AND status='active';
GRANT USAGE ON SCHEMA facodi_control_center TO facodi_control_center;
-- The production Control Center already has schema USAGE for its existing RPCs.
GRANT USAGE ON SCHEMA facodi TO facodi_control_center;
GRANT SELECT ON facodi_control_center.cc_units TO facodi_control_center;
