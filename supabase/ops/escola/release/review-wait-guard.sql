-- REVIEW ONLY: validate waiting review race, including direct authenticated INSERT.
-- No SECURITY DEFINER, no new grants, no changes to Ifes or non-pilot modules.
CREATE OR REPLACE FUNCTION facodi.record_editor_school_review_v1(p_course_id uuid,p_module_slug text,p_expected_fingerprint text,p_decision text,p_review_note text)
RETURNS uuid LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path=facodi,pg_temp
AS $fn$
DECLARE target record; result_id uuid;
BEGIN
 IF (SELECT auth.uid()) IS NULL OR NOT (SELECT facodi.is_facodi_editor())
  OR coalesce((SELECT auth.jwt()->>'is_anonymous')='true',false)
 THEN RAISE EXCEPTION 'FACODI editorial role required' USING ERRCODE='42501'; END IF;
 IF p_decision IS NULL OR p_decision NOT IN ('editorial_verified','revision_required','not_suitable')
  OR length(btrim(coalesce(p_review_note,''))) NOT BETWEEN 8 AND 2000
 THEN RAISE EXCEPTION 'Invalid editorial decision or note' USING ERRCODE='22023'; END IF;
 -- Acquire the ledger write lock before reading the draft. The release
 -- operator holds a conflicting lock until its transaction commits.
 IF p_module_slug IN ('facodi-escola-pratica-pt-10-matematica-a-funcoes','facodi-escola-pratica-pt-11-matematica-a-sucessoes','facodi-escola-pratica-pt-12-matematica-a-exponenciais','facodi-escola-pratica-br-1-matematica-funcoes','facodi-escola-pratica-br-2-matematica-estatistica','facodi-escola-pratica-br-3-matematica-volumes') THEN
  LOCK TABLE facodi.course_editorial_review_decisions IN ROW EXCLUSIVE MODE;
 END IF;
 SELECT * INTO target FROM facodi.list_editor_school_review_targets_v1(p_course_id) t
 WHERE t.module_slug=p_module_slug;
 IF NOT FOUND OR target.content_fingerprint IS DISTINCT FROM p_expected_fingerprint
 THEN RAISE EXCEPTION 'School module unavailable or content changed; reload before reviewing' USING ERRCODE='22023'; END IF;
 INSERT INTO facodi.course_editorial_review_decisions(course_id,issue_key,target_object_id,issue_kind,decision,review_note,reviewed_by,metadata)
 VALUES (target.course_id,'escola-v1:module:'||target.module_slug,target.module_id,'study_module',p_decision,btrim(p_review_note),(SELECT auth.uid()),
  jsonb_build_object('recorded_via','record_editor_school_review_v1','scope','school_original_module_content_v1','content_fingerprint',target.content_fingerprint,'does_not_automatically_change_publication',true))
 RETURNING id INTO result_id;
 RETURN result_id;
END;
$fn$;
REVOKE ALL ON FUNCTION facodi.record_editor_school_review_v1(uuid,text,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION facodi.record_editor_school_review_v1(uuid,text,text,text,text) TO authenticated;


-- Direct INSERT can bypass the RPC; after obtaining the ledger write lock,
-- recheck the exact draft row under a row lock. Existing INSERT RLS still
-- validates identity, graph membership, metadata and fingerprint.
CREATE FUNCTION facodi.guard_school_pilot_review_insert_v1()
RETURNS trigger LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path=facodi,pg_temp AS $fn$
DECLARE m record;
BEGIN
 IF NEW.issue_kind IS DISTINCT FROM 'study_module' OR NEW.issue_key NOT IN (
 'escola-v1:module:facodi-escola-pratica-pt-10-matematica-a-funcoes',
 'escola-v1:module:facodi-escola-pratica-pt-11-matematica-a-sucessoes',
 'escola-v1:module:facodi-escola-pratica-pt-12-matematica-a-exponenciais',
 'escola-v1:module:facodi-escola-pratica-br-1-matematica-funcoes',
 'escola-v1:module:facodi-escola-pratica-br-2-matematica-estatistica',
 'escola-v1:module:facodi-escola-pratica-br-3-matematica-volumes') THEN RETURN NEW; END IF;
 SELECT * INTO m FROM facodi.learning_objects WHERE id=NEW.target_object_id
 AND object_type='module' AND 'escola-v1:module:'||slug=NEW.issue_key FOR UPDATE;
 IF NOT FOUND OR m.status IS DISTINCT FROM 'draft' OR m.published
 OR (m.metadata ? 'school_withdrawn_at' AND NEW.reviewed_at <= (m.metadata->>'school_withdrawn_at')::timestamptz)
 THEN RAISE EXCEPTION 'Pilot review requires current withdrawn/draft content; reload' USING ERRCODE='22023'; END IF;
 RETURN NEW;
END $fn$;
REVOKE ALL ON FUNCTION facodi.guard_school_pilot_review_insert_v1() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER guard_school_pilot_review_insert_v1 BEFORE INSERT ON facodi.course_editorial_review_decisions
FOR EACH ROW EXECUTE FUNCTION facodi.guard_school_pilot_review_insert_v1();
