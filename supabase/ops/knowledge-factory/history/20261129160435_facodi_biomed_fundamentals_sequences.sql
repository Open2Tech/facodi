-- Complementary fundamentals in Biomedical Sciences, original sources only.
do $batch$
declare v record; s record; target uuid; obj uuid; seq uuid; response extensions.http_response; evidence jsonb; item record; b constant text:='kf_biomed_fundamentals_20261129';
begin
 for v in select * from (values
 ('GLDF7RB1FmM','Epigenética','genoma USP','pt-BR','Introdução à epigenética produzida por estudantes de genética da Faculdade de Medicina da USP. Complemento conceptual. Consultar a nota de correção do autor sobre RNAs não codificantes na descrição original; não constitui orientação clínica.',array['14241156','14241056']),
 ('F1MM8vY65Bc','EXPRESSÕES DAS CONCENTRAÇÕES - Notações das Soluções','Quimicapontocom - Prof. Zanin','pt-BR','Revisão de notações de concentração, incluindo concentração molar e molalidade; preparação teórica para compreender cálculos de soluções em laboratório.',array['14241075']),
 ('edlzmzuJ4GY','#FQ13 DILUIÇÃO DE SOLUÇÕES Prof. Cláudio Perdigão','Química Completa','pt-BR','Aula introdutória de diluições e relação entre concentração e volume. Usar como revisão quantitativa, não como protocolo de manipulação de reagentes ou preparação clínica.',array['14241075'])
 ) x(vid,title,author,lang,description,codes) loop
 perform pg_advisory_xact_lock(hashtext(v.vid));
 select id into obj from facodi.learning_objects where source_id=v.vid and metadata->>'curation_batch'=b and published and status='active';
 if obj is null then
 if exists(select 1 from facodi.learning_objects where source_id=v.vid or source_url='https://www.youtube.com/watch?v='||v.vid) or exists(select 1 from facodi.youtube_videos where youtube_video_id=v.vid) then raise exception 'Existing source';end if;
 select * into response from extensions.http_get('https://www.youtube.com/oembed?url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D'||v.vid||'&format=json');
 if response.status<>200 then raise exception 'Source unavailable';end if;
 if response.content::jsonb->>'title' is distinct from v.title or response.content::jsonb->>'author_name' is distinct from v.author then raise exception 'Source identity changed';end if;
 evidence:=jsonb_build_object('title',v.title,'author',v.author,'method','youtube_oembed','status',200,'checked_at',now());
 insert into facodi.learning_objects(object_type,title,slug,description,language,status,published,source_type,source_id,source_url,keywords,metadata) values('video',v.title,'youtube-'||lower(v.vid),v.description,v.lang,'active',true,'youtube',v.vid,'https://www.youtube.com/watch?v='||v.vid,array[case when v.vid='GLDF7RB1FmM' then 'epigenética' else 'soluções' end],jsonb_build_object('channel',v.author,'source_evidence',evidence,'publication_basis','user_authorized_metadata_based_public_reference','publication_scope','original_youtube_reference','curation_batch',b,'full_video_reviewed',false,'metadata_review_only',true,'video_playback_verified',false,'academic_approval_claimed',false,'youtube_platform_policy',jsonb_build_object('use','youtube_watch_or_original_embed_when_enabled','license_verified',false,'rehosting_allowed',false))) returning id into obj;
 insert into facodi.youtube_videos(learning_object_id,youtube_video_id,canonical_url,title,channel_title,language,status,metadata) values(obj,v.vid,'https://www.youtube.com/watch?v='||v.vid,v.title,v.author,v.lang,'published',jsonb_build_object('source_evidence',evidence,'metadata_review_only',true,'full_video_reviewed',false,'video_playback_verified',false));
 end if;
 for target in select u.learning_object_id from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects p on p.id=u.learning_object_id where c.slug='ciencias-biomedicas' and u.code=any(v.codes) and u.published and u.status='active' and c.published and c.status='active' and p.published and p.status='active' loop
 if not exists(select 1 from facodi.learning_object_relations where parent_object_id=target and child_object_id=obj and relation_type='contains') then
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(target,obj,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=target and relation_type='contains'),0)+1,'metadata_based_educational_curation',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','source_metadata_verified','youtube_oembed','match_rationale',v.description,'full_video_reviewed',false,'curation_batch',b,'source_evidence_url','https://www.youtube.com/watch?v='||v.vid));
 end if;
 end loop;
 end loop;
 for s in select * from (values
 ('14241075','facodi-laboratorio-concentracoes-diluicoes','Laboratório — concentrações e diluições','Revisão quantitativa introdutória em português: começar pelas notações de concentração e passar aos conceitos de diluição. Não substitui instruções de segurança, procedimentos locais ou supervisão.',array['F1MM8vY65Bc','edlzmzuJ4GY']),
 ('14241156','facodi-epigenetica-cromatina-regulacao','Epigenética — cromatina e regulação génica','Introdução da série genoma USP, seguida de aula conceptual sobre modificações da cromatina. Consultar as notas de correção dos autores e a bibliografia da UC; cobertura parcial, não revisão clínica.',array['GLDF7RB1FmM','GvN6YrFPU8U'])
 ) x(code,slug,title,description,ids) loop
 select u.learning_object_id into strict target from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects p on p.id=u.learning_object_id where c.slug='ciencias-biomedicas' and u.code=s.code and u.published and u.status='active' and c.published and c.status='active' and p.published and p.status='active';
 perform pg_advisory_xact_lock(hashtext(s.slug));
 select id into seq from facodi.learning_objects where slug=s.slug and metadata->>'curation_batch'=b||'_sequence' and published and status='active';
 if seq is null then
 if exists(select 1 from facodi.learning_objects where slug=s.slug) or exists(select 1 from facodi.learning_objects p where p.object_type='playlist' and p.published and p.status='active' and p.metadata->>'playlist_type'='facodi_owned_editorial_sequence' and (select array_agg(o.source_id order by o.source_id) from facodi.learning_object_relations r join facodi.learning_objects o on o.id=r.child_object_id where r.parent_object_id=p.id and r.relation_type='contains')=(select array_agg(z order by z) from unnest(s.ids) z)) then raise exception 'Existing sequence';end if;
 insert into facodi.learning_objects(object_type,title,slug,description,language,status,published,source_type,keywords,metadata) values('playlist',s.title,s.slug,s.description,'pt','active',true,'manual',array['ciências biomédicas'],jsonb_build_object('playlist_type','facodi_owned_editorial_sequence','video_count',cardinality(s.ids),'review_status','metadata_curated_pending_pedagogical_review','curation_batch',b||'_sequence','metadata_review_only',true,'full_video_review_completed',false,'video_playback_verified',false,'academic_approval_claimed',false,'teacher_approved',false,'copyright_rehosting_allowed',false,'is_youtube_native_playlist',false)) returning id into seq;
 for item in select * from unnest(s.ids) with ordinality x(vid,pos) loop
 select o.id into strict obj from facodi.learning_objects o join facodi.youtube_videos y on y.learning_object_id=o.id and y.youtube_video_id=item.vid and y.status='published' where o.source_id=item.vid and o.published and o.status='active' and exists(select 1 from facodi.learning_object_relations r where r.parent_object_id=target and r.child_object_id=o.id and r.relation_type='contains' and r.metadata->>'review_status'='approved' and r.metadata->>'review_scope'='title_and_channel_only');
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(seq,obj,'contains',item.pos::integer,'metadata_based_educational_curation',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','curation_batch',b||'_sequence','full_video_reviewed',false,'editorial_approval_only',true));
 end loop;
 end if;
 if not exists(select 1 from facodi.learning_object_relations where parent_object_id=target and child_object_id=seq and relation_type='contains') then
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(target,seq,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=target and relation_type='contains'),0)+1,'structured_catalog_import',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','correspondence','topic_level_not_official_syllabus','curation_batch',b||'_sequence','teacher_approved',false,'institutional_approval',false));
 end if;
 end loop;
end $batch$;