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
 (decision<>'topic_review' or modality_specific or not both_summaries_detailed),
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
create or replace function facodi.kf_dispatch_curricular_reuse_review_v1()
returns jsonb language plpgsql security invoker set search_path='' as $$
declare k text; r extensions.http_response; b jsonb;
begin
 if not pg_try_advisory_xact_lock(391726,30) then return jsonb_build_object('reason','busy');end if;
 select decrypted_secret into k from vault.decrypted_secrets where name='facodi_suggestion_worker_secret';
 if k is null or length(k)<32 then raise exception 'Private review credential unavailable';end if;
 select * into r from extensions.http(('POST','https://wvkjainfwsyiyfcmbtid.supabase.co/functions/v1/facodi-suggestion-analysis',array[extensions.http_header('x-facodi-worker-secret',k)],'application/json','{"kf_curricular_reuse_review":true}')::extensions.http_request);
 if r.status not in (200,202) then raise exception 'Private reuse dispatch failed HTTP %',r.status;end if;
 b:=r.content::jsonb;
 if coalesce(b->>'reason','') not in ('claimed','completed','busy','running','daily_limit','empty') then raise exception 'Unexpected private reuse acknowledgment';end if;
 return jsonb_build_object('reason',b->>'reason','job_id',b->'job_id','http_status',r.status);
end $$;
revoke all on function facodi.kf_dispatch_curricular_reuse_review_v1() from public,anon,authenticated,service_role;
grant execute on function facodi.kf_dispatch_curricular_reuse_review_v1() to postgres;

