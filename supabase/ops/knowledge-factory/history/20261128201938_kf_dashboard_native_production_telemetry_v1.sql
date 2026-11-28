create table facodi.kf_native_production_snapshot (
 singleton boolean primary key default true check(singleton), observed_at timestamptz not null, fetched_at timestamptz not null, orders jsonb not null check(jsonb_typeof(orders)='array' and jsonb_array_length(orders)<=50)
);
alter table facodi.kf_native_production_snapshot enable row level security;
revoke all on facodi.kf_native_production_snapshot from public,anon,authenticated,service_role;
create or replace function facodi.kf_read_native_production_v1()
returns jsonb language plpgsql security invoker set search_path='' set timezone='UTC' as $$
declare k text; db text; hdr extensions.http_header[]; resp extensions.http_response; rows jsonb; matches text[]; segment text; parts text[]; items jsonb:='[]'::jsonb; observed timestamptz; expected integer; oid integer;
begin
 if not pg_try_advisory_xact_lock(391726,31) then return jsonb_build_object('ok',true,'reason','busy');end if;
 select decrypted_secret into k from vault.decrypted_secrets where name='facodi_kf_odoo_read_api_key';
 if k is null then return jsonb_build_object('ok',false,'reason','credential_missing');end if;
 hdr:=array[extensions.http_header('Authorization','bearer '||k)];
 select decrypted_secret into db from vault.decrypted_secrets where name='facodi_kf_odoo_database';
 if db is not null and db~'^[a-zA-Z0-9_-]{1,100}$' then hdr:=hdr||extensions.http_header('X-Odoo-Database',db);end if;
 perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS','5000');
 select * into resp from extensions.http(('POST','https://edu-facodi.odoo.com/json/2/project.task/search_read',hdr,'application/json','{"domain":[["id","=",109],["project_id","=",1],["company_id","=",1]],"fields":["id","description"],"limit":1}')::extensions.http_request);
 perform extensions.http_reset_curlopt();
 if resp.status<>200 or length(resp.content)>500000 then return jsonb_build_object('ok',false,'reason','remote_read_failed','http_status',resp.status);end if;
 rows:=resp.content::jsonb;
 if jsonb_typeof(rows) is distinct from 'array' or jsonb_array_length(rows)<>1 or rows->0->>'id' is distinct from '109' then return jsonb_build_object('ok',false,'reason','invalid_response');end if;
 if (select count(*) from regexp_matches(rows->0->>'description','KF-NATIVE-TELEMETRY-v1[|]','g'))<>1 then return jsonb_build_object('ok',false,'reason','missing_or_ambiguous_marker');end if;
 matches:=regexp_match(rows->0->>'description','<p>KF-NATIVE-TELEMETRY-v1[|]([0-9]{14})[|]([0-9]{1,2})[|]([0-9a-z_|;]*)[|]END</p>');
 if matches is null then return jsonb_build_object('ok',false,'reason','invalid_marker');end if;
 observed:=to_timestamp(matches[1],'YYYYMMDDHH24MISS'); expected:=matches[2]::integer;
 if expected>50 or observed<clock_timestamp()-interval '10 minutes' or observed>clock_timestamp()+interval '1 minute' then return jsonb_build_object('ok',false,'reason','stale_or_invalid_scope');end if;
 if matches[3]<>'' then
 foreach segment in array string_to_array(matches[3],';') loop
  if segment !~ '^[1-9][0-9]{0,8}[|](draft|confirmed|progress|to_close|done)([|][0-9]{1,9}){6}$' then return jsonb_build_object('ok',false,'reason','invalid_row');end if;
  parts:=string_to_array(segment,'|'); oid:=parts[1]::integer;
  if parts[4]::integer>parts[3]::integer or parts[6]::integer+parts[7]::integer>parts[5]::integer or exists(select 1 from jsonb_array_elements(items) x where x->>'id'=oid::text) then return jsonb_build_object('ok',false,'reason','inconsistent_row');end if;
  items:=items||jsonb_build_array(jsonb_build_object('id',oid,'state',parts[2],'operations',parts[3]::integer,'operations_done',parts[4]::integer,'checks',parts[5]::integer,'passed',parts[6]::integer,'failed',parts[7]::integer,'next_operation_id',parts[8]::integer));
 end loop;end if;
 if jsonb_array_length(items)<>expected then return jsonb_build_object('ok',false,'reason','incomplete_scope');end if;
 insert into facodi.kf_native_production_snapshot(singleton,observed_at,fetched_at,orders) values(true,observed,clock_timestamp(),items)
 on conflict(singleton) do update set observed_at=excluded.observed_at,fetched_at=excluded.fetched_at,orders=excluded.orders where kf_native_production_snapshot.observed_at<=excluded.observed_at;
 return jsonb_build_object('ok',true,'reason','observed','orders',expected,'observed_at',observed);
