CREATE OR REPLACE FUNCTION facodi.kf_run_diagnosis_delivery_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare r jsonb; reference_result jsonb;
begin
 r:=facodi.kf_pull_diagnosis_delivery_v1();
 if r->>'ok' is distinct from 'true' then raise exception 'KF diagnosis outbox failed: %',coalesce(r->>'reason','unknown'); end if;
 reference_result:=facodi.kf_pull_reference_delivery_v1();
 if reference_result->>'ok' is distinct from 'true' then raise warning 'KF reference outbox pending: %',coalesce(reference_result->>'reason','unknown'); end if;
 return r||jsonb_build_object('reference_delivery',reference_result);
end $function$
;
