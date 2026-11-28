CREATE OR REPLACE FUNCTION facodi.kf_curricular_reuse_discovery_v1()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
with units as materialized (
 select u.id,u.learning_object_id,u.code,u.title,c.institution,c.slug course_slug,lower(btrim(u.title)) norm,
 left(u.summary,1600) summary,
 (length(coalesce(u.summary,''))>=80 and coalesce(u.summary,'') !~* '^UC da (Licenciatura|Mestrado|CTeSP)') as has_summary_detail,
 (select count(distinct x.child_object_id) from facodi.learning_object_relations x join facodi.learning_objects mat on mat.id=x.child_object_id where x.parent_object_id=u.learning_object_id and x.relation_type='contains' and mat.published and mat.status='active' and mat.object_type in ('playlist','module','document','external_resource','video')) as existing_materials
 from facodi.curricular_units u join facodi.courses c on c.id=u.course_id
 join facodi.learning_objects p on p.id=u.learning_object_id
 where u.published and c.published and p.published and u.status='active' and c.status='active' and p.status='active'
 and nullif(btrim(c.institution),'') is not null and nullif(btrim(u.code),'') is not null
 and length(btrim(u.title))>=5
), candidates as materialized (
 select distinct on(t.id,r.child_object_id) t.id unit_id,t.course_slug,t.code unit_code,t.title unit_title,
 r.child_object_id resource_id,o.object_type,o.title resource_title,d.id donor_unit_id,d.code donor_code,d.course_slug donor_course,
 t.summary target_summary,d.summary donor_summary,left(o.description,1000) resource_description,
 t.has_summary_detail and d.has_summary_detail as both_summaries_detailed,t.existing_materials,
 t.norm ~ '(^|[[:space:]])(estágio|estagio|projeto|projecto|dissertação|dissertacao|tese|seminário|seminario|optativa|opção|opcao)([[:space:]]|$)' as modality_specific,
 o.source_url resource_url,
 case when t.code=d.code then 'same_code_title' else 'same_title_different_code' end basis,
 case when o.object_type in ('playlist','external_resource') and o.source_url ~ '^https://' and exists(
 select 1 from facodi.learning_object_relations x join facodi.learning_objects other on other.id=x.child_object_id
 where x.parent_object_id=t.learning_object_id and x.relation_type='contains' and other.published and other.status='active'
 and other.object_type=o.object_type and rtrim(other.source_url,'/')=rtrim(o.source_url,'/')
 ) then 'duplicate_source'
 when o.object_type='playlist' and o.source_url is not null and o.source_url !~ '^https://(www[.])?youtube[.]com/playlist[?]list=[A-Za-z0-9_-]+$'
 and o.metadata->>'playlist_type' is distinct from 'facodi_owned_editorial_sequence' then 'source_review'
 else 'topic_review' end decision
 from units t join units d on d.id<>t.id and d.institution=t.institution and d.norm=t.norm
 join facodi.learning_object_relations r on r.parent_object_id=d.learning_object_id and r.relation_type='contains'
 join facodi.learning_objects o on o.id=r.child_object_id
 where o.published and o.status='active' and o.object_type in ('playlist','module','document','external_resource')
 and nullif(o.metadata->>'canonical_playlist_slug','') is null
 and (r.created_by_mechanism='structured_catalog_import' or (r.metadata->>'review_status'='approved' and (r.metadata->>'review_scope' in ('title_and_channel_only','external_landing_page','uc_programme_topic_match','facodi_original_or_structured_curriculum') or r.created_by_mechanism='existing_public_playlist_mapping')))
 and not exists(select 1 from facodi.learning_object_relations x where x.parent_object_id=t.learning_object_id and x.child_object_id=r.child_object_id and x.relation_type='contains')
 order by t.id,r.child_object_id,(t.code=d.code) desc,d.course_slug,d.id
), ranked as (
 select candidates.*,encode(sha256(convert_to((to_jsonb(candidates)-'existing_materials')::text,'UTF8')),'hex') as evidence_digest,
 row_number() over(partition by unit_id order by
 (decision='duplicate_source'),(basis='same_code_title') desc,both_summaries_detailed desc,
 (object_type='playlist') desc,resource_title,resource_id) as unit_rank
 from candidates
), sample as (
 select ranked.* from ranked order by
 (exists(select 1 from facodi.analysis_jobs a where a.request_source='kf_curricular_reuse_ai_v1' and a.learning_object_id=ranked.resource_id and a.input_payload->>'unit_id'=ranked.unit_id::text and a.input_payload->>'evidence_digest'=ranked.evidence_digest and a.status in ('needs_review','succeeded','running')) or (select count(*) from facodi.analysis_jobs a where a.request_source='kf_curricular_reuse_ai_v1' and a.learning_object_id=ranked.resource_id and a.input_payload->>'unit_id'=ranked.unit_id::text and a.input_payload->>'evidence_digest'=ranked.evidence_digest)>=2),
 (decision='duplicate_source'),(basis='same_code_title') desc,
 modality_specific,unit_rank,both_summaries_detailed desc,existing_materials,course_slug,unit_code,resource_id limit 50
)
select jsonb_build_object('contract','curricular_reuse_discovery.v1','scope','advisory_only',
 'total',(select count(*) from candidates),
 'same_code',(select count(*) from candidates where basis='same_code_title'),
 'different_code',(select count(*) from candidates where basis='same_title_different_code'),
 'duplicate_source',(select count(*) from candidates where decision='duplicate_source'),
 'source_review',(select count(*) from candidates where decision='source_review'),
 'topic_review',(select count(*) from candidates where decision='topic_review'),
 'units_with_opportunities',(select count(distinct unit_id) from candidates where decision<>'duplicate_source'),
 'detailed_summary_pairs',(select count(*) from candidates where both_summaries_detailed and decision='topic_review'),
 'items',coalesce((select jsonb_agg(to_jsonb(sample) order by (decision='duplicate_source'),(basis='same_code_title') desc,modality_specific,unit_rank,both_summaries_detailed desc,existing_materials,course_slug,unit_code,resource_id) from sample),'[]'::jsonb)
);
$function$
;
grant execute on function facodi.kf_curricular_reuse_discovery_v1() to service_role;
create or replace function facodi.kf_claim_curricular_reuse_review_v1()
returns jsonb language plpgsql security invoker set search_path='' as $$
declare item jsonb; token uuid:=gen_random_uuid(); job uuid; candidate jsonb;
begin
 if not pg_try_advisory_xact_lock(391726,29) then return jsonb_build_object('reason','busy');end if;
 update facodi.analysis_jobs set status='failed',error_code='lease_expired',lease_token=null,lease_expires_at=null,completed_at=now()
 where request_source='kf_curricular_reuse_ai_v1' and status='running' and lease_expires_at<=now();
 if exists(select 1 from facodi.analysis_jobs where request_source='kf_curricular_reuse_ai_v1' and status='running') then return jsonb_build_object('reason','running');end if;
 if (select count(*) from facodi.analysis_jobs where request_source='kf_curricular_reuse_ai_v1' and created_at>=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC')>=3 then return jsonb_build_object('reason','daily_limit');end if;
 select x into item from jsonb_array_elements(facodi.kf_curricular_reuse_discovery_v1()->'items') with ordinality as a(x,ord)
 where x->>'decision'='topic_review' and x->>'both_summaries_detailed'='true' and x->>'modality_specific'='false'
 and not exists(select 1 from facodi.analysis_jobs j where j.request_source='kf_curricular_reuse_ai_v1' and j.learning_object_id::text=x->>'resource_id' and j.input_payload->>'unit_id'=x->>'unit_id' and j.input_payload->>'evidence_digest'=x->>'evidence_digest' and (j.status in ('needs_review','succeeded','running') or j.created_at>=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC'))
 and (select count(*) from facodi.analysis_jobs j where j.request_source='kf_curricular_reuse_ai_v1' and j.learning_object_id::text=x->>'resource_id' and j.input_payload->>'unit_id'=x->>'unit_id' and j.input_payload->>'evidence_digest'=x->>'evidence_digest')<2
 order by ord limit 1;
 if item is null then return jsonb_build_object('reason','empty');end if;
 select jsonb_build_object('id',u.id,'code',u.code,'title',u.title,'summary',left(u.summary,1600),'slug',u.code,'course_code',c.code,'course_slug',c.slug,'course_title',c.title) into candidate from facodi.curricular_units u join facodi.courses c on c.id=u.course_id where u.id=(item->>'unit_id')::uuid;
 insert into facodi.analysis_jobs(learning_object_id,input_url,job_type,status,current_step,request_source,attempts,input_payload,started_at,lease_token,lease_expires_at)
 values((item->>'resource_id')::uuid,item->>'resource_url','match_video_to_curriculum','running','catalog_topic_review','kf_curricular_reuse_ai_v1',1,jsonb_build_object('contract','curricular_reuse_ai.v1','unit_id',item->>'unit_id','evidence_digest',item->>'evidence_digest','snapshot',item),now(),token,now()+interval '5 minutes') returning id into job;
 return jsonb_build_object('reason','claimed','job_id',job,'lease_token',token,'item',item,'candidate',candidate);
end $$;
revoke all on function facodi.kf_claim_curricular_reuse_review_v1() from public,anon,authenticated,service_role;
grant execute on function facodi.kf_claim_curricular_reuse_review_v1() to postgres,service_role;
create or replace function facodi.kf_finish_curricular_reuse_review_v1(p_job uuid,p_token uuid,p_result jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare j facodi.analysis_jobs%rowtype; valid boolean; outcome text; 
begin
 select * into j from facodi.analysis_jobs where id=p_job and request_source='kf_curricular_reuse_ai_v1' and status='running' and lease_token=p_token and lease_expires_at>now() for update;
 if not found then return jsonb_build_object('reason','lease_lost');end if;
 valid:=coalesce(jsonb_typeof(p_result)='object' and length(p_result::text)<=20000 and p_result->>'provider' in ('gemini','openai') and length(coalesce(p_result->>'model','')) between 1 and 150 and jsonb_typeof(p_result->'matches')='array' and jsonb_array_length(p_result->'matches')<=1 and not exists(select 1 from jsonb_array_elements(p_result->'matches') x where x->>'unit_id' is distinct from j.input_payload->>'unit_id' or coalesce(x->>'fit','') not in ('strong','partial')),false);
 outcome:=case when valid then 'assessed' else 'failed' end;
 update facodi.analysis_jobs set status=case when valid then 'needs_review' else 'failed' end,current_step='catalog_topic_review_complete',completed_at=now(),lease_token=null,lease_expires_at=null,
 error_code=case when valid then null else 'review_failed' end,
 result_payload=jsonb_build_object('scope','catalog_metadata_advisory_only','publication_authorized',false,'full_content_reviewed',false,'outcome',outcome,'assessment',case when valid then p_result else jsonb_build_object('error',left(coalesce(p_result->>'error','invalid_result'),100)) end) where id=j.id;
 return jsonb_build_object('reason',outcome,'job_id',j.id);
end $$;
revoke all on function facodi.kf_finish_curricular_reuse_review_v1(uuid,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function facodi.kf_finish_curricular_reuse_review_v1(uuid,uuid,jsonb) to postgres,service_role;
