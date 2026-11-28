CREATE OR REPLACE FUNCTION facodi.kf_release_reviewed_curricular_reuse_v1(p_job uuid, p_note text, p_dry_run boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare j facodi.analysis_jobs%rowtype; s jsonb; m jsonb; u facodi.curricular_units%rowtype; d facodi.curricular_units%rowtype; c facodi.courses%rowtype; dc facodi.courses%rowtype; o facodi.learning_objects%rowtype; donor facodi.learning_object_relations%rowtype; existing facodi.learning_object_relations%rowtype; rid uuid; n integer; note text:=btrim(coalesce(p_note,'')); digest text;
begin
 if length(note) not between 80 and 2000 or p_dry_run is null then return jsonb_build_object('reason','invalid_review');end if;
 select * into j from facodi.analysis_jobs where id=p_job and request_source='kf_curricular_reuse_ai_v1' and job_type='match_video_to_curriculum' for update;
 if not found then return jsonb_build_object('reason','job_not_found');end if;
 if j.result_payload->'supplementary_release'->>'relation_id' is not null then
   select * into existing from facodi.learning_object_relations where id=(j.result_payload->'supplementary_release'->>'relation_id')::uuid and child_object_id=j.learning_object_id and metadata->>'review_job_id'=p_job::text;
   return jsonb_build_object('reason',case when found then 'already_applied' else 'released_relation_missing' end,'relation_id',existing.id);
 end if;
 s:=j.input_payload->'snapshot'; m:=j.result_payload->'assessment'->'matches'->0;
 if j.status<>'needs_review' or j.input_payload->>'contract' is distinct from 'curricular_reuse_ai.v1' or j.result_payload->>'scope' is distinct from 'catalog_metadata_advisory_only' or j.result_payload->>'outcome' is distinct from 'assessed' or j.result_payload->'publication_authorized' is distinct from 'false'::jsonb or j.result_payload->'full_content_reviewed' is distinct from 'false'::jsonb or j.result_payload->'assessment'->>'provider' not in ('gemini','openai') or jsonb_array_length(j.result_payload->'assessment'->'matches') is distinct from 1 or m->>'fit' is distinct from 'strong' or m->'grounded' is distinct from 'true'::jsonb or m->>'unit_id' is distinct from j.input_payload->>'unit_id' or s->>'unit_id' is distinct from m->>'unit_id' or s->>'resource_id' is distinct from j.learning_object_id::text or s->>'decision' is distinct from 'topic_review' or s->'modality_specific' is distinct from 'false'::jsonb or s->'both_summaries_detailed' is distinct from 'true'::jsonb then return jsonb_build_object('reason','assessment_not_eligible');end if;
 digest:=encode(sha256(convert_to((s-'existing_materials'-'evidence_digest'-'unit_rank')::text,'UTF8')),'hex');
 if digest is distinct from j.input_payload->>'evidence_digest' or digest is distinct from s->>'evidence_digest' then return jsonb_build_object('reason','evidence_digest_mismatch');end if;
 select * into u from facodi.curricular_units where id=(s->>'unit_id')::uuid for update;
 select * into d from facodi.curricular_units where id=(s->>'donor_unit_id')::uuid;
 select * into c from facodi.courses where id=u.course_id;
 select * into dc from facodi.courses where id=d.course_id;
 select * into o from facodi.learning_objects where id=j.learning_object_id;
 select * into donor from facodi.learning_object_relations where parent_object_id=d.learning_object_id and child_object_id=o.id and relation_type='contains';
 if not coalesce(u.id<>d.id and u.published and d.published and c.published and dc.published and o.published and u.status='active' and d.status='active' and c.status='active' and dc.status='active' and o.status='active' and c.institution=dc.institution and nullif(btrim(c.institution),'') is not null and lower(btrim(u.title))=lower(btrim(d.title)) and u.title=s->>'unit_title' and u.code=s->>'unit_code' and d.code=s->>'donor_code' and c.slug=s->>'course_slug' and dc.slug=s->>'donor_course' and left(u.summary,1600)=s->>'target_summary' and left(d.summary,1600)=s->>'donor_summary' and o.title=s->>'resource_title' and left(o.description,1000)=s->>'resource_description' and o.object_type=s->>'object_type' and o.source_url is not distinct from s->>'resource_url' and donor.metadata->>'review_status'='approved' and donor.metadata->>'review_scope' in ('title_and_channel_only','uc_programme_topic_match','external_landing_page','facodi_original_or_structured_curriculum') and nullif(o.metadata->>'canonical_playlist_slug','') is null,false) then return jsonb_build_object('reason','scope_changed');end if;
 if (select count(*) from facodi.learning_objects where id in (u.learning_object_id,d.learning_object_id) and published and status='active')<>2 then return jsonb_build_object('reason','parent_unavailable');end if;
 if o.object_type='external_resource' then
 if donor.created_by_mechanism is distinct from 'verified_external_reading_curation' or donor.metadata->>'review_scope' is distinct from 'external_landing_page' or not coalesce(o.source_url~'^https://[A-Za-z0-9.-]+/[^[:space:]<>"]+$',false) then return jsonb_build_object('reason','external_source_not_eligible');end if;
 if exists(select 1 from facodi.learning_object_relations r join facodi.learning_objects x on x.id=r.child_object_id where r.parent_object_id=u.learning_object_id and r.relation_type='contains' and x.id<>o.id and x.object_type='external_resource' and x.published and x.status='active' and rtrim(x.source_url,'/')=rtrim(o.source_url,'/')) then return jsonb_build_object('reason','duplicate_source');end if;
 n:=0;
 elsif o.object_type in ('document','module') then
 if donor.created_by_mechanism is distinct from 'structured_catalog_import' or donor.metadata->>'review_scope' is distinct from 'facodi_original_or_structured_curriculum' or not coalesce((o.object_type='document' and o.metadata->>'study_guide_type'='facodi_original_editorial' and o.metadata->'official_ualg_material'='false'::jsonb) or (o.object_type='module' and o.metadata->'original_editorial_content'='true'::jsonb and o.metadata->'official_ualg_teaching_material'='false'::jsonb),false) then return jsonb_build_object('reason','original_material_not_eligible');end if;
 n:=0;
 elsif o.object_type='playlist' and o.metadata->>'playlist_type'='facodi_owned_editorial_sequence' then
 select count(*) into n from facodi.learning_object_relations r where r.parent_object_id=o.id and r.relation_type='contains';
 if n=0 or exists(select 1 from facodi.learning_object_relations r left join facodi.learning_objects ch on ch.id=r.child_object_id where r.parent_object_id=o.id and r.relation_type='contains' and not coalesce(ch.published and ch.status='active' and ch.object_type='video' and ch.source_url~'^https://www[.]youtube[.]com/watch[?]v=[A-Za-z0-9_-]{11}$',false)) then return jsonb_build_object('reason','members_not_eligible');end if;
 else return jsonb_build_object('reason','scope_not_supported');end if;
 if exists(select 1 from facodi.learning_object_relations r where r.parent_object_id=u.learning_object_id and r.child_object_id=o.id and r.relation_type='contains') then return jsonb_build_object('reason','already_linked');end if;
 if p_dry_run then return jsonb_build_object('reason','eligible','members',n,'unit_id',u.id,'resource_id',o.id);end if;
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata)
 values(u.learning_object_id,o.id,'contains',coalesce((select max(r.position) from facodi.learning_object_relations r where r.parent_object_id=u.learning_object_id and r.relation_type='contains'),0)+1,'curricular_content_reuse_v1',
 jsonb_build_object('basis','reviewed_shared_curricular_topics','batch','kf_reviewed_reuse_v1','donor_course',dc.slug,'donor_object_id',d.learning_object_id,'donor_unit_code',d.code,'target_unit_code',u.code,'reuse_scope','supplementary_catalog_topic_match','reuse_note',note,'review_job_id',j.id,'evidence_digest',digest,'full_playback_reviewed',false,'official_uc_material',false))
 on conflict(parent_object_id,child_object_id,relation_type) do nothing returning id into rid;
 if rid is null then return jsonb_build_object('reason','already_linked');end if;
 update facodi.analysis_jobs set result_payload=result_payload||jsonb_build_object('supplementary_release',jsonb_build_object('relation_id',rid,'scope','supplementary_catalog_topic_match','decision_source','delegated_catalog_review','note',note,'released_at',now(),'full_content_reviewed',false)) where id=j.id;
 return jsonb_build_object('reason','applied','relation_id',rid,'members',n,'unit_id',u.id,'resource_id',o.id);
