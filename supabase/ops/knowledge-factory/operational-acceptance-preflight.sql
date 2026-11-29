-- Read-only acceptance checks for the existing production installation.
-- Run after recovery-preflight.sql. Does not call providers or dispatch production.
with required(signature, audience) as (
 values
 ('facodi.kf_reference_intake_candidates_v1(timestamp with time zone)','private'),
 ('facodi.kf_pull_reference_intake_v1()','private'),
 ('facodi.kf_prepare_reference_delivery_v1(integer,uuid,text)','private'),
 ('facodi.kf_reference_delivery_manifest_v1()','private'),
 ('facodi.kf_pull_reference_delivery_v1()','private'),
 ('facodi.kf_run_diagnosis_delivery_v1()','private'),
 ('facodi.kf_av_confirmation_health_v1()','private'),
 ('facodi.kf_dashboard_v1(integer)','authenticated'),
 ('facodi.get_my_community_progress_v1(uuid[])','authenticated'),
 ('facodi.set_my_community_progress_v1(uuid,boolean)','authenticated'),
 ('facodi.get_my_editorial_playlist_progress_v1(text)','authenticated'),
 ('facodi.get_my_course_study_progress_v1(text)','authenticated')
), checked as (
 select signature,audience,to_regprocedure(signature) as oid from required
), expected_jobs(name) as (
 values ('facodi-kf-operational-snapshot'),('facodi-kf-approved-release'),
 ('facodi-kf-structural-regression'),('facodi-kf-odoo-outbox'),
 ('facodi-kf-odoo-elearning-mirror'),('facodi-kf-lesson-assembly'),
 ('facodi-kf-private-av-review'),('facodi-kf-approved-youtube-references'),
 ('facodi-kf-remote-channel-audit'),('facodi-kf-production-demands'),
 ('facodi-kf-remote-slide-audit'),('facodi-kf-v2-reference-queue'),
 ('facodi-kf-youtube-source-audit')
), checks as (
 select 'rpc' as category,signature as name,coalesce(oid is not null
 and not has_function_privilege('anon',oid,'EXECUTE')
 and has_function_privilege('authenticated',oid,'EXECUTE')=(audience='authenticated'),false) as passed
 from checked
 union all
 select 'schedule',e.name,(select count(*)=1 from cron.job j where j.jobname=e.name and j.active)
 from expected_jobs e
 union all
 select 'outbox','existing reference/diagnosis orchestration',exists(
 select 1 from cron.job j where j.jobname='facodi-kf-odoo-outbox' and j.active
 and j.command like '%kf_run_outbox_sync_v1()%'
 and j.command like '%kf_run_diagnosis_delivery_v1()%')
)
select category,count(*) as expected,count(*) filter(where passed) as passed,
 coalesce(array_agg(name order by name) filter(where not passed),'{}') as failed
from checks group by category order by category;
