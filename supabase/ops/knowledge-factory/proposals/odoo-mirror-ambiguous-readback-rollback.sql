-- Roll back only the exact proposed call-site patch; never restore a stale whole definition.
begin;
do $rollback$
declare d text:=pg_get_functiondef('facodi.kf_odoo_elearning_sync_v1(integer)'::regprocedure);
  baseline text;
  before_text text:=$before$result:=facodi.kf_odoo_mirror_load_v1(model,fields,rows_data);
 if result->>'ok' is distinct from 'true' then return result||jsonb_build_object('phase',phase); end if;$before$;
  after_text text:=$after$result:=facodi.kf_odoo_mirror_load_v1(model,fields,rows_data);
 if phase='slides' and result->>'ok' is distinct from 'true' and result->>'reason'='transport_exception' then
  result:=facodi.kf_reconcile_ambiguous_mirror_slides_v1(batch);
 end if;
 if result->>'ok' is distinct from 'true' then return result||jsonb_build_object('phase',phase); end if;$after$;
begin
 if length(d)-length(replace(d,after_text,''))<>length(after_text) then
  raise exception 'Mirror rollback anchor not unique; inspect current implementation';
 end if;
 baseline:=replace(d,after_text,before_text);
 if encode(sha256(convert_to(baseline,'UTF8')),'hex') <> '3cf08f2bb0a088ae02ff8cb6d0c7e10759526f05ba2ffa15409d31e042cbda3c' then
  raise exception 'Mirror baseline changed; refusing rollback';
 end if;
 execute baseline;
end $rollback$;
drop function facodi.kf_reconcile_ambiguous_mirror_slides_v1(jsonb);
commit;
