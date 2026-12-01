-- Reuse the RLS-filtered curriculum and count all module resources once.
CREATE OR REPLACE FUNCTION facodi.get_public_course_year_journey_v1(
 p_course_code text,
 p_school_year integer DEFAULT NULL
)
RETURNS TABLE(
 course_code text,school_year integer,year_title text,year_description text,
 mandatory_hours numeric,unit_count integer,units jsonb,
 interdisciplinary_projects jsonb,public_playlist_count integer,
 teacher_review_pending boolean
)
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path TO 'facodi', 'pg_temp'
AS $function$
 WITH course_units AS MATERIALIZED (
  SELECT u.*
  FROM facodi.curricular_units u
  JOIN facodi.courses c ON c.id=u.course_id
  WHERE c.code=p_course_code AND c.published AND c.status='active'
   AND u.published AND u.status='active'
   AND (p_school_year IS NULL OR u.year=p_school_year)
 ), study_modules AS MATERIALIZED (
  SELECT u.id unit_id,mo.id,mo.slug,mo.metadata
  FROM course_units u
  JOIN facodi.learning_object_relations rel ON rel.parent_object_id=u.learning_object_id
  JOIN facodi.learning_objects mo ON mo.id=rel.child_object_id
  WHERE rel.relation_type='contains'
   AND mo.object_type='module' AND mo.published AND mo.status='active'
   AND mo.metadata->>'associated_unit_id'=u.id::text
 ), module_resources AS MATERIALIZED (
  SELECT rel.parent_object_id,
   count(*) FILTER (WHERE child.object_type='topic')::integer topic_count,
   count(*) FILTER (WHERE child.object_type='external_resource')::integer reading_count,
   count(*) FILTER (WHERE child.object_type='video')::integer video_count,
   count(*) FILTER (WHERE child.object_type='playlist')::integer playlist_count
  FROM facodi.learning_object_relations rel
  JOIN facodi.learning_objects child ON child.id=rel.child_object_id
  WHERE rel.parent_object_id IN (SELECT id FROM study_modules)
   AND rel.relation_type='contains'
   AND child.object_type IN ('topic','external_resource','video','playlist')
   AND child.published AND child.status='active'
  GROUP BY rel.parent_object_id
 )
 SELECT c.code,(y.metadata->>'school_year')::integer,y.title,y.description,
  1000::numeric,
  (SELECT count(*)::integer FROM course_units u
    WHERE u.course_id=c.id AND u.year=(y.metadata->>'school_year')::integer),
  coalesce((
   SELECT jsonb_agg(jsonb_build_object(
    'unit_code',u.code,
    'unit_title',u.title,
    'unit_slug',u.slug,
    'official_ppc_2026_year',u.year,
    'weekly_classes',(u.metadata->>'weekly_classes')::integer,
    'annual_hours',(u.metadata->>'annual_hours')::numeric,
    'curricular_area',u.metadata->>'area',
    'education_core',u.metadata->>'nucleus',
    'syllabus_editorial_summary',u.metadata->>'ppc_ementa_paraphrase',
    'official_ppc_url',u.plan_url,
    'study_module_slug',mo.slug,
    'activity_prompt',mo.metadata->>'activity_prompt',
    'suggested_deliverable',mo.metadata->>'suggested_deliverable',
    'study_topic_count',coalesce(resources.topic_count,0),
    'reading_count',coalesce(resources.reading_count,0),
    'video_count',coalesce(resources.video_count,0),
    'playlist_count',coalesce(resources.playlist_count,0),
    'teacher_approved',coalesce((mo.metadata->>'teacher_approved')::boolean,false)
    ) ORDER BY u.position,u.title)
   FROM course_units u
   JOIN study_modules mo ON mo.unit_id=u.id
   LEFT JOIN module_resources resources ON resources.parent_object_id=mo.id
   WHERE u.course_id=c.id
    AND u.year=(y.metadata->>'school_year')::integer
  ),'[]'::jsonb),
  coalesce((
   SELECT jsonb_agg(jsonb_build_object(
     'title',pr.title,'slug',pr.slug,'challenge',pr.metadata->>'activity_prompt',
     'deliverable',pr.metadata->>'suggested_deliverable',
     'teacher_approved',false
   ) ORDER BY pr.title)
   FROM facodi.learning_object_relations link
   JOIN facodi.learning_objects pr ON pr.id=link.child_object_id
   WHERE link.parent_object_id=y.id AND link.relation_type='contains'
    AND pr.object_type='module' AND pr.published AND pr.status='active'
    AND pr.metadata->>'project_type'='facodi_independent_interdisciplinary_practice'
  ),'[]'::jsonb),
  (SELECT count(DISTINCT pl.id)::integer FROM course_units u
   JOIN facodi.learning_object_relations r ON r.parent_object_id=u.learning_object_id
   JOIN facodi.learning_objects pl ON pl.id=r.child_object_id
   WHERE u.course_id=c.id AND u.year=(y.metadata->>'school_year')::integer
    AND pl.object_type='playlist' AND pl.published AND pl.status='active'),
  true
 FROM facodi.courses c
 JOIN facodi.learning_object_relations yr ON yr.parent_object_id=c.learning_object_id
 JOIN facodi.learning_objects y ON y.id=yr.child_object_id
 WHERE c.code=p_course_code AND c.published AND c.status='active'
   AND yr.relation_type='contains'
   AND y.object_type='collection' AND y.published AND y.status='active'
   AND y.metadata->>'course_code'=p_course_code
   AND y.metadata->>'batch'='facodi_ifes_adm26_public_practical_learning_20261115'
   AND (p_school_year IS NULL OR (y.metadata->>'school_year')::integer=p_school_year)
 ORDER BY (y.metadata->>'school_year')::integer;
$function$;