exception when others then perform extensions.http_reset_curlopt();return jsonb_build_object('ok',false,'reason','transport_or_parse_error');
end $$;
revoke all on function facodi.kf_read_native_production_v1() from public,anon,authenticated,service_role;
grant execute on function facodi.kf_read_native_production_v1() to postgres;
CREATE OR REPLACE FUNCTION facodi.kf_dashboard_v1(p_days integer DEFAULT 7)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result jsonb; start_at timestamptz; today date:=(now() at time zone 'UTC')::date;
begin
 if auth.uid() is null or facodi.kf_editor_live_role_v1() is null then raise exception 'Editorial role required' using errcode='42501';end if;
 if p_days is null or p_days not in (1,7,30) then raise exception 'Unsupported window' using errcode='22023';end if;
 start_at:=(today-(p_days-1))::timestamp at time zone 'UTC';
 with runs as materialized (
 select d.start_time,d.status from cron.job j join cron.job_run_details d on d.jobid=j.jobid
 where j.jobname like 'facodi-kf-%' and d.start_time>=start_at and d.start_time<=now()
 ), daily as (
 select (today-i)::date as run_day,count(r.start_time) filter(where r.status='succeeded') succeeded,count(r.start_time) filter(where r.status='failed') failed
 from generate_series(0,p_days-1) i left join runs r on (r.start_time at time zone 'UTC')::date=today-i group by i
 ), schedules as (
 select j.jobname as name,j.active,j.schedule,l.status,l.start_time,l.end_time
 from cron.job j left join lateral (select d.status,d.start_time,d.end_time from cron.job_run_details d where d.jobid=j.jobid order by d.start_time desc limit 1) l on true
 where j.jobname like 'facodi-kf-%'
 ), units as materialized (
 select u.id,c.slug course_slug,c.title course_title,
 exists(select 1 from facodi.learning_object_relations r join facodi.learning_objects o on o.id=r.child_object_id where r.parent_object_id=u.learning_object_id and r.relation_type='contains' and o.published and o.status in ('active','published') and o.object_type in ('playlist','module','document','external_resource','video')) covered,
 exists(select 1 from facodi.learning_object_relations r join facodi.learning_objects o on o.id=r.child_object_id where r.parent_object_id=u.learning_object_id and r.relation_type='contains' and o.published and o.status in ('active','published') and o.object_type='playlist') has_playlist
 from facodi.curricular_units u join facodi.courses c on c.id=u.course_id where u.published and u.status='active' and c.published and c.status='active'
 ), courses as (
 select course_slug,course_title,count(*) total,count(*) filter(where covered) covered,count(*) filter(where has_playlist) with_playlist from units group by course_slug,course_title
 ), jobs as (
 select a.id,a.request_source,a.status,a.created_at,a.completed_at,o.title resource_title,
 a.input_payload->'snapshot'->>'unit_title' unit_title,a.input_payload->'snapshot'->>'course_slug' course_slug,a.input_payload->'snapshot'->>'unit_code' unit_code,
 case when a.request_source='kf_private_candidate_review_v1' then a.result_payload->'kf_av_async'->>'outcome' else a.result_payload->>'outcome' end outcome,
 case when a.request_source='kf_curricular_reuse_ai_v1' then a.result_payload->'assessment'->>'model' end model,
 exists(select 1 from jsonb_array_elements(case when jsonb_typeof(a.result_payload->'assessment'->'matches')='array' then a.result_payload->'assessment'->'matches' else '[]'::jsonb end) m where m->>'fit'='strong' and m->'grounded'='true'::jsonb) strong_grounded
 from facodi.analysis_jobs a left join facodi.learning_objects o on o.id=a.learning_object_id
 where a.request_source in ('kf_private_candidate_review_v1','kf_curricular_reuse_ai_v1') and a.created_at>=start_at order by a.created_at desc,a.id limit 100
 ), migrations as (
 select version,name from supabase_migrations.schema_migrations where version ~ '^[0-9]{14}$' and left(version,8)>=to_char(start_at at time zone 'UTC','YYYYMMDD') and (name like 'kf_%' or name like 'facodi_%') order by version desc limit 80
 ), receipts as (
 select r.id,r.source_task_id mission_id,r.status,r.created_at,r.payload->>'contract' contract,u.title unit_title,u.code unit_code,c.slug course_slug
 from facodi.kf_bridge_receipts r left join facodi.curricular_units u on u.id::text=r.payload->>'unit_id' left join facodi.courses c on c.id=u.course_id
 where r.payload->>'contract' in ('curation_association.v1','resource_curation_candidate.v1','checkpoint_question.v1') and (r.created_at>=start_at or r.status in ('received','reviewed')) order by r.created_at desc,r.id limit 50
 ), demand as (
 select route,count(*) total from facodi.kf_production_demands where resolved_at is null group by route
 ), mirror as (
 select model,count(*) filter(where active) active,count(*) filter(where active and released) released,max(synced_at) last_sync from facodi.kf_odoo_mirror_state group by model
 ), materials as (
 select object_type,count(*) total from facodi.learning_objects where published and status in ('active','published') and object_type in ('playlist','module','document','external_resource','video') group by object_type
 )
 select jsonb_build_object('contract','kf_dashboard.v1','generated_at',now(),'days',p_days,
 'ops',facodi.kf_operational_indicators_v1(),'reviews',facodi.kf_curricular_reuse_review_metrics_v1(),'reuse',facodi.kf_curricular_reuse_discovery_v1()-'items','sources',facodi.kf_youtube_source_health_v1(),
 'daily',coalesce((select jsonb_agg(to_jsonb(daily) order by run_day) from daily),'[]'::jsonb),
 'schedules',coalesce((select jsonb_agg(to_jsonb(schedules) order by name) from schedules),'[]'::jsonb),
 'courses',coalesce((select jsonb_agg(to_jsonb(courses) order by course_title,course_slug) from courses),'[]'::jsonb),
 'catalog',jsonb_build_object('courses',(select count(*) from courses),'units',(select count(*) from units),'covered',(select count(*) from units where covered),'with_playlist',(select count(*) from units where has_playlist),'materials',coalesce((select jsonb_agg(to_jsonb(materials) order by object_type) from materials),'[]'::jsonb)),
 'jobs',coalesce((select jsonb_agg(to_jsonb(jobs) order by created_at desc,id) from jobs),'[]'::jsonb),
 'migrations',coalesce((select jsonb_agg(to_jsonb(migrations) order by version desc) from migrations),'[]'::jsonb),
 'receipts',coalesce((select jsonb_agg(to_jsonb(receipts) order by created_at desc,id) from receipts),'[]'::jsonb),
 'demand',coalesce((select jsonb_agg(to_jsonb(demand) order by route) from demand),'[]'::jsonb),
 'mirror',coalesce((select jsonb_agg(to_jsonb(mirror) order by model) from mirror),'[]'::jsonb),
 'native_production',(select jsonb_build_object('observed_at',observed_at,'fetched_at',fetched_at,'orders',orders,'scope','odoo_native_non_cancelled_latest_50') from facodi.kf_native_production_snapshot where singleton),
 'manufacturing',coalesce((select jsonb_agg(jsonb_build_object('task_id',(x->>'task_id')::integer,'expected',(x->>'expected')::integer,'consensus',jsonb_array_length(x->'job_ids')) order by (x->>'task_id')::integer) from jsonb_array_elements(facodi.kf_mrp_resource_av_assurance_v1()) x),'[]'::jsonb)
 ) into result;
 return result;
end $function$
;

