-- REVIEW ONLY: load within explicit transaction on isolated database; no persistent RPC.
-- The operator must independently verify the reviewer and obtain explicit release authorization.
-- Never invoke with a synthetic decision on production. One exact pilot module per invocation.
SET LOCAL lock_timeout='3s';
CREATE TEMP VIEW school_math_pilot_preflight AS
-- Read-only operational audit; no publication, decisions, or role changes.
WITH expected(course_slug,unit_slug,module_slug) AS (VALUES
 ('ensino-secundario-portugal','ensino-secundario-portugal-10-matematica-a','facodi-escola-pratica-pt-10-matematica-a-funcoes'),
 ('ensino-secundario-portugal','ensino-secundario-portugal-11-matematica-a','facodi-escola-pratica-pt-11-matematica-a-sucessoes'),
 ('ensino-secundario-portugal','ensino-secundario-portugal-12-matematica-a','facodi-escola-pratica-pt-12-matematica-a-exponenciais'),
 ('ensino-medio-brasil','ensino-medio-brasil-1-matematica','facodi-escola-pratica-br-1-matematica-funcoes'),
 ('ensino-medio-brasil','ensino-medio-brasil-2-matematica','facodi-escola-pratica-br-2-matematica-estatistica'),
 ('ensino-medio-brasil','ensino-medio-brasil-3-matematica','facodi-escola-pratica-br-3-matematica-volumes')
), candidates AS (
 SELECT x.*,c.id course_id,u.id unit_id,m.id module_id,e.id edge_id,m.metadata->>'school_withdrawn_at' withdrawn_at,
 encode(sha256(convert_to(jsonb_build_object('title',m.title,'description',m.description,'language',m.language,'objectives',m.objectives,'concept_note',m.metadata->'concept_note','activity_prompt',m.metadata->'activity_prompt','suggested_deliverable',m.metadata->'suggested_deliverable','self_review_criteria',m.metadata->'self_review_criteria','worked_solution',m.metadata->'worked_solution','formative_quiz',m.metadata->'formative_quiz')::text,'UTF8')),'hex') AS fingerprint,
 coalesce(c.school='FACODI Escola' AND c.metadata->>'batch'='facodi_escola_pt_br_v1'
 AND u.metadata->>'batch'='facodi_escola_pt_br_v1' AND cp.object_type='course' AND cp.metadata->>'batch'='facodi_escola_pt_br_v1'
 AND up.object_type='curricular_unit' AND up.metadata->>'batch'='facodi_escola_pt_br_v1'
 AND m.metadata->>'batch'='facodi_escola_pt_br_v1' AND m.metadata->>'pilot_math_batch'='escola_math_pilot_v1'
 AND m.metadata->>'pilot_readiness_batch'='escola_math_readiness_v1'
 AND m.object_type='module' AND m.source_type='generated' AND m.source_url IS NULL
 AND m.metadata->>'teacher_approved'='false'
 AND jsonb_array_length(m.objectives)=3
 AND m.metadata ?& array['concept_note','activity_prompt','suggested_deliverable','self_review_criteria','worked_solution','formative_quiz']
 AND jsonb_array_length(m.metadata->'formative_quiz'->'questions')=3
 AND e.metadata->>'batch'='facodi_escola_pt_br_v1'
 AND e.created_by_mechanism='manual' AND e.metadata->>'review_status'='candidate_pending'
 AND m.status='draft' AND NOT m.published
 AND ((u.status='draft' AND NOT u.published AND up.status='draft' AND NOT up.published) OR (c.status='active' AND c.published AND cp.status='active' AND cp.published AND u.status='active' AND u.published AND up.status='active' AND up.published))
 AND ((c.status='draft' AND NOT c.published AND cp.status='draft' AND NOT cp.published)
 OR (c.status='active' AND c.published AND cp.status='active' AND cp.published)),false) AS exact_draft_graph,
 coalesce((c.status='active' AND c.published AND cp.status='active' AND cp.published AND u.status='active' AND u.published AND up.status='active' AND up.published),false) parents_already_public,
 (select count(*) from facodi.learning_object_relations r where r.parent_object_id=m.id and r.relation_type='contains') child_links,
 (select count(*) from facodi.learning_object_relations r where r.id is distinct from e.id AND (
   (r.parent_object_id=m.id AND (r.relation_type IS DISTINCT FROM 'contains' OR r.created_by_mechanism IS DISTINCT FROM 'manual' OR coalesce(r.metadata->>'review_status','') NOT IN ('candidate_pending','reference_pending')))
   OR r.child_object_id=m.id
   OR (NOT coalesce((c.status='active' AND c.published AND cp.status='active' AND cp.published AND u.status='active' AND u.published AND up.status='active' AND up.published),false) AND r.parent_object_id=u.learning_object_id AND r.relation_type='contains'
     AND (r.created_by_mechanism IS DISTINCT FROM 'manual' OR coalesce(r.metadata->>'review_status','') NOT IN ('candidate_pending','reference_pending')))
 )) unexpected_support_links
 FROM expected x
 LEFT JOIN facodi.courses c ON c.slug=x.course_slug
 LEFT JOIN facodi.curricular_units u ON u.course_id=c.id AND u.slug=x.unit_slug
 LEFT JOIN facodi.learning_objects cp ON cp.id=c.learning_object_id
 LEFT JOIN facodi.learning_objects up ON up.id=u.learning_object_id
 LEFT JOIN facodi.learning_objects m ON m.slug=x.module_slug AND m.object_type='module'
 LEFT JOIN facodi.learning_object_relations e ON e.parent_object_id=up.id AND e.child_object_id=m.id AND e.relation_type='contains'
)
SELECT x.course_slug,x.unit_slug,x.module_slug,x.fingerprint,x.exact_draft_graph,x.parents_already_public,x.child_links,x.unexpected_support_links,
 CASE WHEN NOT x.exact_draft_graph THEN 'graph_mismatch_or_already_released'
 WHEN x.unexpected_support_links<>0 THEN 'support_scope_changed'
 WHEN d.id IS NULL THEN 'awaiting_independent_review'
 WHEN x.withdrawn_at IS NOT NULL AND d.reviewed_at <= x.withdrawn_at::timestamptz THEN 'awaiting_fresh_review_after_withdrawal'
 WHEN d.metadata->>'content_fingerprint' IS DISTINCT FROM x.fingerprint THEN 'stale_review'
 WHEN d.metadata->>'scope' IS DISTINCT FROM 'school_original_module_content_v1' OR d.decision<>'editorial_verified' THEN 'review_not_approved'
 ELSE 'eligible_for_explicit_release_review' END AS readiness
