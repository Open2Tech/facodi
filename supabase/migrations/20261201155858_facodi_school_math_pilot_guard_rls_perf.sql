-- Same predicate as 20261201125521, rewritten without CASE. The CASE form made
-- every anonymous read of learning_object_relations (whose policies probe
-- learning_objects) cost 1.9-3.1 s, hitting the 3 s anon statement_timeout and
-- failing the SEO snapshot step of production builds. The OR form measured
-- 138 ms and produced 0 differences across all 7678 rows (same 6 pilot modules
-- hidden from anon). Still RESTRICTIVE; no grants or policy scope change.
SET LOCAL lock_timeout = '5s';
ALTER POLICY facodi_guard_school_math_pilot_current_content ON facodi.learning_objects USING (
 object_type IS DISTINCT FROM 'module'
 OR NOT coalesce(slug IN ('facodi-escola-pratica-pt-10-matematica-a-funcoes','facodi-escola-pratica-pt-11-matematica-a-sucessoes','facodi-escola-pratica-pt-12-matematica-a-exponenciais','facodi-escola-pratica-br-1-matematica-funcoes','facodi-escola-pratica-br-2-matematica-estatistica','facodi-escola-pratica-br-3-matematica-volumes'),false)
 OR coalesce(current_user='authenticated' AND (SELECT auth.uid()) IS NOT NULL AND (SELECT facodi.is_facodi_editor()) AND NOT coalesce((SELECT auth.jwt()->>'is_anonymous')='true',false),false)
 OR coalesce(metadata->>'batch'='facodi_escola_pt_br_v1'
 AND metadata->>'school_release_scope'='original_school_math_pilot'
 AND source_type='generated' AND source_url IS NULL
 AND metadata->>'school_release_fingerprint' = encode(sha256(convert_to(jsonb_build_object('title',title,'description',description,'language',language,'objectives',objectives,'concept_note',metadata->'concept_note','activity_prompt',metadata->'activity_prompt','suggested_deliverable',metadata->'suggested_deliverable','self_review_criteria',metadata->'self_review_criteria','worked_solution',metadata->'worked_solution','formative_quiz',metadata->'formative_quiz')::text,'UTF8')),'hex'),false)
);
