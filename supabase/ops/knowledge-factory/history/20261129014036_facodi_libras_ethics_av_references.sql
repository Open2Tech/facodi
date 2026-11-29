-- Original complementary references, with explicit metadata-only evidence.
do $batch$
declare v record; target uuid; obj uuid; response extensions.http_response; evidence jsonb; linked integer:=0;
begin
 for v in select * from (values
 ('ufes-letras-ingles','LCE13698','bRxmxwqovwo','#1 AULA: introdução | Curso Básico de Libras com Léo Viturinno','Léo Viturinno','Libras','Introdução à história das línguas de sinais, ao caráter linguístico da Libras e à terminologia relativa à comunidade surda. O produtor indica que a aula é sinalizada e dispõe de legendas, parcialmente em alguns momentos. Complementa os fundamentos da UC, sem substituir a aprendizagem prática.','Libras'),
 ('economia','14401090','e74SgCwFtBU','Introdução à Engenharia de Produção - Responsabilidade social, sustentabilidade e ética...','UNIVESP','pt-BR','Aula universitária que relaciona ética e responsabilidade social com impactos ambientais, sociais e económicos das decisões de produção e logística. Caso de aplicação complementar à ética organizacional e responsabilidade perante stakeholders.','responsabilidade social')
 ) as x(course,code,vid,title,author,lang,rationale,topic) loop
 select u.learning_object_id into strict target from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects p on p.id=u.learning_object_id
 where c.slug=v.course and u.code=v.code and u.published and u.status='active' and c.published and c.status='active' and p.published and p.status='active';
 perform pg_advisory_xact_lock(hashtext(v.vid));
 if exists(select 1 from facodi.learning_objects where source_id=v.vid or source_url='https://www.youtube.com/watch?v='||v.vid) or exists(select 1 from facodi.youtube_videos where youtube_video_id=v.vid) then raise exception 'Existing canonical identity; reconcile rather than duplicate'; end if;
 select * into response from extensions.http_get('https://www.youtube.com/oembed?url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D'||v.vid||'&format=json');
 if response.status<>200 or response.content::jsonb->>'title' is distinct from v.title or response.content::jsonb->>'author_name' is distinct from v.author then raise exception 'Source identity not verified'; end if;
 evidence:=jsonb_build_object('title',v.title,'author',v.author,'method','youtube_oembed','status',200,'checked_at',now());
 insert into facodi.learning_objects(object_type,title,slug,description,language,status,published,source_type,source_id,source_url,keywords,metadata)
 values('video',v.title,'youtube-'||lower(v.vid),v.rationale,case when v.lang='Libras' then 'pt-BR' else v.lang end,'active',true,'youtube',v.vid,'https://www.youtube.com/watch?v='||v.vid,array[v.topic],jsonb_build_object('channel',v.author,'source_evidence',evidence,'primary_language',v.lang,'publication_basis','user_authorized_metadata_based_public_reference','publication_scope','original_youtube_reference','curation_batch','kf_libras_ethics_20261129','full_video_reviewed',false,'metadata_review_only',true,'video_playback_verified',false,'academic_approval_claimed',false,'youtube_platform_policy',jsonb_build_object('use','youtube_watch_or_original_embed_when_enabled','license_verified',false,'rehosting_allowed',false))) returning id into obj;
 insert into facodi.youtube_videos(learning_object_id,youtube_video_id,canonical_url,title,channel_title,language,status,metadata)
 values(obj,v.vid,'https://www.youtube.com/watch?v='||v.vid,v.title,v.author,case when v.lang='Libras' then 'pt-BR' else v.lang end,'published',jsonb_build_object('source_evidence',evidence,'primary_language',v.lang,'metadata_review_only',true,'full_video_reviewed',false,'video_playback_verified',false));
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata)
 values(target,obj,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=target and relation_type='contains'),0)+1,'metadata_based_educational_curation',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','source_metadata_verified','youtube_oembed','match_rationale',v.rationale,'full_video_reviewed',false,'curation_batch','kf_libras_ethics_20261129','source_evidence_url','https://www.youtube.com/watch?v='||v.vid));
 linked:=linked+1;
 end loop;
 if linked<>2 then raise exception 'Expected two relations'; end if;
end $batch$;