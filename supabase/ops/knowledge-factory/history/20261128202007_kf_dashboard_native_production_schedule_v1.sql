do $$ begin
 if not exists(select 1 from cron.job where jobid=8 and jobname='facodi-kf-operational-snapshot' and command='select facodi.kf_project_private_av_evidence_v2(); select facodi.kf_push_operational_snapshot();' and active) then raise exception 'Unexpected snapshot scheduler';end if;
 perform cron.alter_job(8,command:='select facodi.kf_project_private_av_evidence_v2(); select facodi.kf_push_operational_snapshot(); select facodi.kf_read_native_production_v1();');
end $$;
