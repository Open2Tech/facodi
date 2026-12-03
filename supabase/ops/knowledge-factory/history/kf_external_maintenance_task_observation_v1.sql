-- Read-only native task observation for the bounded external maintenance pilot.
create or replace function facodi.kf_pull_external_maintenance_tasks_v1()
returns jsonb language plpgsql set search_path to '' as $function$
declare k text; db text; headers extensions.http_header[]; resp extensions.http_response; tasks jsonb; d record; t jsonb; matches int; n int:=0; inserted int:=0; ambiguous int:=0; rid uuid; ev text; started timestamptz:=clock_timestamp();
begin
 if not pg_try_advisory_xact_lock(hashtextextended('facodi.kf_pull_external_maintenance_tasks_v1',0)) then return jsonb_build_object('ok',true,'reason','busy'); end if;
 select decrypted_secret into k from vault.decrypted_secrets where name='facodi_kf_odoo_read_api_key';
 if k is null or length(k)<20 then return jsonb_build_object('ok',false,'reason','credential_unavailable'); end if;
 headers:=array[extensions.http_header('Authorization','bearer '||k)];
 select decrypted_secret into db from vault.decrypted_secrets where name='facodi_kf_odoo_database';
 if db is not null and db ~ '^[a-zA-Z0-9_-]{1,100}$' then headers:=headers||extensions.http_header('X-Odoo-Database',db); end if;
 if not extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS','5000') then raise exception 'timeout_not_configured'; end if;
 select * into resp from extensions.http(('POST','https://edu-facodi.odoo.com/json/2/project.task/search_read',headers,'application/json',
 jsonb_build_object('domain',jsonb_build_array(jsonb_build_array('project_id','=',1),jsonb_build_array('company_id','=',1),jsonb_build_array('name','=like','KF · Manutenção externa · %'),jsonb_build_array('description','ilike','KF-EXTERNAL-INCIDENT-v1:')),
 'context',jsonb_build_object('active_test',false),'fields',jsonb_build_array('id','name','description','stage_id','active','write_date','project_id','company_id'),'limit',13,'order','id asc')::text)::extensions.http_request);
 perform extensions.http_reset_curlopt();
 if resp.status<>200 then return jsonb_build_object('ok',false,'reason','task_http','status',resp.status); end if;
 if length(resp.content)>150000 then return jsonb_build_object('ok',false,'reason','oversize_response'); end if;
 tasks:=resp.content::jsonb;
 if jsonb_typeof(tasks) is distinct from 'array' or jsonb_array_length(tasks)>12 then return jsonb_build_object('ok',false,'reason','invalid_or_truncated_response'); end if;
 for d in select subject_id,evidence,encode(sha256(convert_to(subject_id::text||'|'||(evidence->>'source_version')||'|'||extract(epoch from first_seen_at)::text,'UTF8')),'hex') incident_key
 from facodi.kf_production_demands where signal_type='external_source_health' and route='external_source_maintenance' and resolved_at is null and last_seen_at>now()-interval '2 hours'
 order by subject_id limit 6
 loop
  select count(*) into matches from jsonb_array_elements(tasks) x where position('KF-EXTERNAL-INCIDENT-v1: '||d.incident_key||'</p>' in coalesce(x->>'description',''))>0;
  if matches<>1 then if matches>1 then ambiguous:=ambiguous+1;end if; continue; end if;
  select x into t from jsonb_array_elements(tasks) x where position('KF-EXTERNAL-INCIDENT-v1: '||d.incident_key||'</p>' in coalesce(x->>'description',''))>0;
  if coalesce(t->>'id','') !~ '^[1-9][0-9]{0,8}$' or t->'project_id'->>0 is distinct from '1' or t->'company_id'->>0 is distinct from '1'
  or coalesce(t->'stage_id'->>0,'') !~ '^[1-9][0-9]{0,8}$' or jsonb_typeof(t->'active') is distinct from 'boolean'
  or coalesce(t->>'write_date','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}$'
  or position('KF-EXTERNAL-SUBJECT-v1: '||d.subject_id::text||'</p>' in coalesce(t->>'description',''))=0
  or position('KF-EXTERNAL-SOURCE-VERSION-v1: '||(d.evidence->>'source_version')||'</p>' in coalesce(t->>'description',''))=0 then continue; end if;
  n:=n+1; rid:=null;
  ev:='odoo:edu-facodi:external-task-observation-v1:'||encode(sha256(convert_to(d.incident_key||'|'||(t->>'id')||'|'||(t->>'write_date')||'|'||(t->'stage_id'->>0)||'|'||(t->>'active'),'UTF8')),'hex');
  insert into facodi.kf_bridge_receipts(source_task_id,event_key,payload,status) values((t->>'id')::int,ev,jsonb_build_object('contract','external_maintenance_task_observation.v1','source','odoo_json2_read','scope','native_task_state_only','subject_id',d.subject_id,'incident_key',d.incident_key,'source_version',d.evidence->>'source_version','stage_id',(t->'stage_id'->>0)::int,'stage_name',left(t->'stage_id'->>1,100),'active',(t->>'active')::boolean,'remote_write_date',t->>'write_date','publication_authorized',false,'demand_resolved',false),'applied') on conflict(event_key) do nothing returning id into rid;
  if rid is not null then inserted:=inserted+1;end if;
 end loop;
 return jsonb_build_object('ok',true,'matched',n,'inserted',inserted,'ambiguous',ambiguous,'elapsed_ms',round(extract(epoch from clock_timestamp()-started)*1000),'scope','native_task_state_only');
exception when others then perform extensions.http_reset_curlopt();return jsonb_build_object('ok',false,'reason','external_task_observation_error','sqlstate',SQLSTATE);
end
$function$;
revoke all on function facodi.kf_pull_external_maintenance_tasks_v1() from public,anon,authenticated;
