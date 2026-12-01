-- REVIEW-ONLY proposal, outside migrations. Do not run persistently without isolated tests and editorial release review.
-- No data updates, no new progress table, no approvals, no widened existing grants.
-- Dedicated scope is reserved for a future legitimate independent editorial decision; never set it merely to pass this predicate.
CREATE POLICY facodi_public_read_reviewed_school_module_links ON facodi.learning_object_relations
 FOR SELECT TO anon,authenticated USING (
  relation_type='contains' AND created_by_mechanism='school_curriculum_release_v1'
  AND metadata->>'review_status'='approved'
  AND metadata->>'review_scope'='school_curriculum_module_review_v1'
  AND EXISTS (
   SELECT 1 FROM facodi.learning_objects p JOIN facodi.learning_objects ch ON ch.id=learning_object_relations.child_object_id
   WHERE p.id=learning_object_relations.parent_object_id
    AND p.published AND p.status='active' AND ch.published AND ch.status='active'
    AND p.metadata->>'batch'='facodi_escola_pt_br_v1' AND ch.metadata->>'batch'='facodi_escola_pt_br_v1'
    AND (
      (p.object_type='curricular_unit' AND ch.object_type='module' AND ch.metadata->>'school_module_revision'='1'
        AND EXISTS (SELECT 1 FROM facodi.curricular_units u JOIN facodi.courses c ON c.id=u.course_id
         WHERE u.learning_object_id=p.id AND u.published AND u.status='active' AND c.published AND c.status='active'
          AND c.metadata->>'batch'='facodi_escola_pt_br_v1' AND u.metadata->>'batch'='facodi_escola_pt_br_v1'
          AND c.slug IN ('ensino-secundario-portugal','ensino-medio-brasil')))
      OR (p.object_type='module' AND p.metadata->>'school_module_revision'='1' AND ch.object_type='external_resource'
         AND ch.metadata->>'provider'='RTP' AND ch.source_url ~ '^https://www[.]rtp[.]pt/play/estudoemcasa/')
    )
  )
 );
