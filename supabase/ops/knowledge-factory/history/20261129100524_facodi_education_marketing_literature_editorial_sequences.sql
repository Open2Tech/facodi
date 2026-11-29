-- Reuse exact published references in two supplemental editorial sequences.
do $batch$
declare v record; item record; target uuid; seq uuid; obj uuid; n integer;
begin
 for v in select * from (values
('ciencias-educacao-formacao','14481024','facodi-gestao-educativa-concepcoes-indicadores-inovacao','Gestão educativa — conceções, indicadores e inovação','Três aulas UNIVESP sobre conceções de gestão, avaliação e inovação. Perspetiva brasileira complementar ao estudo da organização educativa em Portugal; não substitui o enquadramento nacional.','pt-BR',array['dBEPCGmQfso','kE_R7Qq1BJM','ZJeKESoHMow'],array['Gestão educativa','Avaliação','Inovação']),
('marketing','14161160','facodi-eventos-congressos-planeamento','Eventos e congressos — introdução e planeamento','Introdução ao ciclo de organização de eventos e webinar da Câmara de Comércio e Indústria Portuguesa sobre planeamento estratégico. Referências profissionais complementares em português, sem recomendação de serviços.','pt',array['84-Ls59CKxo','pTa8UOEBXx4'],array['Eventos','Congressos','Planeamento']),
('marketing','14161242','facodi-golfe-destino-sustentabilidade','Turismo de golfe — destino e sustentabilidade','Dois casos históricos de promoção turística do Algarve e eficiência hídrica nos campos de golfe. Materiais institucionais; não representam indicadores atuais.','pt-PT',array['V88XkUZXxp8','0iN2q74FaK0'],array['Golfe','Turismo','Sustentabilidade']),
('ufes-letras-ingles','LET13971','facodi-literaturas-lusofonas-diversidade','Literaturas de língua portuguesa — diversidade e perspetivas','Aula UNIVESP sobre literatura e relações étnico-raciais e palestra UFF sobre literaturas africanas de língua portuguesa. Referências complementares, sem equivalência integral ao programa oficial.','pt-BR',array['OsSB3FfT390','PUSHfL3SXCM'],array['Literatura','Lusofonia','Diversidade']),
('ufes-letras-ingles','LET13974','facodi-literatura-capixaba-identidade-autoras','Literatura capixaba — identidade e autoras','Dois materiais culturais sobre identidade literária regional e produção de escritoras do Espírito Santo. Seleção introdutória complementar ao programa da UFES.','pt-BR',array['BpSt8is0qc0','E96v4fBVLMQ'],array['Literatura capixaba','Espírito Santo'])
 ) as x(course_slug,code,slug,title,description,lang,ids,keywords) loop
 select u.learning_object_id into strict target from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects p on p.id=u.learning_object_id where c.slug=v.course_slug and u.code=v.code and u.published and u.status='active' and c.published and c.status='active' and p.published and p.status='active';
 perform pg_advisory_xact_lock(hashtext(v.slug));
 select id into seq from facodi.learning_objects where slug=v.slug;
 if seq is not null then
  if exists(select 1 from facodi.learning_objects where id=seq and object_type='playlist' and published and status='active' and metadata->>'curation_batch'='kf_editorial_depth_20261129_1004')
    and exists(select 1 from facodi.learning_object_relations where parent_object_id=target and child_object_id=seq and relation_type='contains' and metadata->>'review_status'='approved')
    and (select array_agg(o.source_id order by r.position) from facodi.learning_object_relations r join facodi.learning_objects o on o.id=r.child_object_id where r.parent_object_id=seq and r.relation_type='contains')=v.ids then continue;end if;
  raise exception 'Existing sequence differs: %',v.slug;
 end if;
 insert into facodi.learning_objects(object_type,title,slug,description,language,status,published,source_type,keywords,metadata)
 values('playlist',v.title,v.slug,v.description,v.lang,'active',true,'manual',v.keywords,jsonb_build_object('playlist_type','facodi_owned_editorial_sequence','video_count',cardinality(v.ids),'review_status','metadata_curated_pending_pedagogical_review','curation_batch','kf_editorial_depth_20261129_1004','metadata_review_only',true,'full_video_review_completed',false,'video_playback_verified',false,'academic_approval_claimed',false,'teacher_approved',false,'copyright_rehosting_allowed',false,'is_youtube_native_playlist',false)) returning id into seq;
 n:=0;
 for item in select * from unnest(v.ids) with ordinality x(vid,pos) loop
  select o.id into strict obj from facodi.learning_objects o where o.object_type='video' and o.source_id=item.vid and o.source_type='youtube' and o.published and o.status='active' and (o.language=v.lang or (v.lang='pt' and o.language in ('pt','pt-PT','pt-BR'))) and o.source_url='https://www.youtube.com/watch?v='||item.vid and exists(select 1 from facodi.learning_object_relations r where r.parent_object_id=target and r.child_object_id=o.id and r.relation_type='contains' and r.metadata->>'review_status'='approved' and r.metadata->>'review_scope'='title_and_channel_only') and not exists(select 1 from facodi.kf_youtube_source_health h where h.learning_object_id=o.id and h.consecutive_unavailable_days>=2);
  insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(seq,obj,'contains',item.pos::integer,'metadata_based_educational_curation',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','curation_batch','kf_editorial_depth_20261129_1004','full_video_reviewed',false,'editorial_approval_only',true));
  n:=n+1;
 end loop;
 if n<>cardinality(v.ids) then raise exception 'Unexpected sequence size';end if;
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(target,seq,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=target and relation_type='contains'),0)+1,'structured_catalog_import',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','correspondence','topic_level_not_official_syllabus','curation_batch','kf_editorial_depth_20261129_1004','teacher_approved',false,'institutional_approval',false));
 end loop;
end $batch$;
