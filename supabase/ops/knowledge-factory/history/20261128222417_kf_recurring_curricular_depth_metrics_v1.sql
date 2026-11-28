-- Catalog visibility rules aligned with current public curricular contains policies.
create or replace view facodi.kf_curricular_depth_rows_v1 with (security_invoker=true) as
with public_links as materialized (
 select learning_object_relations.parent_object_id,learning_object_relations.child_object_id
 from facodi.learning_object_relations where relation_type='contains' and ((((relation_type = 'contains'::text) AND (created_by_mechanism = 'verified_external_reading_curation'::text) AND ((metadata ->> 'review_status'::text) = 'approved'::text) AND ((metadata ->> 'review_scope'::text) = 'external_landing_page'::text) AND (EXISTS ( SELECT 1
   FROM facodi.learning_objects p
  WHERE ((p.id = learning_object_relations.parent_object_id) AND p.published AND (p.status = ANY (ARRAY['active'::text, 'published'::text])) AND (p.object_type = 'curricular_unit'::text)))) AND (EXISTS ( SELECT 1
   FROM facodi.learning_objects child
  WHERE ((child.id = learning_object_relations.child_object_id) AND child.published AND (child.status = ANY (ARRAY['active'::text, 'published'::text])) AND (child.object_type = 'external_resource'::text)))))) OR (((relation_type = 'contains'::text) AND ((created_by_mechanism = 'curricular_content_reuse_v1'::text) AND ((metadata ->> 'basis'::text) = ANY (ARRAY['same_institution_code_title'::text, 'reviewed_shared_curricular_topics'::text])) AND (EXISTS ( SELECT 1
   FROM (((((facodi.curricular_units tu
     JOIN facodi.courses tc ON ((tc.id = tu.course_id)))
     JOIN facodi.curricular_units du ON (((du.learning_object_id)::text = (learning_object_relations.metadata ->> 'donor_object_id'::text))))
     JOIN facodi.courses dc ON ((dc.id = du.course_id)))
     JOIN facodi.learning_objects tp ON ((tp.id = tu.learning_object_id)))
     JOIN facodi.learning_objects dp ON ((dp.id = du.learning_object_id)))
  WHERE ((tu.learning_object_id = learning_object_relations.parent_object_id) AND (du.id <> tu.id) AND (tu.code = (learning_object_relations.metadata ->> 'target_unit_code'::text)) AND (du.code = (learning_object_relations.metadata ->> 'donor_unit_code'::text)) AND (dc.slug = (learning_object_relations.metadata ->> 'donor_course'::text)) AND (lower(btrim(tu.title)) = lower(btrim(du.title))) AND (NULLIF(btrim(tc.institution), ''::text) IS NOT NULL) AND (tc.institution = dc.institution) AND (((learning_object_relations.metadata ->> 'basis'::text) = 'reviewed_shared_curricular_topics'::text) OR (tu.code = du.code)) AND tu.published AND du.published AND tc.published AND dc.published AND tp.published AND dp.published AND (tu.status = 'active'::text) AND (du.status = 'active'::text) AND (tc.status = 'active'::text) AND (dc.status = 'active'::text) AND (tp.status = 'active'::text) AND (dp.status = 'active'::text))))) AND (EXISTS ( SELECT 1
   FROM facodi.learning_objects child
  WHERE ((child.id = learning_object_relations.child_object_id) AND (child.object_type = ANY (ARRAY['playlist'::text, 'module'::text, 'document'::text, 'external_resource'::text])) AND child.published AND (child.status = 'active'::text)))))) OR (((relation_type = 'contains'::text) AND ((metadata ->> 'review_status'::text) = 'approved'::text) AND ((metadata ->> 'review_scope'::text) = 'playlist_item_editorial_approval'::text) AND (EXISTS ( SELECT 1
   FROM facodi.learning_objects p
  WHERE ((p.id = learning_object_relations.parent_object_id) AND (p.object_type = 'curricular_unit'::text) AND p.published AND (p.status = 'active'::text)))) AND (EXISTS ( SELECT 1
   FROM facodi.learning_objects c
  WHERE ((c.id = learning_object_relations.child_object_id) AND (c.object_type = 'video'::text) AND c.published AND (c.status = 'active'::text)))))) OR (((relation_type = 'contains'::text) AND (created_by_mechanism = 'kf_curation_release_v1'::text) AND ((metadata ->> 'review_status'::text) = 'approved'::text) AND ((metadata ->> 'review_scope'::text) = 'kf_curated_original_reference'::text) AND ((metadata ->> 'publication_scope'::text) = 'original_youtube_reference'::text) AND (COALESCE((metadata ->> 'kf_release_receipt_id'::text), ''::text) ~ '^[0-9a-f-]{36}$'::text) AND (EXISTS ( SELECT 1
   FROM ((facodi.learning_objects p
     JOIN facodi.curricular_units u ON ((u.learning_object_id = p.id)))
     JOIN facodi.courses c ON ((c.id = u.course_id)))
  WHERE ((p.id = learning_object_relations.parent_object_id) AND p.published AND (p.status = 'active'::text) AND (p.object_type = 'curricular_unit'::text) AND u.published AND (u.status = 'active'::text) AND c.published AND (c.status = 'active'::text)))) AND (EXISTS ( SELECT 1
   FROM facodi.learning_objects o
  WHERE ((o.id = learning_object_relations.child_object_id) AND o.published AND (o.status = 'active'::text) AND (o.object_type = 'video'::text) AND (o.source_url = ('https://www.youtube.com/watch?v='::text || o.source_id))))))) OR (((relation_type = 'contains'::text) AND ((created_by_mechanism = 'structured_catalog_import'::text) OR (((metadata ->> 'review_status'::text) = 'approved'::text) AND (((metadata ->> 'review_scope'::text) = 'title_and_channel_only'::text) OR (created_by_mechanism = 'existing_public_playlist_mapping'::text)))) AND (EXISTS ( SELECT 1
   FROM facodi.learning_objects p
  WHERE ((p.id = learning_object_relations.parent_object_id) AND (p.published = true) AND (p.status = ANY (ARRAY['active'::text, 'published'::text]))))) AND (EXISTS ( SELECT 1
   FROM facodi.learning_objects ch
  WHERE ((ch.id = learning_object_relations.child_object_id) AND (ch.published = true) AND (ch.status = ANY (ARRAY['active'::text, 'published'::text]))))))) OR (((relation_type = 'contains'::text) AND (created_by_mechanism = 'resource_suggestion_review'::text) AND ((metadata ->> 'review_status'::text) = 'approved'::text) AND (EXISTS ( SELECT 1
   FROM facodi.learning_objects p
  WHERE ((p.id = learning_object_relations.parent_object_id) AND (p.object_type = 'curricular_unit'::text) AND p.published AND (p.status = ANY (ARRAY['active'::text, 'published'::text]))))) AND (EXISTS ( SELECT 1
   FROM facodi.learning_objects ch
  WHERE ((ch.id = learning_object_relations.child_object_id) AND ch.published AND (ch.status = ANY (ARRAY['active'::text, 'published'::text]))))))))
), public_editorial as (
 select p.id from facodi.learning_objects p where p.object_type='playlist' and p.published and p.status='active' and p.metadata->>'playlist_type'='facodi_owned_editorial_sequence'
 and exists(select 1 from public_links r join facodi.learning_objects ch on ch.id=r.child_object_id where r.parent_object_id=p.id and ch.object_type='video' and ch.published and ch.status='active')
)
select u.id unit_id,u.learning_object_id,u.title unit_title,u.code unit_code,c.slug course_slug,c.title course_title,u.language,u.source_url,
 translate(lower(u.title),'áàâãéêíóôõúç','aaaaeeiooouc') ~ '(^|[^a-z])(estagio|projeto|projecto|dissertacao|tese|opcao|optativa|seminario|praticas profissionais)([^a-z]|$)' or lower(u.title) like 'outra (%' as modality_specific,
 count(distinct o.id) as materials,count(distinct o.id) filter(where o.object_type in ('playlist','video')) as av,
 count(distinct o.id) filter(where e.id is not null) as editorial,count(distinct o.id) filter(where o.object_type in ('module','document')) as structured
 from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects p on p.id=u.learning_object_id
 left join public_links r on r.parent_object_id=u.learning_object_id
 left join facodi.learning_objects o on o.id=r.child_object_id and o.published and o.status='active' and o.object_type in ('playlist','module','document','external_resource','video')
 left join public_editorial e on e.id=o.id
 where u.published and u.status='active' and c.published and c.status='active' and p.published and p.status='active'
 group by u.id,u.learning_object_id,u.title,u.code,c.slug,c.title,u.language,u.source_url;
