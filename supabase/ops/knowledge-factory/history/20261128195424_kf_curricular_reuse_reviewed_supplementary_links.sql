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
 select candidates.*,row_number() over(partition by unit_id order by
 (decision='duplicate_source'),(basis='same_code_title') desc,both_summaries_detailed desc,
 (object_type='playlist') desc,resource_title,resource_id) as unit_rank
 from candidates
), sample as (
 select * from ranked order by (decision='duplicate_source'),(basis='same_code_title') desc,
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
-- Catalog evidence review of three supplementary references, not institutional accreditation.
do $reuse$ declare n integer; begin
 with selected(target,donor,resource,note) as (values
 ('776d97e5-1056-9c80-5403-64d7dcb745d2'::uuid,'fb702b28-2f80-82c0-4c49-c2fbd4126786'::uuid,'57075c2f-b4ea-0026-db2a-495f031f66cf'::uuid,'Ambos os resumos incluem o modelo de crescimento de Solow; playlist aborda Solow, regra de ouro e Cobb-Douglas. Apoio complementar, não revisão integral dos vídeos.'),
 ('a442c081-37ad-9581-7c76-c85ce68e77e8','9693d833-4061-90af-2a7b-ef8b4f0b404c','a01d916d-7deb-430c-9c00-fb4ac4f49023','Ambos os resumos incluem normalização contabilística SNC; referência para a página original da CNC, consultar normativo vigente.'),
 ('2f9413ac-2f58-ce06-915f-0f2dbdfdb3ec','51b9c16e-2fa4-d152-84f3-812d450d7500','e8355cf0-4024-4bf6-1d79-c23c55214796','Escrita digital e para audiência; masterclasses de UX Writing abordam tom, voz, linguagem simples e acessibilidade. Apoio complementar, não revisão integral dos vídeos.')
 ), eligible as (
 select tu.learning_object_id parent, o.id child, tu.code target_code, du.code donor_code, du.learning_object_id donor_object, dc.slug donor_course,s.note
 from selected s join facodi.curricular_units tu on tu.id=s.target join facodi.curricular_units du on du.id=s.donor
 join facodi.courses tc on tc.id=tu.course_id join facodi.courses dc on dc.id=du.course_id
 join facodi.learning_objects tp on tp.id=tu.learning_object_id join facodi.learning_objects dp on dp.id=du.learning_object_id
 join facodi.learning_objects o on o.id=s.resource join facodi.learning_object_relations r on r.parent_object_id=du.learning_object_id and r.child_object_id=o.id and r.relation_type='contains'
 where tu.id<>du.id and tc.institution=dc.institution and nullif(btrim(tc.institution),'') is not null and lower(btrim(tu.title))=lower(btrim(du.title))
 and tu.published and du.published and tc.published and dc.published and tp.published and dp.published and o.published
 and tu.status='active' and du.status='active' and tc.status='active' and dc.status='active' and tp.status='active' and dp.status='active' and o.status='active'
 and o.object_type in ('playlist','external_resource') and o.source_url~'^https://' and r.metadata->>'review_status'='approved'
 and r.metadata->>'review_scope' in ('uc_programme_topic_match','external_landing_page')
 and not exists(select 1 from facodi.learning_object_relations x join facodi.learning_objects xo on xo.id=x.child_object_id where x.parent_object_id=tu.learning_object_id and x.relation_type='contains' and xo.id<>o.id and xo.published and xo.status='active' and xo.object_type=o.object_type and rtrim(xo.source_url,'/')=rtrim(o.source_url,'/'))
 ), inserted as (
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata)
 select e.parent,e.child,'contains',coalesce((select max(r.position) from facodi.learning_object_relations r where r.parent_object_id=e.parent and r.relation_type='contains'),0)+1,'curricular_content_reuse_v1',
 jsonb_build_object('basis','reviewed_shared_curricular_topics','batch','curricular_reuse_20261128_reviewed','donor_course',e.donor_course,'donor_object_id',e.donor_object,'donor_unit_code',e.donor_code,'target_unit_code',e.target_code,'reuse_scope','supplementary_catalog_topic_match','reuse_note',e.note,'full_playback_reviewed',false,'official_uc_material',false)
 from eligible e on conflict(parent_object_id,child_object_id,relation_type) do nothing returning 1
 ) select count(*) into n from inserted;
 if n<>3 then raise exception 'Expected exactly 3 new reviewed reuse links, got %',n;end if;
end $reuse$;

