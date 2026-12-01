-- Run in an isolated environment with reference catalog, or transaction rollback-only using an authorized DB admin.
-- Never use actual learner identity or submit a progress row in production.
-- Prepend BEGIN; SET LOCAL lock_timeout='2s'; SET LOCAL statement_timeout='15s'; and the proposal SQL.
SET LOCAL ROLE anon;
DO $test$ BEGIN
 IF EXISTS(SELECT 1 FROM facodi.learning_objects WHERE metadata->>'batch'='facodi_escola_pt_br_v1') THEN RAISE EXCEPTION 'Unexpected visible school draft'; END IF;
 IF has_function_privilege(current_user,'facodi.is_school_study_module_eligible_v1(uuid)','EXECUTE') OR has_function_privilege(current_user,'facodi.set_my_study_module_completion_v1(text,boolean)','EXECUTE') THEN RAISE EXCEPTION 'Anonymous execute'; END IF;
END $test$;
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated","is_anonymous":false}',true);
DO $test$ BEGIN
 IF EXISTS(SELECT 1 FROM facodi.get_my_course_study_modules_v1('FACODI-ESCOLA-PT')) OR EXISTS(SELECT 1 FROM facodi.get_my_course_study_modules_v1('FACODI-ESCOLA-BR')) THEN RAISE EXCEPTION 'Draft course is eligible'; END IF;
 IF NOT EXISTS(SELECT 1 FROM facodi.get_my_course_study_modules_v1('IFES-CAR-ADM-INT-2026')) THEN RAISE EXCEPTION 'Ifes regression'; END IF;
 IF facodi.is_school_study_module_eligible_v1('35f31ec5-edf0-865b-7a56-23b282ad9f06') THEN RAISE EXCEPTION 'Draft module eligible'; END IF;
 BEGIN
  PERFORM facodi.set_my_study_module_completion_v1('facodi-escola-desenho10-linha-forma',true);
  RAISE EXCEPTION 'Draft write unexpectedly succeeded';
 EXCEPTION WHEN SQLSTATE '22023' THEN NULL;
 END;
END $test$;
RESET ROLE;
-- Finish with ROLLBACK. Positive school progress and two-account ownership require a separate isolated released fixture.
