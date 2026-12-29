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
INSERT INTO facodi.curricular_units (id,course_id,learning_object_id,code,title,year,semester,metadata,published,status) VALUES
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

RESET ROLE;

-- Existing dedicated read-only bridge retains its grants and rejects hidden courses.
-- A public UC with a hidden anchor remains a public UC, but its resource count is zero.
DO $cc_acl$ BEGIN
  IF NOT has_table_privilege('facodi_control_center','facodi_control_center.cc_units','SELECT')
    OR has_table_privilege('facodi_control_center','facodi.curricular_units','SELECT')
    OR has_table_privilege('facodi_control_center','facodi_control_center.cc_units','INSERT')
    OR NOT EXISTS (
      SELECT 1 FROM pg_class
      WHERE oid='facodi_control_center.cc_units'::regclass
        AND reloptions @> ARRAY['security_barrier=true']
    )
  THEN RAISE EXCEPTION 'Control Center bridge privileges or security barrier changed'; END IF;
END $cc_acl$;
SET LOCAL ROLE facodi_control_center;
DO $cc_read$ BEGIN
  IF (SELECT count(*) FROM facodi_control_center.cc_units) <> 3
    OR EXISTS (SELECT 1 FROM facodi_control_center.cc_units WHERE id IN (md5('hidden-course-active-unit')::uuid,md5('private-unit')::uuid))
    OR NOT EXISTS (SELECT 1 FROM facodi_control_center.cc_units WHERE id=md5('course-a-unit-a')::uuid)
    OR NOT EXISTS (SELECT 1 FROM facodi_control_center.cc_units WHERE id=md5('hidden-anchor-active-unit')::uuid)
  THEN RAISE EXCEPTION 'Control Center public course guard changed'; END IF;
END $cc_read$;
RESET ROLE;


-- Canonical eligibility is independent of coverage and publication of an anchor.
-- Use the same existing fixture UCs; no new data outside this isolated transaction.
UPDATE facodi.curricular_units SET title='  Opção II UAlg/ISE ' WHERE id=md5('course-a-unit-a')::uuid;
UPDATE facodi.curricular_units SET title='Tópicos Especiais em Biblioteconomia I',
 metadata=metadata || '{"curricular_category":"elective"}'::jsonb WHERE id=md5('course-a-unit-b')::uuid;
UPDATE facodi.curricular_units SET title='Optativa de Tecnologia' WHERE id=md5('hidden-anchor-active-unit')::uuid;
DO $elig_acl$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid='facodi.public_unit_curricular_eligibility_v1'::regclass AND reloptions @> ARRAY['security_invoker=true'])
   OR EXISTS (SELECT 1 FROM pg_proc p CROSS JOIN LATERAL aclexplode(p.proacl) a
              WHERE p.oid='facodi.curricular_coverage_eligibility_v1(text)'::regprocedure
                AND a.grantee=0 AND a.privilege_type='EXECUTE')
   OR EXISTS (SELECT 1 FROM pg_class c CROSS JOIN LATERAL aclexplode(c.relacl) a
              WHERE c.oid='facodi.public_unit_curricular_eligibility_v1'::regclass
                AND a.grantee=0 AND a.privilege_type='SELECT')
   OR EXISTS (SELECT 1 FROM pg_proc WHERE oid='facodi.curricular_coverage_eligibility_v1(text)'::regprocedure AND prosecdef)
   OR has_table_privilege('anon','facodi.public_unit_curricular_eligibility_v1','INSERT')
   OR has_table_privilege('facodi_control_center','facodi.curricular_units','SELECT')
   OR has_table_privilege('facodi_control_center','facodi.public_unit_curricular_eligibility_v1','SELECT')
 THEN RAISE EXCEPTION 'Eligibility must use caller RLS and narrow read grants'; END IF;