revoke all on facodi.kf_curricular_depth_rows_v1 from public,anon,authenticated,service_role;
grant select on facodi.kf_curricular_depth_rows_v1 to postgres;
create or replace function facodi.kf_curricular_depth_metrics_v1() returns jsonb language sql stable security invoker set search_path='' as $$
with d as materialized (select * from facodi.kf_curricular_depth_rows_v1), priority as (select course_slug,count(*) as units from d where not modality_specific and materials=1 group by course_slug order by units desc,course_slug limit 10)
select jsonb_build_object('contract','curricular_depth_metrics.v1','scope','direct_catalog_relations_only','units',count(*),'with_materials',count(*) filter(where materials>0),'empty',count(*) filter(where materials=0),'single_material',count(*) filter(where materials=1),'no_av',count(*) filter(where materials>0 and av=0),'editorial',count(*) filter(where editorial>0),'editorial_structured',count(*) filter(where editorial>0 and structured>0),'five_or_more',count(*) filter(where materials>=5),'substantive_single',count(*) filter(where materials=1 and not modality_specific),'modality_with_guidance',count(*) filter(where modality_specific and structured>0),'priority_courses',coalesce((select jsonb_agg(to_jsonb(priority) order by units desc,course_slug) from priority),'[]'::jsonb)) from d;
$$;
revoke all on function facodi.kf_curricular_depth_metrics_v1() from public,anon,authenticated,service_role;
grant execute on function facodi.kf_curricular_depth_metrics_v1() to postgres;
CREATE OR REPLACE FUNCTION facodi.kf_demand_plan_v1()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
with live as materialized (
 select d.subject_id::text unit_id,t.unit_title title,t.course_slug,u.code unit_code,t.route,t.public_direct_relations direct_count,
 (select count(*) from facodi.kf_resource_candidates_v1 r where r.unit_id=t.unit_id and r.candidate_rank<=5) reuse_count
 from facodi.kf_production_demands d join facodi.kf_curricular_triage_v1 t on t.unit_id=d.subject_id and t.route=d.route
 join facodi.curricular_units u on u.id=t.unit_id and u.status='active'
 join facodi.courses c on c.id=u.course_id and c.status='active'
 where d.signal_type='curricular_gap' and d.resolved_at is null and d.last_seen_at>now()-interval '2 hours'
), eligible as (
 select to_jsonb(l)||jsonb_build_object('digest',encode(sha256(convert_to(to_jsonb(l)::text,'UTF8')),'hex')) item,route,reuse_count,direct_count,unit_id from live l
 where length(title) between 1 and 250 and title !~ '[<>]' and course_slug ~ '^[a-zA-Z0-9_-]{1,120}$' and unit_code ~ '^[a-zA-Z0-9_.-]{1,40}$'
 order by case when route='resource_discovery' then 0 when route='modality_review' then 1 else 2 end,reuse_count desc,direct_count asc,unit_id limit 200
)
select jsonb_build_object('contract','curricular_demand_plan.v1','curation_advisory',facodi.kf_curation_planning_v1(),'source_health',facodi.kf_youtube_source_health_v1(),'source_maintenance',coalesce((select jsonb_agg(to_jsonb(m) order by m.subject_id) from (select d.subject_id,d.evidence,d.first_seen_at,d.last_seen_at,encode(sha256(convert_to(d.subject_id::text||'|'||(d.evidence->>'youtube_id')||'|'||extract(epoch from d.first_seen_at)::text,'UTF8')),'hex') incident_key from facodi.kf_production_demands d where d.signal_type='source_health' and d.route='source_maintenance' and d.resolved_at is null and d.last_seen_at>now()-interval '2 hours' order by d.first_seen_at,d.subject_id limit 100)m),'[]'::jsonb),'source_recoveries',coalesce((select jsonb_agg(to_jsonb(m) order by m.subject_id) from (select d.subject_id,d.evidence->>'youtube_id' youtube_id,encode(sha256(convert_to(d.subject_id::text||'|'||(d.evidence->>'youtube_id')||'|'||extract(epoch from d.first_seen_at)::text,'UTF8')),'hex') incident_key,h.observed_at from facodi.kf_production_demands d join facodi.kf_youtube_source_scope_v1 v on v.learning_object_id=d.subject_id and v.youtube_id=d.evidence->>'youtube_id' join facodi.kf_youtube_source_health h on h.learning_object_id=v.learning_object_id and h.youtube_id=v.youtube_id where d.signal_type='source_health' and d.route='source_maintenance' and d.resolved_at is not null and d.resolved_at>now()-interval '30 days' and h.outcome='available' and h.http_status=200 and h.consecutive_unavailable_days=0 and h.observed_at>d.first_seen_at order by d.resolved_at desc,d.subject_id limit 100)m),'[]'::jsonb),'scope','catalog_observation_only','total',(select count(*) from live),
'feedback_review',(select count(*) from facodi.kf_production_demands where signal_type='learner_feedback' and resolved_at is null and last_seen_at>now()-interval '2 hours'),
'feedback_missions',facodi.kf_feedback_review_plan_v1(),
'curricular_reuse',facodi.kf_curricular_reuse_discovery_v1()-'items',
'curricular_reuse_review',facodi.kf_curricular_reuse_review_metrics_v1(),
'learning_usage',facodi.kf_learning_usage_metrics_v1(),
'curricular_depth',facodi.kf_curricular_depth_metrics_v1(),
'items',coalesce((select jsonb_agg(item order by case when route='resource_discovery' then 0 when route='modality_review' then 1 else 2 end,reuse_count desc,direct_count,unit_id) from eligible),'[]'::jsonb))
$function$
;