CREATE FUNCTION facodi.is_school_study_module_eligible_v1(p_module_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $function$
 SELECT (SELECT auth.uid()) IS NOT NULL AND COALESCE(auth.jwt()->>'is_anonymous','false')<>'true'
 AND EXISTS (
 SELECT 1 FROM facodi.learning_objects mo
 JOIN facodi.learning_object_relations e ON e.child_object_id=mo.id AND e.relation_type='contains'
 JOIN facodi.curricular_units u ON u.learning_object_id=e.parent_object_id
 JOIN facodi.courses c ON c.id=u.course_id
 JOIN facodi.learning_objects parent ON parent.id=u.learning_object_id
 WHERE mo.id=p_module_id AND mo.object_type='module' AND mo.published AND mo.status='active'
 AND mo.metadata->>'batch'='facodi_escola_pt_br_v1' AND mo.metadata->>'school_module_revision'='1'
 AND e.created_by_mechanism='school_curriculum_release_v1' AND e.metadata->>'review_status'='approved'
 AND e.metadata->>'review_scope'='school_curriculum_module_review_v1'
 AND u.published AND u.status='active' AND parent.published AND parent.status='active' AND parent.object_type='curricular_unit'
 AND c.published AND c.status='active' AND c.metadata->>'batch'='facodi_escola_pt_br_v1'
 AND u.metadata->>'batch'='facodi_escola_pt_br_v1' AND parent.metadata->>'batch'='facodi_escola_pt_br_v1'
 AND c.slug IN ('ensino-secundario-portugal','ensino-medio-brasil')
 );
$function$;
REVOKE ALL ON FUNCTION facodi.is_school_study_module_eligible_v1(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION facodi.is_school_study_module_eligible_v1(uuid) TO authenticated;
CREATE POLICY facodi_my_school_module_progress_insert ON facodi.study_module_progress
 FOR INSERT TO authenticated WITH CHECK (user_id=(SELECT auth.uid()) AND facodi.is_school_study_module_eligible_v1(module_id));
CREATE POLICY facodi_my_school_module_progress_update ON facodi.study_module_progress
 FOR UPDATE TO authenticated USING (user_id=(SELECT auth.uid())) WITH CHECK (user_id=(SELECT auth.uid()) AND facodi.is_school_study_module_eligible_v1(module_id));
CREATE OR REPLACE FUNCTION facodi.get_my_course_study_modules_v1(p_course_code text)
 RETURNS TABLE(module_slug text, unit_slug text, school_year integer, status text, completed_at timestamp with time zone)
 LANGUAGE sql
 STABLE
 SET search_path TO 'facodi', 'pg_temp'
AS $function$
  SELECT mo.slug, u.slug, u.year, pr.status, pr.completed_at
  FROM facodi.courses c
  JOIN facodi.curricular_units u ON u.course_id=c.id
  JOIN facodi.learning_object_relations edge
    ON edge.parent_object_id=u.learning_object_id
  JOIN facodi.learning_objects mo
    ON mo.id=edge.child_object_id
  LEFT JOIN facodi.study_module_progress pr
    ON pr.module_id=mo.id AND pr.user_id=(SELECT auth.uid())
  WHERE c.code=p_course_code 
    AND c.published AND c.status='active'
    AND u.published AND u.status='active'
    AND mo.object_type='module' AND mo.status='active' AND mo.published
    AND (
      (c.id=md5('facodi:ifes:cariacica:administracao:2026:course:record')::uuid
       AND mo.metadata->>'batch'='facodi_ifes_adm26_public_practical_learning_20261115'
       AND mo.metadata->>'associated_unit_id'=u.id::text)
      OR (c.slug IN ('ensino-secundario-portugal','ensino-medio-brasil')
       AND c.metadata->>'batch'='facodi_escola_pt_br_v1'
       AND u.metadata->>'batch'='facodi_escola_pt_br_v1'
       AND edge.metadata->>'review_status'='approved'
       AND edge.metadata->>'review_scope'='school_curriculum_module_review_v1'
       AND facodi.is_school_study_module_eligible_v1(mo.id))
    )
    AND edge.relation_type='contains'
    AND (SELECT auth.uid()) IS NOT NULL
  ORDER BY u.year,u.position,u.title;
$function$;

CREATE OR REPLACE FUNCTION facodi.set_my_study_module_completion_v1(p_module_slug text, p_completed boolean)
 RETURNS TABLE(module_id uuid, completed boolean, updated_at timestamp with time zone)
 LANGUAGE plpgsql
 SET search_path TO 'facodi', 'pg_temp'
AS $function$
DECLARE
 v_user uuid;
 v_mod uuid;
BEGIN
 v_user:=auth.uid();
 IF v_user IS NULL THEN
  RAISE EXCEPTION 'Authentication required' USING ERRCODE='28000';
 END IF;
 IF p_completed IS NULL THEN
  RAISE EXCEPTION 'Completion flag required' USING ERRCODE='22004';
 END IF;
 SELECT mo.id INTO v_mod FROM facodi.learning_objects mo
 WHERE mo.slug=p_module_slug AND mo.object_type='module'
  AND mo.published AND mo.status='active'
  AND (mo.metadata->>'batch' IN(
    'facodi_ifes_adm26_public_practical_learning_20261115',
    'facodi_ifes_adm26_interdisciplinary_20261115')
    OR facodi.is_school_study_module_eligible_v1(mo.id))
 LIMIT 1;
 IF v_mod IS NULL THEN
  RAISE EXCEPTION 'Unknown or unavailable study module'
   USING ERRCODE='22023';
 END IF;
 RETURN QUERY
 INSERT INTO facodi.study_module_progress AS st(
  user_id,module_id,status,completed_at,completion_source)
 VALUES(v_user,v_mod,CASE WHEN p_completed THEN 'completed' ELSE 'in_progress' END,
  CASE WHEN p_completed THEN now() ELSE NULL END,'self_reported')
 ON CONFLICT ON CONSTRAINT study_module_progress_pkey DO UPDATE
 SET status=EXCLUDED.status,completed_at=EXCLUDED.completed_at
 RETURNING st.module_id,st.status='completed',st.updated_at;
END;
$function$;

-- Existing authenticated-only RPC ACLs and existing owner SELECT/DELETE + column grants remain unchanged.
