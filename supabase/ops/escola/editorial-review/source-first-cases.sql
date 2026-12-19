-- REVIEW ONLY: run against disposable fixtures; no production migration.
-- Production deployment requires explicit operator preflight against current body hash
-- 48a40d71d2a59f01a0217d5bdf67fd848a87d7fb2855de8dc096e289a71323b6,
-- matching frontend, approved CI and independent release authorization.
-- Preserve existing function ACL and SECURITY INVOKER. No grants, policies, or publication changes.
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
 ),
 case_targets AS (
  SELECT c.id AS course_id,m.id AS module_id,m.slug AS module_slug,m.title AS item_title,
   array_agg(DISTINCT u.year::integer ORDER BY u.year::integer) AS school_years,
   jsonb_build_object('title',m.title,'description',m.description,'language',m.language,'objectives',m.objectives,
    'concept_note',m.metadata->'concept_note','activity_prompt',m.metadata->'activity_prompt',
    'suggested_deliverable',m.metadata->'suggested_deliverable','self_review_criteria',m.metadata->'self_review_criteria',
    'worked_solution',m.metadata->'worked_solution','formative_quiz',null,
    'source_first_case',jsonb_build_object(
      'source_id',s.id,'source_title',s.title,'source_url',s.source_url,
      'citation',coalesce(nullif(btrim(s.metadata->>'citation'),''),nullif(btrim(m.metadata->'source_reference_review'->>'citation'),'')),
      'rights_note',coalesce(nullif(btrim(s.metadata->>'license_scope_note'),''),nullif(btrim(m.metadata->'source_reference_review'->>'license_scope_note'),'')),
      'license',coalesce(nullif(s.metadata->>'license','link_only_no_reproduction'),m.metadata->'source_reference_review'->>'license'),
      'license_verified',coalesce(s.metadata->'license_verified',m.metadata->'source_reference_review'->'license_verified','false'::jsonb)='true'::jsonb,
      'locator',m.metadata->>'source_locator',
      'curriculum_summary',array_remove(array[nullif(m.metadata->'curriculum_review'->>'note',''),nullif(m.metadata->'curriculum_review'->>'portugal',''),nullif(m.metadata->'curriculum_review'->>'brasil','')],null),
      'units',jsonb_agg(DISTINCT jsonb_build_object('slug',u.slug,'year',u.year::integer) ORDER BY jsonb_build_object('slug',u.slug,'year',u.year::integer)),
      'rubric',m.metadata->'assessment_rubric',
      'curriculum_review',m.metadata->'curriculum_review',
      'module_reference_review',m.metadata->'source_reference_review',
      'canonical_reference_review',jsonb_build_object('citation',s.metadata->'citation','license',s.metadata->'license','license_verified',s.metadata->'license_verified','license_scope_note',s.metadata->'license_scope_note','source_locator',s.metadata->'source_locator','review_status',s.metadata->'review_status','publication_scope',s.metadata->'publication_scope')
    )) AS review_content
  FROM facodi.courses c
  JOIN facodi.curricular_units u ON u.course_id=c.id
  JOIN facodi.learning_object_relations e ON e.parent_object_id=u.learning_object_id AND e.relation_type='contains'
  JOIN facodi.learning_objects m ON m.id=e.child_object_id
  JOIN facodi.learning_object_relations sr ON sr.parent_object_id=m.id AND sr.relation_type='contains'
  JOIN facodi.learning_objects s ON s.id=sr.child_object_id AND s.id::text=m.metadata->'source_first_assessment'->>'resource_id'
  WHERE c.id=p_course_id AND c.school='FACODI Escola'
    AND ((c.code='FACODI-ESCOLA-PT' AND c.slug='ensino-secundario-portugal' AND c.metadata->>'country'='PT')
      OR (c.code='FACODI-ESCOLA-BR' AND c.slug='ensino-medio-brasil' AND c.metadata->>'country'='BR'))
    AND ((c.status='draft' AND NOT c.published) OR (c.status='active' AND c.published))
    AND u.status IN ('draft','active')
    AND c.metadata->>'batch'='facodi_escola_pt_br_v1' AND u.metadata->>'batch'='facodi_escola_pt_br_v1'
    AND m.object_type='module' AND m.status='draft' AND NOT m.published
    AND m.slug LIKE 'facodi-escola-caso-atividade-%'
    AND m.metadata->>'curation_batch' IN ('facodi_school_real_cases_20261219','facodi_school_real_cases_20261219_b','facodi_school_real_cases_20261219_c','facodi_school_real_cases_20261219_d')
    AND e.metadata->>'curation_batch'=m.metadata->>'curation_batch'
    AND e.metadata->>'mapping_status'='suggested' AND e.metadata->'official_curriculum_mapping'='false'::jsonb
    AND sr.metadata->>'curation_batch'=m.metadata->>'curation_batch'
    AND m.metadata->>'module_kind'='curated_existing_learning_objects'
    AND m.metadata->>'release_status'='pending_editorial_review'
    AND m.metadata->'curriculum_review'->'official_curriculum_mapping'='false'::jsonb
    AND m.metadata->'curriculum_review'->'grade_assignment_certified'='false'::jsonb
    AND m.metadata->'source_first_assessment'->>'mode'='original_source_analysis'
    AND (NOT (m.metadata ? 'formative_quiz') OR m.metadata->'formative_quiz'='null'::jsonb)
    AND NOT EXISTS (
      SELECT 1 FROM unnest(array['concept_note','activity_prompt','suggested_deliverable','self_review_criteria','worked_solution','source_locator']) k
      WHERE jsonb_typeof(m.metadata->k) IS DISTINCT FROM 'string' OR nullif(btrim(m.metadata->>k),'') IS NULL
    )
    AND (SELECT count(*)=4
      AND coalesce(sum(CASE WHEN jsonb_typeof(v->1)='number' THEN (v->>1)::numeric END),0)=100
      AND coalesce(bool_and(jsonb_typeof(v)='array' AND jsonb_typeof(v->0)='string' AND jsonb_typeof(v->2)='string'
        AND nullif(btrim(v->>0),'') IS NOT NULL AND nullif(btrim(v->>2),'') IS NOT NULL
        AND CASE WHEN jsonb_typeof(v->1)='number' THEN (v->>1)::numeric BETWEEN 1 AND 100 AND trunc((v->>1)::numeric)=(v->>1)::numeric ELSE false END),false)
      FROM jsonb_array_elements(CASE WHEN jsonb_typeof(m.metadata->'assessment_rubric')='array'
        THEN m.metadata->'assessment_rubric' ELSE '[]'::jsonb END) v)
    AND s.object_type='external_resource' AND s.source_url LIKE 'https://%'
    AND ((s.status='draft' AND NOT s.published AND s.metadata->>'curation_batch'=m.metadata->>'curation_batch')
      OR (s.published AND s.status IN ('active','published')))
    AND coalesce(nullif(btrim(s.metadata->>'citation'),''),nullif(btrim(m.metadata->'source_reference_review'->>'citation'),'')) IS NOT NULL
    AND coalesce(nullif(btrim(s.metadata->>'license_scope_note'),''),nullif(btrim(m.metadata->'source_reference_review'->>'license_scope_note'),'')) IS NOT NULL
    AND cardinality(array_remove(array[nullif(btrim(m.metadata->'curriculum_review'->>'note'),''),nullif(btrim(m.metadata->'curriculum_review'->>'portugal'),''),nullif(btrim(m.metadata->'curriculum_review'->>'brasil'),'')],null))>0
    AND (SELECT auth.uid()) IS NOT NULL AND (SELECT facodi.is_facodi_editor())
    AND NOT coalesce((SELECT auth.jwt()->>'is_anonymous')='true',false)
  GROUP BY c.id,m.id,s.id
 )
 SELECT t.course_id,t.module_id,t.module_slug,t.item_title,t.school_years,
  encode(sha256(convert_to(t.review_content::text,'UTF8')),'hex'),t.review_content
 FROM targets t
 UNION ALL
 SELECT t.course_id,t.module_id,t.module_slug,t.item_title,t.school_years,
  encode(sha256(convert_to(t.review_content::text,'UTF8')),'hex'),t.review_content
 FROM case_targets t;
$fn$;