end $function$
;
CREATE OR REPLACE FUNCTION facodi.kf_release_confirmed_curricular_reuse_v1(p_job uuid, p_dry_run boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare j facodi.analysis_jobs%rowtype; a jsonb; b jsonb; s jsonb; m jsonb; k jsonb; result jsonb; note text; evidence text;
begin
 select * into j from facodi.analysis_jobs where id=p_job and request_source='kf_curricular_reuse_ai_v1' and job_type='match_video_to_curriculum' for update;
 if not found then return jsonb_build_object('reason','job_not_found');end if;
 a:=j.result_payload->'assessment'; b:=a->'confirmation'; s:=j.input_payload->'snapshot'; m:=a->'matches'->0; k:=b->'matches'->0;
 if not coalesce(j.status='needs_review' and a->>'provider' in ('gemini','openai') and b->>'provider' in ('gemini','openai') and a->>'provider'<>b->>'provider'
 and length(coalesce(b->>'model','')) between 1 and 150 and b->>'error' is null
 and jsonb_typeof(a->'matches')='array' and jsonb_typeof(b->'matches')='array' and jsonb_array_length(a->'matches')=1 and jsonb_array_length(b->'matches')=1
 and m->>'fit'='strong' and k->>'fit'='strong' and m->'grounded'='true'::jsonb and k->'grounded'='true'::jsonb
 and m->>'unit_id'=j.input_payload->>'unit_id' and k->>'unit_id'=m->>'unit_id'
 and ((s->>'object_type'='playlist' and s->>'resource_url' is null) or (s->>'object_type'='external_resource' and s->>'resource_url'~'^https://[A-Za-z0-9.-]+/[^[:space:]<>"]+$')),false) then return jsonb_build_object('reason','independent_confirmation_required');end if;
 evidence:=lower(coalesce(s->>'resource_title','')||' '||coalesce(s->>'resource_description',''));
 if length(btrim(coalesce(m->>'quote',''))) not between 4 and 120 or length(btrim(coalesce(k->>'quote',''))) not between 4 and 120 or position(lower(btrim(m->>'quote')) in evidence)=0 or position(lower(btrim(k->>'quote')) in evidence)=0 then return jsonb_build_object('reason','quote_not_grounded');end if;
 if exists(select 1 from facodi.learning_object_relations r join facodi.kf_youtube_source_health h on h.learning_object_id=r.child_object_id where r.parent_object_id=j.learning_object_id and r.relation_type='contains' and h.consecutive_unavailable_days>=2) then return jsonb_build_object('reason','source_incident');end if;
 note:='Correspondência temática complementar confirmada por dois fornecedores distintos ('||(a->>'provider')||' e '||(b->>'provider')||') com citações dos metadados existentes. Não representa revisão integral, equivalência curricular ou homologação institucional.';
 result:=facodi.kf_release_reviewed_curricular_reuse_v1(p_job,note,p_dry_run);
 if not p_dry_run and result->>'reason'='applied' then
 update facodi.analysis_jobs set result_payload=jsonb_set(result_payload,'{supplementary_release,decision_source}','"cross_provider_catalog_review"'::jsonb) where id=p_job;
 update facodi.learning_object_relations set metadata=metadata||jsonb_build_object('decision_source','cross_provider_catalog_review','review_providers',jsonb_build_array(a->>'provider',b->>'provider')) where id=(result->>'relation_id')::uuid;
 end if;
 return result;
end $function$
;
CREATE OR REPLACE FUNCTION facodi.kf_claim_curricular_reuse_review_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare item jsonb; token uuid:=gen_random_uuid(); job uuid; candidate jsonb; prior facodi.analysis_jobs%rowtype; confirmation_allowed boolean;
begin
 if not pg_try_advisory_xact_lock(391726,29) then return jsonb_build_object('reason','busy');end if;
 update facodi.analysis_jobs set status='failed',error_code='lease_expired',lease_token=null,lease_expires_at=null,completed_at=now()
 where request_source='kf_curricular_reuse_ai_v1' and status='running' and lease_expires_at<=now();
 if exists(select 1 from facodi.analysis_jobs where request_source='kf_curricular_reuse_ai_v1' and status='running') then return jsonb_build_object('reason','running');end if;
 -- A single explicitly acknowledged restored quota may resume an existing confirmation, not start a fourth primary.
 if (select count(*) from facodi.analysis_jobs where request_source='kf_curricular_reuse_ai_v1' and created_at>=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC')>=6 and not exists(select 1 from facodi.analysis_jobs j where j.request_source='kf_curricular_reuse_ai_v1' and j.status='needs_review' and j.result_payload->'quota_restoration'->>'day'=to_char(now() at time zone 'UTC','YYYY-MM-DD') and j.result_payload->'assessment'->'confirmation'->>'error'='ai_quota' and not exists(select 1 from facodi.analysis_jobs x where x.input_payload->>'prior_assessment_job_id'=j.id::text)) then return jsonb_build_object('reason','daily_limit');end if;
 confirmation_allowed:=not exists(select 1 from facodi.analysis_jobs j where j.request_source='kf_curricular_reuse_ai_v1' and j.result_payload->'assessment'->'confirmation'->>'error'='ai_quota' and coalesce(j.result_payload->'quota_restoration'->>'day','')<>to_char(now() at time zone 'UTC','YYYY-MM-DD') and j.completed_at>now()-interval '24 hours');
 if confirmation_allowed then
 select j.* into prior from facodi.analysis_jobs j
 join facodi.curricular_units u on u.id::text=j.input_payload->>'unit_id'
 join facodi.curricular_units d on d.id::text=j.input_payload->'snapshot'->>'donor_unit_id'
 join facodi.learning_objects o on o.id=j.learning_object_id
 join facodi.courses c on c.id=u.course_id join facodi.courses dc on dc.id=d.course_id
 where j.request_source='kf_curricular_reuse_ai_v1' and j.status='needs_review'
 and j.result_payload->'supplementary_release' is null
 and (j.result_payload->'assessment'->'confirmation'->>'error'='ai_quota' or j.result_payload->'assessment'->'confirmation_deferred'='true')
 and (j.completed_at<=now()-interval '24 hours' or j.result_payload->'quota_restoration'->>'day'=to_char(now() at time zone 'UTC','YYYY-MM-DD'))
 and j.result_payload->'assessment'->>'provider' in ('gemini','openai')
 and j.result_payload->'assessment'->'matches'->0->>'fit'='strong'
 and j.result_payload->'assessment'->'matches'->0->'grounded'='true'::jsonb
 and j.result_payload->'assessment'->'matches'->0->>'unit_id'=u.id::text
 and ((o.object_type='playlist' and o.metadata->>'playlist_type'='facodi_owned_editorial_sequence' and o.source_url is null) or (o.object_type='external_resource' and o.source_url~'^https://[A-Za-z0-9.-]+/[^[:space:]<>"]+$' and o.source_url=j.input_payload->'snapshot'->>'resource_url'))
 and u.published and d.published and c.published and dc.published and o.published
 and u.status='active' and d.status='active' and c.status='active' and dc.status='active' and o.status='active'
 and c.institution=dc.institution and lower(btrim(u.title))=lower(btrim(d.title))
 and u.code=j.input_payload->'snapshot'->>'unit_code' and d.code=j.input_payload->'snapshot'->>'donor_code'
 and c.slug=j.input_payload->'snapshot'->>'course_slug' and dc.slug=j.input_payload->'snapshot'->>'donor_course'
 and left(u.summary,1600)=j.input_payload->'snapshot'->>'target_summary' and left(d.summary,1600)=j.input_payload->'snapshot'->>'donor_summary'
 and o.title=j.input_payload->'snapshot'->>'resource_title' and left(o.description,1000)=j.input_payload->'snapshot'->>'resource_description'
 and exists(select 1 from facodi.learning_object_relations r where r.parent_object_id=d.learning_object_id and r.child_object_id=o.id and r.relation_type='contains' and r.metadata->>'review_status'='approved')
 and not exists(select 1 from facodi.learning_object_relations r where r.parent_object_id=u.learning_object_id and r.child_object_id=o.id and r.relation_type='contains')
 and (select count(*) from facodi.analysis_jobs x where x.request_source=j.request_source and x.learning_object_id=j.learning_object_id and x.input_payload->>'unit_id'=u.id::text and x.input_payload->>'evidence_digest'=j.input_payload->>'evidence_digest')=1
 order by j.completed_at,j.id limit 1;
 if found then item:=prior.input_payload->'snapshot';end if;
 end if;
 if item is null then
 if (select count(*) from facodi.analysis_jobs where request_source='kf_curricular_reuse_ai_v1' and created_at>=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC')>=6 then return jsonb_build_object('reason','daily_limit');end if;
 select x into item from jsonb_array_elements(facodi.kf_curricular_reuse_discovery_v1()->'items') with ordinality as a(x,ord)
 where x->>'decision'='topic_review' and x->>'both_summaries_detailed'='true' and x->>'modality_specific'='false'
 and not exists(select 1 from facodi.analysis_jobs j where j.request_source='kf_curricular_reuse_ai_v1' and j.learning_object_id::text=x->>'resource_id' and j.input_payload->>'unit_id'=x->>'unit_id' and j.input_payload->>'evidence_digest'=x->>'evidence_digest' and (j.status in ('needs_review','succeeded','running') or j.created_at>=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC'))
 and (select count(*) from facodi.analysis_jobs j where j.request_source='kf_curricular_reuse_ai_v1' and j.learning_object_id::text=x->>'resource_id' and j.input_payload->>'unit_id'=x->>'unit_id' and j.input_payload->>'evidence_digest'=x->>'evidence_digest')<2
 order by case when (select count(*) from facodi.analysis_jobs where request_source='kf_curricular_reuse_ai_v1' and created_at>=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC')%2=0 then not (x->>'object_type'='external_resource' and x->>'resource_url'~'^https://') else not (x->>'object_type'='playlist' and x->>'resource_url' is null) end, ord limit 1;
 end if;
 if item is null then return jsonb_build_object('reason','empty');end if;
 select jsonb_build_object('id',u.id,'code',u.code,'title',u.title,'summary',left(u.summary,1600),'slug',u.code,'course_code',c.code,'course_slug',c.slug,'course_title',c.title) into candidate from facodi.curricular_units u join facodi.courses c on c.id=u.course_id where u.id=(item->>'unit_id')::uuid;
 insert into facodi.analysis_jobs(learning_object_id,input_url,job_type,status,current_step,request_source,attempts,input_payload,started_at,lease_token,lease_expires_at)
 values((item->>'resource_id')::uuid,item->>'resource_url','match_video_to_curriculum','running','catalog_topic_review','kf_curricular_reuse_ai_v1',1,jsonb_build_object('contract','curricular_reuse_ai.v1','unit_id',item->>'unit_id','evidence_digest',item->>'evidence_digest','snapshot',item,'prior_assessment_job_id',prior.id),now(),token,now()+interval '5 minutes') returning id into job;
 return jsonb_build_object('reason','claimed','job_id',job,'lease_token',token,'item',item,'candidate',candidate,'confirmation_allowed',confirmation_allowed,'prior_assessment_job_id',prior.id,'prior_assessment',prior.result_payload->'assessment');
end $function$
;
CREATE OR REPLACE FUNCTION facodi.kf_curricular_reuse_review_metrics_v1()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
with jobs as (
 select id,status,created_at,result_payload,input_payload,learning_object_id from facodi.analysis_jobs where request_source='kf_curricular_reuse_ai_v1'
), assessed as (
 select distinct on (learning_object_id,input_payload->>'unit_id',input_payload->>'evidence_digest') * from jobs where status='needs_review' and result_payload->>'scope'='catalog_metadata_advisory_only' and result_payload->>'outcome'='assessed' order by learning_object_id,input_payload->>'unit_id',input_payload->>'evidence_digest',(result_payload->'supplementary_release' is not null) desc,created_at desc,id
)
select jsonb_build_object('contract','curricular_reuse_review_metrics.v1','scope','advisory_only',
 'attempts_today',(select count(*) from jobs where input_payload->>'prior_assessment_job_id' is null and created_at>=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC'),
 'confirmation_recoveries_today',(select count(*) from jobs where input_payload->>'prior_assessment_job_id' is not null and created_at>=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC'),
 'daily_limit',6,'running',(select count(*) from jobs where status='running'),
 'failed',(select count(*) from jobs where status='failed'),
 'assessed',(select count(*) from assessed),
 'cross_provider_agreement',(select count(*) from assessed where result_payload->'assessment'->>'provider' in ('gemini','openai') and result_payload->'assessment'->'confirmation'->>'provider' in ('gemini','openai') and result_payload->'assessment'->>'provider'<>result_payload->'assessment'->'confirmation'->>'provider' and result_payload->'assessment'->'confirmation'->>'error' is null and exists(select 1 from jsonb_array_elements(result_payload->'assessment'->'matches') m join jsonb_array_elements(result_payload->'assessment'->'confirmation'->'matches') n on n->>'unit_id'=m->>'unit_id' where m->>'fit'='strong' and n->>'fit'='strong' and m->'grounded'='true'::jsonb and n->'grounded'='true'::jsonb)),
 'automatically_released',(select count(*) from assessed a where a.result_payload->'supplementary_release'->>'decision_source'='cross_provider_catalog_review' and exists(select 1 from facodi.learning_object_relations r where r.id::text=a.result_payload->'supplementary_release'->>'relation_id' and r.metadata->>'decision_source'='cross_provider_catalog_review')),
 'released',(select count(*) from assessed a where exists(select 1 from facodi.learning_object_relations r where r.id::text=a.result_payload->'supplementary_release'->>'relation_id' and r.created_by_mechanism='curricular_content_reuse_v1' and r.metadata->>'reuse_scope'='supplementary_catalog_topic_match')),
 'strong_grounded',(select count(*) from assessed where exists(select 1 from jsonb_array_elements(result_payload->'assessment'->'matches') m where m->>'fit'='strong' and m->'grounded'='true'::jsonb)),
 'partial_or_unmatched',(select count(*) from assessed where not exists(select 1 from jsonb_array_elements(result_payload->'assessment'->'matches') m where m->>'fit'='strong' and m->'grounded'='true'::jsonb))
);
$function$
;