END
$elig_acl$;
SET LOCAL ROLE anon;
DO $elig_anon$
BEGIN
 IF (SELECT count(*) FROM facodi.public_unit_curricular_eligibility_v1)<>3
   OR (SELECT coverage_eligibility FROM facodi.public_unit_curricular_eligibility_v1 WHERE unit_id=md5('course-a-unit-a')::uuid) IS DISTINCT FROM 'generic_choice_slot'
   OR (SELECT coverage_eligibility FROM facodi.public_unit_curricular_eligibility_v1 WHERE unit_id=md5('course-a-unit-b')::uuid) IS DISTINCT FROM 'eligible_for_review'
   OR (SELECT curricular_category FROM facodi.public_unit_curricular_eligibility_v1 WHERE unit_id=md5('course-a-unit-b')::uuid) IS DISTINCT FROM 'elective'
   OR (SELECT coverage_eligibility FROM facodi.public_unit_curricular_eligibility_v1 WHERE unit_id=md5('hidden-anchor-active-unit')::uuid) IS DISTINCT FROM 'eligible_for_review'
   OR EXISTS(SELECT 1 FROM facodi.public_unit_curricular_eligibility_v1 WHERE unit_id IN (md5('private-unit')::uuid,md5('hidden-course-active-unit')::uuid))
   OR facodi.curricular_coverage_eligibility_v1('OPÇÃO A ESCOLHER pelo aluno') <> 'generic_choice_slot'
   OR facodi.curricular_coverage_eligibility_v1('Outra (definida anualmente pela UO)') <> 'generic_choice_slot'
   OR facodi.curricular_coverage_eligibility_v1(U&'Opc\0327a\0303o IV UAlg/ISE') <> 'generic_choice_slot'
   OR facodi.curricular_coverage_eligibility_v1('Opção por Gestão de Dados') <> 'eligible_for_review'
   OR facodi.curricular_coverage_eligibility_v1('Tópicos Especiais em Tecnologia I') <> 'eligible_for_review'
   OR facodi.curricular_coverage_eligibility_v1('  ') <> 'unknown'
   OR facodi.curricular_coverage_eligibility_v1(NULL) <> 'unknown'
 THEN RAISE EXCEPTION 'Anonymous eligibility classification or publication boundary changed'; END IF;
END
$elig_anon$;
RESET ROLE;
SET LOCAL ROLE authenticated;
DO $elig_auth$
BEGIN
 IF (SELECT count(*) FROM facodi.public_unit_curricular_eligibility_v1)<>3
   OR (SELECT coverage_eligibility FROM facodi.public_unit_curricular_eligibility_v1 WHERE unit_id=md5('course-a-unit-a')::uuid) IS DISTINCT FROM 'generic_choice_slot'
 THEN RAISE EXCEPTION 'Authenticated eligibility diverged'; END IF;
END
$elig_auth$;
RESET ROLE;
SET LOCAL ROLE facodi_control_center;
DO $elig_cc$
BEGIN
 IF facodi.curricular_coverage_eligibility_v1('Opção I UAlg/ISE') <> 'generic_choice_slot'
   OR facodi.curricular_coverage_eligibility_v1('Optativa concreta') <> 'eligible_for_review'
 THEN RAISE EXCEPTION 'Dedicated read-only consumer classifier diverged'; END IF;
END
$elig_cc$;
RESET ROLE;

-- Fresh FACODI environments without the optional bridge must also replay safely.
-- Creating the empty schema/view must not provision access for any application role.
DROP VIEW facodi_control_center.cc_units;
DROP SCHEMA facodi_control_center;
\ir ../migrations/20261229000405_facodi_control_center_units_public_course_guard.sql
DO $cc_fresh$ BEGIN
  IF (SELECT count(*) FROM facodi_control_center.cc_units) <> 3
    OR has_table_privilege('facodi_control_center','facodi_control_center.cc_units','SELECT')
    OR has_schema_privilege('facodi_control_center','facodi_control_center','USAGE')
    OR has_table_privilege('anon','facodi_control_center.cc_units','SELECT')
    OR has_table_privilege('authenticated','facodi_control_center.cc_units','SELECT')
  THEN RAISE EXCEPTION 'Fresh bridge replay created an unexpected grant or row'; END IF;
END $cc_fresh$;

ROLLBACK;
