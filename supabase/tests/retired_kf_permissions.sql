begin;

do $test$
declare
  signature text;
begin
  foreach signature in array array[
    'facodi.kf_receive_editorial_receipt(text,jsonb)',
    'facodi.kf_release_bom_revision(text,jsonb)',
    'facodi.kf_dashboard_v1(integer)',
    'facodi.kf_list_curation_editorial_v1()',
    'facodi.kf_record_curation_editorial_v1(uuid,text,text,text,text,text,jsonb,boolean)',
    'facodi.kf_authorize_curation_editorial_v1(uuid,text,boolean)',
    'facodi.kf_revoke_curation_editorial_v1(uuid,text)'
  ] loop
    if has_function_privilege('anon', signature, 'execute')
      or has_function_privilege('authenticated', signature, 'execute')
      or has_function_privilege('service_role', signature, 'execute') then
      raise exception 'Retired KF operation is executable: %', signature;
    end if;
  end loop;

  foreach signature in array array[
    'facodi.kf_educational_coverage_summary_v1()',
    'facodi.kf_educational_coverage_unit_v1(uuid)',
    'facodi.kf_resource_maintenance_v1(text,text,text,text,integer,integer)'
  ] loop
    if not has_function_privilege('authenticated', signature, 'execute')
      or has_function_privilege('anon', signature, 'execute') then
      raise exception 'Curricular coverage permissions changed: %', signature;
    end if;
  end loop;
end
$test$;

rollback;
