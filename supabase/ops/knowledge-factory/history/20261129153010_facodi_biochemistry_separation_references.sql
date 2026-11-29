-- Complementary conceptual biochemistry references; shared canonical identity.
do $batch$
declare v record; t record; obj uuid; target uuid; response extensions.http_response; evidence jsonb; b constant text:='kf_biochemistry_separation_20261129';
begin
 for v in select * from (values
 ('rPsJo0jHJ7g','Principles of ion exchange chromatography explained','Cytiva','en','Introdução conceptual à separação de biomoléculas por carga. Fonte de um fornecedor; comparar os princípios com a bibliografia universitária. Não constitui protocolo experimental validado.',array['14921077','15301103']),
 ('O9LaCtaKhhA','Estrutura e função de proteínas (Aula 5, parte 1)','Canal USP','pt-BR','Aula de introdução à bioquímica no Instituto de Química da USP, útil para rever a relação entre propriedades estruturais e análise de proteínas. Complemento de fundamentos, não protocolo.',array['14921077'])
 ) x(vid,title,author,lang,description,codes) loop
 perform pg_advisory_xact_lock(hashtext(v.vid));
 select id into obj from facodi.learning_objects where source_id=v.vid and metadata->>'curation_batch'=b and published and status='active';
 if obj is null then
 if exists(select 1 from facodi.learning_objects where source_id=v.vid or source_url='https://www.youtube.com/watch?v='||v.vid) or exists(select 1 from facodi.youtube_videos where youtube_video_id=v.vid) then raise exception 'Existing canonical source'; end if;
 select * into response from extensions.http_get('https://www.youtube.com/oembed?url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D'||v.vid||'&format=json');
 if response.status<>200 then raise exception 'Source unavailable';end if;
 if response.content::jsonb->>'title' is distinct from v.title or response.content::jsonb->>'author_name' is distinct from v.author then raise exception 'Source identity changed';end if;
 evidence:=jsonb_build_object('title',v.title,'author',v.author,'method','youtube_oembed','status',200,'checked_at',now());
 insert into facodi.learning_objects(object_type,title,slug,description,language,status,published,source_type,source_id,source_url,keywords,metadata)
 values('video',v.title,'youtube-'||lower(v.vid),v.description,v.lang,'active',true,'youtube',v.vid,'https://www.youtube.com/watch?v='||v.vid,array['bioquímica','proteínas'],jsonb_build_object('channel',v.author,'source_evidence',evidence,'publication_basis','user_authorized_metadata_based_public_reference','publication_scope','original_youtube_reference','curation_batch',b,'full_video_reviewed',false,'metadata_review_only',true,'video_playback_verified',false,'academic_approval_claimed',false,'youtube_platform_policy',jsonb_build_object('use','youtube_watch_or_original_embed_when_enabled','license_verified',false,'rehosting_allowed',false))) returning id into obj;
 insert into facodi.youtube_videos(learning_object_id,youtube_video_id,canonical_url,title,channel_title,language,status,metadata) values(obj,v.vid,'https://www.youtube.com/watch?v='||v.vid,v.title,v.author,v.lang,'published',jsonb_build_object('source_evidence',evidence,'metadata_review_only',true,'full_video_reviewed',false,'video_playback_verified',false));
 end if;
 for t in select unnest(v.codes) code loop
 select u.learning_object_id into strict target from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects p on p.id=u.learning_object_id where c.slug='bioquimica' and u.code=t.code and u.published and u.status='active' and c.published and c.status='active' and p.published and p.status='active';
 if not exists(select 1 from facodi.learning_object_relations where parent_object_id=target and child_object_id=obj and relation_type='contains') then
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(target,obj,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=target and relation_type='contains'),0)+1,'metadata_based_educational_curation',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','source_metadata_verified','youtube_oembed','match_rationale',v.description,'full_video_reviewed',false,'curation_batch',b,'source_evidence_url','https://www.youtube.com/watch?v='||v.vid));
 end if;
 end loop;
 end loop;
 -- Publisher-indexed pages have verified identity/summary, but live direct connection timed out.
 for v in select * from (values
 ('25729','https://eaulas.usp.br/portal/video.action?idItem=25729','USP — Estratégias de análise de proteínas: introdução à cromatografia','Felipe Jun Fuzita. Introdução à cromatografia, centrifugação e precipitação, conforme descrição do autor. Página original indexada; acesso direto não confirmado nesta ronda. Apenas referência complementar.',array['14921077','15301103']),
 ('16180','https://eaulas.usp.br/portal/home/video.action?idItem=16180','USP — Cromatografias','Ohara Augusto. Aula de Bioquímica Experimental sobre diferentes técnicas cromatográficas, incluindo afinidade, troca iónica e exclusão molecular. Página original indexada; acesso direto não confirmado nesta ronda.',array['14921077','15301103']),
 ('18557','https://eaulas.usp.br/portal/video?idItem=18557','USP — SDS-PAGE','Aula de Bioquímica Experimental sobre tipos de eletroforese e comparação com cromatografia. Página original indexada; acesso direto não confirmado nesta ronda.',array['14921077'])
 ) x(item,url,title,description,codes) loop
 perform pg_advisory_xact_lock(hashtext('usp-eaulas-'||v.item));
 select id into obj from facodi.learning_objects where source_url=v.url and metadata->>'curation_batch'=b and published and status='active';
 if obj is null then
 if exists(select 1 from facodi.learning_objects where source_url like '%eaulas.usp.br/%' and source_url ~ ('idItem='||v.item||'($|&)')) then raise exception 'Existing USP resource identity';end if;
 insert into facodi.learning_objects(object_type,title,slug,description,language,status,published,source_type,source_url,keywords,metadata) values('external_resource',v.title,'kf-reference-'||substr(md5(v.url),1,20),v.description,'pt-BR','active',true,'external',v.url,array['bioquímica','proteínas'],jsonb_build_object('source_kind','institutional','review_scope','indexed_publisher_description','publication_type','external_link_only','official_uc_material',false,'source_content_copied',false,'curation_batch',b,'live_access_verified',false,'live_access_observation','direct_timeout','playback_verified',false)) returning id into obj;
 end if;
 for t in select unnest(v.codes) code loop
 select u.learning_object_id into strict target from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects p on p.id=u.learning_object_id where c.slug='bioquimica' and u.code=t.code and u.published and u.status='active' and c.published and c.status='active' and p.published and p.status='active';
 if not exists(select 1 from facodi.learning_object_relations where parent_object_id=target and child_object_id=obj and relation_type='contains') then
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(target,obj,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=target and relation_type='contains'),0)+1,'verified_external_reading_curation',jsonb_build_object('kind','institutional','review_scope','indexed_publisher_description','review_status','approved','copyright_mode','external_link_only','official_uc_approval_claimed',false,'batch',b,'scope','supplementary_reference','review_note',v.description,'verification_scope','publisher_page_index_only','live_access_verified',false));
 end if;
 end loop;
 end loop;
end $batch$;