FROM candidates x
LEFT JOIN LATERAL (
 SELECT d.id,d.decision,d.metadata,d.reviewed_at FROM facodi.course_editorial_review_decisions d
 WHERE d.course_id=x.course_id AND d.target_object_id=x.module_id AND d.issue_kind='study_module' AND d.issue_key='escola-v1:module:'||x.module_slug
 ORDER BY d.reviewed_at DESC,d.id DESC LIMIT 1
) d ON true
ORDER BY x.course_slug,x.unit_slug;

CREATE FUNCTION pg_temp.release_school_math_pilot(p_module_slug text,p_decision_id uuid,p_expected_fingerprint text)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path=facodi,pg_temp AS $fn$
DECLARE x record; m record; c record; u record; e record; d record; n integer;
BEGIN
 -- Serialize decision and graph mutations while checking latest review. Locks released at transaction end.
 -- Bounded by caller lock_timeout. No bypass of existing RLS.
 IF p_decision_id IS NULL OR p_expected_fingerprint IS NULL OR p_expected_fingerprint !~ '^[a-f0-9]{64}$' THEN
  RAISE EXCEPTION 'Explicit review ID and current fingerprint required' USING ERRCODE='22023'; END IF;
 LOCK TABLE facodi.course_editorial_review_decisions,facodi.learning_object_relations IN SHARE ROW EXCLUSIVE MODE;
 SELECT * INTO STRICT x FROM pg_temp.school_math_pilot_preflight WHERE module_slug=p_module_slug;
 SELECT * INTO STRICT m FROM facodi.learning_objects WHERE slug=p_module_slug AND object_type='module' FOR UPDATE;
 SELECT * INTO STRICT c FROM facodi.courses WHERE slug=x.course_slug FOR UPDATE;
 SELECT * INTO STRICT u FROM facodi.curricular_units WHERE course_id=c.id AND slug=x.unit_slug FOR UPDATE;
 PERFORM 1 FROM facodi.learning_objects WHERE id IN (c.learning_object_id,u.learning_object_id) ORDER BY id FOR UPDATE;
 SELECT * INTO STRICT e FROM facodi.learning_object_relations WHERE parent_object_id=u.learning_object_id AND child_object_id=m.id AND relation_type='contains' FOR UPDATE;
 -- Re-evaluate after obtaining row locks; no release from a stale or negative decision.
 SELECT * INTO STRICT x FROM pg_temp.school_math_pilot_preflight WHERE module_slug=p_module_slug;
 SELECT * INTO d FROM facodi.course_editorial_review_decisions
 WHERE course_id=c.id AND target_object_id=m.id AND issue_kind='study_module' AND issue_key='escola-v1:module:'||m.slug
 ORDER BY reviewed_at DESC,id DESC LIMIT 1;
 IF x.readiness IS DISTINCT FROM 'eligible_for_explicit_release_review'
 OR x.fingerprint IS DISTINCT FROM p_expected_fingerprint
 OR d.id IS DISTINCT FROM p_decision_id
 OR d.metadata->>'recorded_via' IS DISTINCT FROM 'record_editor_school_review_v1'
 OR d.reviewed_by IS NULL
 OR (m.metadata ? 'school_withdrawn_at' AND d.reviewed_at <= (m.metadata->>'school_withdrawn_at')::timestamptz)
 OR (m.created_by IS NOT NULL AND d.reviewed_by=m.created_by)
 THEN RAISE EXCEPTION 'Release blocked: review or graph does not match' USING ERRCODE='22023'; END IF;
 IF (SELECT count(*) FROM facodi.learning_object_relations WHERE child_object_id=m.id AND relation_type='contains')<>1
 THEN RAISE EXCEPTION 'Release blocked: unexpected module parents' USING ERRCODE='22023'; END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='facodi' AND policyname='facodi_public_read_reviewed_school_math_pilot_links')
 OR NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='facodi' AND policyname='facodi_guard_school_math_pilot_current_content')
 THEN RAISE EXCEPTION 'Release policies unavailable' USING ERRCODE='22023'; END IF;
 -- Already-public parents are not owned by this release. Leave all four rows untouched.
 IF NOT x.parents_already_public THEN
 UPDATE facodi.courses SET status='active',published=true,metadata=metadata||jsonb_build_object('school_release_scope','original_school_math_pilot') WHERE id=c.id;
 GET DIAGNOSTICS n=ROW_COUNT; IF n<>1 THEN RAISE EXCEPTION 'Course not updated'; END IF;
 UPDATE facodi.curricular_units SET status='active',published=true,metadata=metadata||jsonb_build_object('school_release_scope','original_school_math_pilot') WHERE id=u.id;
 GET DIAGNOSTICS n=ROW_COUNT; IF n<>1 THEN RAISE EXCEPTION 'Unit not updated'; END IF;
 UPDATE facodi.learning_objects SET status='active',published=true WHERE id IN (c.learning_object_id,u.learning_object_id);
 GET DIAGNOSTICS n=ROW_COUNT; IF n<>2 THEN RAISE EXCEPTION 'Parent objects not updated'; END IF;
 END IF;
 UPDATE facodi.learning_objects SET status='active',published=true,metadata=(metadata-'school_withdrawn_at'-'school_release_parent_mode')||jsonb_build_object('school_release_scope','original_school_math_pilot','school_release_fingerprint',p_expected_fingerprint)||CASE WHEN x.parents_already_public THEN jsonb_build_object('school_release_parent_mode','preserve_existing_public') ELSE '{}'::jsonb END WHERE id=m.id AND status='draft' AND NOT published;
 GET DIAGNOSTICS n=ROW_COUNT; IF n<>1 THEN RAISE EXCEPTION 'Module not updated'; END IF;
 UPDATE facodi.learning_object_relations SET created_by_mechanism='school_curriculum_release_v1',metadata=metadata||jsonb_build_object('review_status','approved','review_scope','school_curriculum_module_review_v1','publication_scope','original_school_math_pilot','content_fingerprint',p_expected_fingerprint) WHERE id=e.id;
 GET DIAGNOSTICS n=ROW_COUNT; IF n<>1 THEN RAISE EXCEPTION 'Module link not updated'; END IF;
 RETURN m.id;
