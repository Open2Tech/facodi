-- Operator-only, validated candidate from #577. Run inside a single explicit transaction.
-- Apply only after matching frontend revision is available. Do not execute automatically.
-- No changes to grants, policies, publication, decisions or stored module metadata.
SET LOCAL lock_timeout='3s';
DO $verify_contract$
BEGIN
 IF NOT EXISTS (
  SELECT 1 FROM pg_proc p
  WHERE p.oid=to_regprocedure('facodi.list_editor_school_review_targets_v1(uuid)')
    AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='8685d2a39540fe3089311afc4f4d501075f6d008dffce0a739ad384a3fde10ba'
    AND NOT p.prosecdef AND p.provolatile='s'
    AND p.proconfig=ARRAY['search_path=facodi, pg_temp']::text[]
    AND NOT has_function_privilege('anon',p.oid,'EXECUTE')
    AND has_function_privilege('authenticated',p.oid,'EXECUTE')
 )
 THEN RAISE EXCEPTION 'Deployment preflight: unexpected school review function contract'; END IF;
END $verify_contract$;

CREATE OR REPLACE FUNCTION facodi.list_editor_school_review_targets_v1(p_course_id uuid)
RETURNS TABLE(course_id uuid, module_id uuid, module_slug text, item_title text, school_years integer[], content_fingerprint text, review_content jsonb)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=facodi,pg_temp
AS $fn$
 WITH targets AS (
  SELECT c.id AS course_id,m.id AS module_id,m.slug AS module_slug,m.title AS item_title,
   array_agg(DISTINCT u.year::integer ORDER BY u.year::integer) AS school_years,
   jsonb_build_object('title',m.title,'description',m.description,'language',m.language,'objectives',m.objectives,
    'concept_note',m.metadata->'concept_note','activity_prompt',m.metadata->'activity_prompt',
    'suggested_deliverable',m.metadata->'suggested_deliverable','self_review_criteria',m.metadata->'self_review_criteria',
    'worked_solution',m.metadata->'worked_solution','formative_quiz',m.metadata->'formative_quiz') AS review_content
  FROM facodi.courses c
  JOIN facodi.curricular_units u ON u.course_id=c.id
  JOIN facodi.learning_object_relations e ON e.parent_object_id=u.learning_object_id AND e.relation_type='contains'
  JOIN facodi.learning_objects m ON m.id=e.child_object_id
  WHERE c.id=p_course_id AND c.school='FACODI Escola'
   AND ((c.code='FACODI-ESCOLA-PT' AND c.slug='ensino-secundario-portugal' AND c.metadata->>'country'='PT')
    OR (c.code='FACODI-ESCOLA-BR' AND c.slug='ensino-medio-brasil' AND c.metadata->>'country'='BR'))
   AND ((c.status='draft' AND NOT c.published) OR (c.status='active' AND c.published))
   AND u.status IN ('draft','active')
   AND c.metadata->>'batch'='facodi_escola_pt_br_v1' AND u.metadata->>'batch'='facodi_escola_pt_br_v1'
   AND m.object_type='module' AND m.status='draft' AND NOT m.published
   AND m.metadata ?& array['concept_note','activity_prompt','suggested_deliverable','self_review_criteria','worked_solution']
   AND (
    (e.metadata->>'batch'='facodi_escola_pt_br_v1' AND m.metadata->>'batch'='facodi_escola_pt_br_v1'
     AND m.metadata ? 'formative_quiz')
    OR (
     c.slug='ensino-secundario-portugal'
     AND e.metadata->>'batch'='facodi_escola_emrc_source_first_20261201'
     AND m.metadata->>'batch'='facodi_escola_emrc_source_first_20261201'
     AND (u.slug,m.slug,u.year::integer) IN (
      ('ensino-secundario-portugal-10-emr','facodi-escola-pratica-pt-10-emr-dignidade-direitos',10),
      ('ensino-secundario-portugal-11-emr','facodi-escola-pratica-pt-11-emr-etica-economia-pobreza',11),
      ('ensino-secundario-portugal-12-emr','facodi-escola-pratica-pt-12-emr-ciencia-etica-ia',12)
     )
     AND (NOT (m.metadata ? 'formative_quiz') OR m.metadata->'formative_quiz'='null'::jsonb)
     AND NOT EXISTS (
      SELECT 1 FROM unnest(array['concept_note','activity_prompt','suggested_deliverable','self_review_criteria','worked_solution']) k
      WHERE jsonb_typeof(m.metadata->k) IS DISTINCT FROM 'string' OR nullif(btrim(m.metadata->>k),'') IS NULL
     )
    )
   )
   AND (SELECT auth.uid()) IS NOT NULL AND (SELECT facodi.is_facodi_editor())
   AND NOT coalesce((SELECT auth.jwt()->>'is_anonymous')='true',false)
  GROUP BY c.id,m.id
 )
 SELECT t.course_id,t.module_id,t.module_slug,t.item_title,t.school_years,
  encode(sha256(convert_to(t.review_content::text,'UTF8')),'hex'),t.review_content
 FROM targets t;
$fn$;

DO $verify_contract$
BEGIN
 IF NOT EXISTS (
  SELECT 1 FROM pg_proc p
  WHERE p.oid=to_regprocedure('facodi.list_editor_school_review_targets_v1(uuid)')
    AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='48a40d71d2a59f01a0217d5bdf67fd848a87d7fb2855de8dc096e289a71323b6'
    AND NOT p.prosecdef AND p.provolatile='s'
    AND p.proconfig=ARRAY['search_path=facodi, pg_temp']::text[]
    AND NOT has_function_privilege('anon',p.oid,'EXECUTE')
    AND has_function_privilege('authenticated',p.oid,'EXECUTE')
 )
 THEN RAISE EXCEPTION 'Deployment postcondition: unexpected school review function contract'; END IF;
END $verify_contract$;
