-- Original video references; metadata review only.
do $batch$
declare v record; target uuid; obj uuid; response extensions.http_response; evidence jsonb; n integer:=0;
begin
 for v in select * from (values ('biologia','14131177','a-cBEYWy5Dc','Zoologia dos Vertebrados – Aula 23 – Comportamento animal e interações ecológicas','UNIVESP','pt-BR','Aula universitária de zoologia sobre comportamento animal e interações ecológicas, complementar aos fundamentos de etologia.','comportamento animal'),
('biologia','14131177','28gVFQ_3Gs0','Métodos de Estudo do Comportamento Animal: com Kleber Del Claro','Comportamento Animal com Kleber Del Claro','pt-BR','Introdução aos métodos de estudo do comportamento animal, como apoio conceptual à observação e interpretação etológica.','métodos em etologia'),
('biologia','14131177','b0Z-tnZkeE4','Desvendando as Bases Genéticas do Comportamento Animal | Café Zoológico 13/09/2018','GEZ UFJF','pt-BR','Palestra do Grupo de Estudos em Zoologia da UFJF sobre bases genéticas do comportamento animal, como complemento aos fatores evolutivos e biológicos.','genética do comportamento'),
('biologia','14131112','GPJ0d-qD7KQ','Minicurso: Insetos - Características gerais e principais Ordens','Bio10 Digital Cursos','pt-BR','Minicurso sobre características gerais e principais ordens dos insetos. Apoio introdutório à diversidade e classificação, sem substituir identificação laboratorial ou trabalho de campo.','diversidade de insetos')) as x(course_slug,code,vid,title,author,lang,rationale,topic) loop
 select u.learning_object_id into strict target from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects p on p.id=u.learning_object_id where c.slug=v.course_slug and u.code=v.code and u.published and u.status='active' and c.published and c.status='active' and p.published and p.status='active';
 perform pg_advisory_xact_lock(hashtext(v.vid));
 if exists(select 1 from facodi.learning_objects o join facodi.learning_object_relations r on r.child_object_id=o.id where o.source_id=v.vid and r.parent_object_id=target and r.relation_type='contains' and r.metadata->>'curation_batch'='kf_ethology_entomology_20261129_1435') then n:=n+1;continue;end if;
 if exists(select 1 from facodi.learning_objects where source_id=v.vid or source_url='https://www.youtube.com/watch?v='||v.vid) or exists(select 1 from facodi.youtube_videos where youtube_video_id=v.vid) then raise exception 'Existing canonical identity; reconcile rather than duplicate'; end if;
 select * into response from extensions.http_get('https://www.youtube.com/oembed?url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D'||v.vid||'&format=json');
 if response.status<>200 then raise exception 'Source unavailable: %',v.vid;end if;
 if response.content::jsonb->>'title' is distinct from v.title or response.content::jsonb->>'author_name' is distinct from v.author then raise exception 'Source identity not verified'; end if;
 evidence:=jsonb_build_object('title',v.title,'author',v.author,'method','youtube_oembed','status',200,'checked_at',now());
 insert into facodi.learning_objects(object_type,title,slug,description,language,status,published,source_type,source_id,source_url,keywords,metadata)
 values('video',v.title,'youtube-'||lower(v.vid),v.rationale,v.lang,'active',true,'youtube',v.vid,'https://www.youtube.com/watch?v='||v.vid,array[v.topic],jsonb_build_object('channel',v.author,'source_evidence',evidence,'publication_basis','user_authorized_metadata_based_public_reference','publication_scope','original_youtube_reference','curation_batch','kf_ethology_entomology_20261129_1435','full_video_reviewed',false,'metadata_review_only',true,'video_playback_verified',false,'academic_approval_claimed',false,'youtube_platform_policy',jsonb_build_object('use','youtube_watch_or_original_embed_when_enabled','license_verified',false,'rehosting_allowed',false))) returning id into obj;
 insert into facodi.youtube_videos(learning_object_id,youtube_video_id,canonical_url,title,channel_title,language,status,metadata)
 values(obj,v.vid,'https://www.youtube.com/watch?v='||v.vid,v.title,v.author,v.lang,'published',jsonb_build_object('source_evidence',evidence,'metadata_review_only',true,'full_video_reviewed',false,'video_playback_verified',false));
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata)
 values(target,obj,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=target and relation_type='contains'),0)+1,'metadata_based_educational_curation',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','source_metadata_verified','youtube_oembed','match_rationale',v.rationale,'full_video_reviewed',false,'curation_batch','kf_ethology_entomology_20261129_1435','source_evidence_url','https://www.youtube.com/watch?v='||v.vid));
 n:=n+1;end loop;
 if n<>4 then raise exception 'Expected four references';end if;