END $fn$;
REVOKE ALL ON FUNCTION pg_temp.release_school_math_pilot(text,uuid,text) FROM PUBLIC,anon,authenticated;
-- Do not automatically call. Explicit invocation and transaction commit are separate operator decisions.

-- REVIEW ONLY: operator withdrawal, before editing or recording a new editorial decision.
-- The deployed review RPC accepts draft modules only. Keep the reason in restricted
-- operator records; do not expose decision IDs, reviewer identities or notes in metadata.
CREATE FUNCTION pg_temp.withdraw_school_math_pilot(p_module_slug text,p_expected_release_fingerprint text,p_reason text)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path=facodi,pg_temp AS $fn$
DECLARE x record; m record; c record; u record; e record; n integer;
BEGIN
 IF p_expected_release_fingerprint IS NULL OR p_expected_release_fingerprint !~ '^[a-f0-9]{64}$'
 OR p_reason IS NULL OR length(btrim(p_reason)) NOT BETWEEN 10 AND 2000
 THEN RAISE EXCEPTION 'Expected release fingerprint and reason required' USING ERRCODE='22023'; END IF;
 LOCK TABLE facodi.course_editorial_review_decisions,facodi.learning_object_relations IN SHARE ROW EXCLUSIVE MODE;
 SELECT * INTO STRICT x FROM pg_temp.school_math_pilot_preflight WHERE module_slug=p_module_slug;
 SELECT * INTO STRICT m FROM facodi.learning_objects WHERE slug=p_module_slug AND object_type='module' FOR UPDATE;
 SELECT * INTO STRICT c FROM facodi.courses WHERE slug=x.course_slug FOR UPDATE;
 SELECT * INTO STRICT u FROM facodi.curricular_units WHERE course_id=c.id AND slug=x.unit_slug FOR UPDATE;
 PERFORM 1 FROM facodi.learning_objects WHERE id IN (c.learning_object_id,u.learning_object_id) ORDER BY id FOR UPDATE;
 SELECT * INTO STRICT e FROM facodi.learning_object_relations WHERE parent_object_id=u.learning_object_id AND child_object_id=m.id AND relation_type='contains' FOR UPDATE;
 -- Match stored release fingerprint, not current content: a stale public module
 -- must remain withdrawable after its direct-object guard has hidden it.
 IF NOT coalesce(c.school='FACODI Escola' AND c.published AND c.status='active'
 AND c.metadata->>'batch'='facodi_escola_pt_br_v1' AND (m.metadata->>'school_release_parent_mode'='preserve_existing_public' OR c.metadata->>'school_release_scope'='original_school_math_pilot')
 AND u.published AND u.status='active' AND u.metadata->>'batch'='facodi_escola_pt_br_v1'
 AND (m.metadata->>'school_release_parent_mode'='preserve_existing_public' OR u.metadata->>'school_release_scope'='original_school_math_pilot')
 AND (NOT (m.metadata ? 'school_release_parent_mode') OR m.metadata->>'school_release_parent_mode'='preserve_existing_public')
 AND m.published AND m.status='active' AND m.metadata->>'batch'='facodi_escola_pt_br_v1'
 AND m.metadata->>'school_release_scope'='original_school_math_pilot'
 AND m.metadata->>'school_release_fingerprint'=p_expected_release_fingerprint
 AND e.created_by_mechanism='school_curriculum_release_v1'
 AND e.metadata->>'review_status'='approved'
 AND e.metadata->>'publication_scope'='original_school_math_pilot'
 AND e.metadata->>'content_fingerprint'=p_expected_release_fingerprint,false)
 OR (SELECT count(*) FROM facodi.learning_object_relations WHERE child_object_id=m.id AND relation_type='contains')<>1
 THEN RAISE EXCEPTION 'Withdrawal blocked: unexpected release graph' USING ERRCODE='22023'; END IF;
 IF (SELECT count(*) FROM facodi.learning_objects p WHERE
 ((p.id=c.learning_object_id AND p.object_type='course') OR (p.id=u.learning_object_id AND p.object_type='curricular_unit'))
 AND p.metadata->>'batch'='facodi_escola_pt_br_v1' AND p.status='active' AND p.published)<>2
 THEN RAISE EXCEPTION 'Withdrawal blocked: unexpected parents' USING ERRCODE='22023'; END IF;
 -- Avoid changing the status of a shared parent object.
 IF (SELECT count(*) FROM facodi.courses WHERE learning_object_id=c.learning_object_id)<>1
 OR (SELECT count(*) FROM facodi.curricular_units WHERE learning_object_id=u.learning_object_id)<>1
 THEN RAISE EXCEPTION 'Withdrawal blocked: shared parent' USING ERRCODE='22023'; END IF;
 UPDATE facodi.learning_objects SET status='draft',published=false,
 metadata=(metadata-'school_release_scope'-'school_release_fingerprint'-'school_release_parent_mode')||jsonb_build_object('school_withdrawn_at',clock_timestamp()) WHERE id=m.id;
 GET DIAGNOSTICS n=ROW_COUNT; IF n<>1 THEN RAISE EXCEPTION 'Module not withdrawn'; END IF;
 UPDATE facodi.learning_object_relations SET created_by_mechanism='manual',
 metadata=(metadata-'review_scope'-'publication_scope'-'content_fingerprint')||jsonb_build_object('review_status','candidate_pending') WHERE id=e.id;
 GET DIAGNOSTICS n=ROW_COUNT; IF n<>1 THEN RAISE EXCEPTION 'Edge not withdrawn'; END IF;
 -- The incremental release never owned the parents: do not withdraw them, even if
 -- their last other public child has since been removed.
 IF m.metadata->>'school_release_parent_mode'='preserve_existing_public' THEN RETURN m.id; END IF;
 -- Conservative cleanup: any potentially public sibling material prevents parent
 -- deactivation. Pending manual suggestions are not public relationships.
 IF NOT EXISTS (SELECT 1 FROM facodi.learning_object_relations r JOIN facodi.learning_objects o ON o.id=r.child_object_id
 WHERE r.parent_object_id=u.learning_object_id AND r.relation_type='contains' AND o.published AND o.status IN ('active','published')
 AND NOT coalesce(r.created_by_mechanism='manual' AND r.metadata->>'review_status' IN ('candidate_pending','reference_pending'),false))
 THEN
 UPDATE facodi.curricular_units SET status='draft',published=false,metadata=metadata-'school_release_scope' WHERE id=u.id;
 GET DIAGNOSTICS n=ROW_COUNT; IF n<>1 THEN RAISE EXCEPTION 'Unit not withdrawn'; END IF;
 UPDATE facodi.learning_objects SET status='draft',published=false WHERE id=u.learning_object_id;
 GET DIAGNOSTICS n=ROW_COUNT; IF n<>1 THEN RAISE EXCEPTION 'Unit parent not withdrawn'; END IF;
 END IF;
 IF NOT EXISTS (SELECT 1 FROM facodi.curricular_units WHERE course_id=c.id AND (published OR status='active'))
 THEN
 UPDATE facodi.courses SET status='draft',published=false,metadata=metadata-'school_release_scope' WHERE id=c.id;
 GET DIAGNOSTICS n=ROW_COUNT; IF n<>1 THEN RAISE EXCEPTION 'Course not withdrawn'; END IF;
 UPDATE facodi.learning_objects SET status='draft',published=false WHERE id=c.learning_object_id;
 GET DIAGNOSTICS n=ROW_COUNT; IF n<>1 THEN RAISE EXCEPTION 'Course parent not withdrawn'; END IF;
 END IF;
 RETURN m.id;
END $fn$;
REVOKE ALL ON FUNCTION pg_temp.withdraw_school_math_pilot(text,text,text) FROM PUBLIC,anon,authenticated;
-- Never auto-invoke. A later review must be committed in a fresh transaction.
