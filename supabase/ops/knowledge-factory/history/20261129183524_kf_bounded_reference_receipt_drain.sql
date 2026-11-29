-- Bounded drain of already completed reference receipts, using the existing verifier.
-- Do not change receipt evidence, QC, admission or provider budgets.
do $preflight$
begin
 if md5(pg_get_functiondef('facodi.kf_run_diagnosis_delivery_v1()'::regprocedure)) <> '3f8c0149dbfc7d22da90a7fab6cd6f9c' then
   raise exception 'Unexpected diagnosis-delivery wrapper baseline';
 end if;
end $preflight$;
create or replace function facodi.kf_run_diagnosis_delivery_v1()
returns jsonb language plpgsql set search_path to ''
as $function$
declare
 r jsonb; reference_result jsonb; first_reference_result jsonb; intake_result jsonb;
 reference_results jsonb := '[]'::jsonb; reconciled integer := 0;
begin
 r:=facodi.kf_pull_diagnosis_delivery_v1();
 if r->>'ok' is distinct from 'true' then raise exception 'KF diagnosis outbox failed: %',coalesce(r->>'reason','unknown'); end if;
 for i in 1..3 loop
   reference_result:=facodi.kf_pull_reference_delivery_v1();
   if i=1 then first_reference_result:=reference_result; end if;
   reference_results:=reference_results||jsonb_build_array(reference_result);
   if reference_result->>'ok' is distinct from 'true' then
     raise warning 'KF reference outbox pending: %',coalesce(reference_result->>'reason','unknown');
     exit;
   end if;
   exit when reference_result->>'reason' is distinct from 'receipt_reconciled';
   reconciled:=reconciled+1;
 end loop;
 intake_result:=facodi.kf_pull_reference_intake_v1();
 if intake_result->>'ok' is distinct from 'true' then raise warning 'KF reference intake pending: %',coalesce(intake_result->>'reason','unknown'); end if;
 return r||jsonb_build_object('reference_delivery',first_reference_result,'reference_intake',intake_result,'reference_delivery_batch',reference_results,'reference_delivery_reconciled',reconciled);
end $function$;