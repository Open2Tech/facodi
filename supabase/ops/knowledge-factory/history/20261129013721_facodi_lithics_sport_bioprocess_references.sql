-- Complementary original references; metadata and publisher page review only.
do $batch$
declare v record; target uuid; obj uuid; response extensions.http_response; evidence jsonb; linked integer:=0;
begin
 for v in select * from (values
 ('patrimonio-cultural-arqueologia','16851031','yhOV3ibQ6VA','Arqueologia Experimental HD','Museu Nacional UFRJ','pt','Demonstração de arqueologia experimental sobre técnicas de produção de instrumentos líticos e elaboração de uma ponta Clovis em quartzo. Complementa o estudo da cadeia operatória, matérias-primas e técnicas de talhe; não substitui protocolos laboratoriais.','arqueologia experimental'),
 ('marketing','15161111','3DWxtzGoJ94','Patrocínio Esportivo: Experiência, Conteúdo e Engajamento','Futebol Interativo','pt-BR','Aula com profissionais de clubes brasileiros sobre ativação de patrocínios, relacionamento com marcas, conteúdos e experiências dos adeptos. Complementa os tópicos de patrocínio e construção de marcas no desporto, com exemplos de contexto brasileiro.','patrocínio desportivo'),
 ('marketing','15161111','Bp0q-JWha2Y','Como Conseguir Patrocínio em Eventos Esportivos — Sponsorize revela o que realmente funciona','Educação Física S/A','pt-BR','Entrevista profissional sobre propostas de patrocínio, medição de impacto e relacionamento com marcas em eventos desportivos. Caso complementar de aplicação comercial, não uma fonte de estatísticas oficiais nem endosso do fornecedor.','marketing de eventos')
 ) as x(course,code,vid,title,author,lang,rationale,topic) loop
 select u.learning_object_id into strict target from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects p on p.id=u.learning_object_id
 where c.slug=v.course and u.code=v.code and u.published and u.status='active' and c.published and c.status='active' and p.published and p.status='active';
 perform pg_advisory_xact_lock(hashtext(v.vid));
 if exists(select 1 from facodi.learning_objects where source_id=v.vid or source_url='https://www.youtube.com/watch?v='||v.vid) or exists(select 1 from facodi.youtube_videos where youtube_video_id=v.vid) then raise exception 'Existing canonical identity; reconcile rather than duplicate'; end if;
 select * into response from extensions.http_get('https://www.youtube.com/oembed?url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D'||v.vid||'&format=json');
 if response.status<>200 or response.content::jsonb->>'title' is distinct from v.title or response.content::jsonb->>'author_name' is distinct from v.author then raise exception 'Source identity not verified'; end if;
 evidence:=jsonb_build_object('title',v.title,'author',v.author,'method','youtube_oembed','status',200,'checked_at',now());
 insert into facodi.learning_objects(object_type,title,slug,description,language,status,published,source_type,source_id,source_url,keywords,metadata)
 values('video',v.title,'youtube-'||lower(v.vid),v.rationale,v.lang,'active',true,'youtube',v.vid,'https://www.youtube.com/watch?v='||v.vid,array[v.topic],jsonb_build_object('channel',v.author,'source_evidence',evidence,'publication_basis','user_authorized_metadata_based_public_reference','publication_scope','original_youtube_reference','curation_batch','kf_lithics_sport_bioprocess_20261129','full_video_reviewed',false,'metadata_review_only',true,'video_playback_verified',false,'academic_approval_claimed',false,'youtube_platform_policy',jsonb_build_object('use','youtube_watch_or_original_embed_when_enabled','license_verified',false,'rehosting_allowed',false))) returning id into obj;
 insert into facodi.youtube_videos(learning_object_id,youtube_video_id,canonical_url,title,channel_title,language,status,metadata)
 values(obj,v.vid,'https://www.youtube.com/watch?v='||v.vid,v.title,v.author,v.lang,'published',jsonb_build_object('source_evidence',evidence,'metadata_review_only',true,'full_video_reviewed',false,'video_playback_verified',false));
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata)
 values(target,obj,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=target and relation_type='contains'),0)+1,'metadata_based_educational_curation',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','source_metadata_verified','youtube_oembed','match_rationale',v.rationale,'full_video_reviewed',false,'curation_batch','kf_lithics_sport_bioprocess_20261129','source_evidence_url','https://www.youtube.com/watch?v='||v.vid));
 linked:=linked+1;
 end loop;
 for v in select * from (values
 ('https://eaulas.usp.br/portal/video?idItem=26337','USP — Princípios e cinética do crescimento microbiano','Aula da disciplina Tecnologia da Sacarificação e Fermentação da USP, sobre crescimento microbiano em processos fermentativos. Complementa a cinética do crescimento celular. Aceder ao vídeo na plataforma original.','cinética microbiana'),
 ('https://eaulas.usp.br/portal/video?idItem=26468','USP — Tipos de reatores','Aula da mesma disciplina sobre equipamentos e reatores usados em fermentação, complementar aos modos de operação de biorreatores. Aceder ao vídeo na plataforma original; sem cópia ou redistribuição.','biorreatores')
 ) as x(url,title,description,topic) loop
 select u.learning_object_id into strict target from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects p on p.id=u.learning_object_id where c.slug='bioquimica' and u.code='15301102' and u.published and c.published and p.published and u.status='active' and c.status='active' and p.status='active';
 perform pg_advisory_xact_lock(hashtext(v.url));
 if exists(select 1 from facodi.learning_objects where source_url=v.url) then raise exception 'Existing source URL; reconcile rather than duplicate'; end if;
 insert into facodi.learning_objects(object_type,title,slug,description,language,status,published,source_type,source_url,keywords,metadata)
 values('external_resource',v.title,'kf-reference-'||substr(md5(v.url),1,20),v.description,'pt-BR','active',true,'external',v.url,array[v.topic],jsonb_build_object('source_kind','academic','resource_medium','external_video_lesson','publisher','Universidade de São Paulo','review_scope','external_landing_page','publication_type','external_link_only','official_uc_material',false,'source_content_copied',false,'copyright_redistribution_assumed',false,'curation_batch','kf_lithics_sport_bioprocess_20261129')) returning id into obj;
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata)
 values(target,obj,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=target and relation_type='contains'),0)+1,'verified_external_reading_curation',jsonb_build_object('kind','academic','review_scope','external_landing_page','review_status','approved','copyright_mode','external_link_only','official_uc_approval_claimed',false,'batch','kf_lithics_sport_bioprocess_20261129','scope','supplementary_reference','review_note',v.description,'verification_scope','publisher_page_search_result_and_catalog_summary'));
 linked:=linked+1;
 end loop;
 if linked<>5 then raise exception 'Expected five relations'; end if;
end $batch$;