end $batch$;




-- Reuse existing approved video objects; create two coherent editorial sequences.
do $batch$
declare v record; item record; target uuid; seq uuid; obj uuid; n integer; donor uuid;
begin
 for v in select * from (values ('biologia','14131177','facodi-etologia-comportamento-metodos-genetica','Etologia — comportamento, métodos e bases genéticas','Três referências em português do Brasil sobre comportamento animal, métodos de estudo e bases genéticas. Percurso introdutório complementar, sem substituir a componente prática ou a ficha oficial da UC.','pt-BR',array['a-cBEYWy5Dc','28gVFQ_3Gs0','b0Z-tnZkeE4'],array['Etologia','Comportamento animal','Genética']),
('biologia','14131112','facodi-entomologia-diversidade-filogenia','Entomologia — diversidade, classificação e filogenia','Minicurso em português do Brasil sobre características e ordens dos insetos, seguido de uma aula em inglês sobre relações filogenéticas. Complemento conceptual, sem substituir identificação laboratorial.','und',array['GPJ0d-qD7KQ','F-iz30aKtqg'],array['Entomologia','Insetos','Filogenia'])) x(course_slug,code,slug,title,description,lang,ids,keywords) loop
 select u.learning_object_id into strict target from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects p on p.id=u.learning_object_id where c.slug=v.course_slug and u.code=v.code and u.published and u.status='active' and c.published and c.status='active' and p.published and p.status='active';
 perform pg_advisory_xact_lock(hashtext(v.slug));
 if exists(select 1 from facodi.learning_objects where slug=v.slug) then raise exception 'Sequence already exists: %',v.slug;end if;
 if exists(select 1 from facodi.learning_objects p where p.object_type='playlist' and p.published and p.status='active' and p.metadata->>'playlist_type'='facodi_owned_editorial_sequence' and (select array_agg(o.source_id order by o.source_id) from facodi.learning_object_relations r join facodi.learning_objects o on o.id=r.child_object_id where r.parent_object_id=p.id and r.relation_type='contains')=(select array_agg(z order by z) from unnest(v.ids) z)) then raise exception 'Identical existing sequence: %',v.slug;end if;
 insert into facodi.learning_objects(object_type,title,slug,description,language,status,published,source_type,keywords,metadata)
 values('playlist',v.title,v.slug,v.description,v.lang,'active',true,'manual',v.keywords,jsonb_build_object('playlist_type','facodi_owned_editorial_sequence','video_count',cardinality(v.ids),'review_status','metadata_curated_pending_pedagogical_review','curation_batch','kf_ethology_entomology_20261129_1435_sequences','metadata_review_only',true,'full_video_review_completed',false,'video_playback_verified',false,'academic_approval_claimed',false,'teacher_approved',false,'copyright_rehosting_allowed',false,'is_youtube_native_playlist',false,'mixed_language',v.lang='und')) returning id into seq;
 n:=0;
 for item in select * from unnest(v.ids) with ordinality x(vid,pos) loop
 select o.id into strict obj from facodi.learning_objects o join facodi.youtube_videos y on y.learning_object_id=o.id and y.youtube_video_id=item.vid and y.status='published' where o.object_type='video' and o.source_id=item.vid and o.published and o.status='active' and o.source_url='https://www.youtube.com/watch?v='||item.vid and (o.language=v.lang or (v.lang='pt' and o.language in ('pt','pt-PT','pt-BR')) or (v.lang='und' and o.language in ('en','pt-BR'))) and exists(select 1 from facodi.learning_object_relations r where r.parent_object_id=target and r.child_object_id=o.id and r.relation_type='contains' and r.metadata->>'review_status'='approved' and r.metadata->>'review_scope'='title_and_channel_only') and not exists(select 1 from facodi.kf_youtube_source_health h where h.learning_object_id=o.id and h.consecutive_unavailable_days>=2);
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(seq,obj,'contains',item.pos::integer,'metadata_based_educational_curation',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','curation_batch','kf_ethology_entomology_20261129_1435_sequences','full_video_reviewed',false,'editorial_approval_only',true));
 n:=n+1;
 end loop;
 if n<>cardinality(v.ids) then raise exception 'Unexpected sequence size';end if;
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(target,seq,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=target and relation_type='contains'),0)+1,'structured_catalog_import',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','correspondence','topic_level_not_official_syllabus','curation_batch','kf_ethology_entomology_20261129_1435_sequences','teacher_approved',false,'institutional_approval',false));
 end loop;
 end $batch$;
