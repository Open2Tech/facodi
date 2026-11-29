-- International business: two original videos and two official readings shared between UCs.
do $batch$
declare v record; t uuid; targets uuid[]; o uuid; s uuid; resp extensions.http_response; ev jsonb; b constant text:='kf_international_markets_20261129';
begin
 select array_agg(u.learning_object_id order by u.code) into targets from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects p on p.id=u.learning_object_id where (c.slug,u.code) in (('marketing','15161051'),('gestao','14181199')) and u.published and u.status='active' and c.published and c.status='active' and p.published and p.status='active';
 if cardinality(targets) is distinct from 2 then raise exception 'Unexpected target count';end if;
 for v in select * from (values
 ('50feP15fdps','Internacionalização Via e-Commerce - Transição digital: PRR C16','AICEP','pt-PT','Sessão institucional de julho de 2024 sobre comércio eletrónico internacional e marketing digital. Caso histórico do PRR; os incentivos referidos não devem ser considerados vigentes.'),
 ('u1l66IRIn8U','Primeiros Passos: Internacionalização para Portugal','Atlantic Hub','pt-BR','Painel empresarial de dezembro de 2024 sobre entrada de empresas brasileiras no mercado português. Estudo de mercado, diferenças culturais e adaptação comercial, segundo a descrição original. Perspetiva profissional, não garantia de resultados.')
 ) x(vid,title,author,lang,description) loop
 perform pg_advisory_xact_lock(hashtext(v.vid));
 select id into o from facodi.learning_objects where source_id=v.vid and metadata->>'curation_batch'=b and published and status='active';
 if o is null then
 if exists(select 1 from facodi.learning_objects where source_id=v.vid or source_url='https://www.youtube.com/watch?v='||v.vid) or exists(select 1 from facodi.youtube_videos where youtube_video_id=v.vid) then raise exception 'Existing identity';end if;
 select * into resp from extensions.http_get('https://www.youtube.com/oembed?url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D'||v.vid||'&format=json');
 if resp.status<>200 or resp.content::jsonb->>'title' is distinct from v.title or resp.content::jsonb->>'author_name' is distinct from v.author then raise exception 'Source unavailable or changed';end if;
 ev:=jsonb_build_object('title',v.title,'author',v.author,'method','youtube_oembed','status',200,'checked_at',now());
 insert into facodi.learning_objects(object_type,title,slug,description,language,status,published,source_type,source_id,source_url,keywords,metadata) values('video',v.title,'youtube-'||lower(v.vid),v.description,v.lang,'active',true,'youtube',v.vid,'https://www.youtube.com/watch?v='||v.vid,array['internacionalização','marketing internacional'],jsonb_build_object('channel',v.author,'source_evidence',ev,'publication_basis','user_authorized_metadata_based_public_reference','publication_scope','original_youtube_reference','curation_batch',b,'full_video_reviewed',false,'metadata_review_only',true,'video_playback_verified',false,'academic_approval_claimed',false,'youtube_platform_policy',jsonb_build_object('use','youtube_watch_or_original_embed_when_enabled','license_verified',false,'rehosting_allowed',false))) returning id into o;
 insert into facodi.youtube_videos(learning_object_id,youtube_video_id,canonical_url,title,channel_title,language,status,metadata) values(o,v.vid,'https://www.youtube.com/watch?v='||v.vid,v.title,v.author,v.lang,'published',jsonb_build_object('source_evidence',ev,'metadata_review_only',true,'full_video_reviewed',false,'video_playback_verified',false));
 end if;
 foreach t in array targets loop
 if not exists(select 1 from facodi.learning_object_relations where parent_object_id=t and child_object_id=o and relation_type='contains') then
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(t,o,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=t and relation_type='contains'),0)+1,'metadata_based_educational_curation',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','source_metadata_verified','youtube_oembed','match_rationale',v.description,'full_video_reviewed',false,'curation_batch',b,'source_evidence_url','https://www.youtube.com/watch?v='||v.vid));
 end if;
 end loop;
 end loop;
 perform pg_advisory_xact_lock(hashtext('facodi-internacionalizacao-mercados-digitais'));
 select id into s from facodi.learning_objects where slug='facodi-internacionalizacao-mercados-digitais' and metadata->>'curation_batch'=b||'_sequence' and published and status='active';
 if s is null then
 if exists(select 1 from facodi.learning_objects where slug='facodi-internacionalizacao-mercados-digitais') or exists(select 1 from facodi.learning_objects p where p.object_type='playlist' and p.published and p.status='active' and p.metadata->>'playlist_type'='facodi_owned_editorial_sequence' and (select array_agg(x.source_id order by x.source_id) from facodi.learning_object_relations r join facodi.learning_objects x on x.id=r.child_object_id where r.parent_object_id=p.id and r.relation_type='contains')=(select array_agg(z order by z) from unnest(array['u1l66IRIn8U','50feP15fdps']) z)) then raise exception 'Existing sequence';end if;
 insert into facodi.learning_objects(object_type,title,slug,description,language,status,published,source_type,keywords,metadata) values('playlist','Internacionalização — entrada em mercados e canais digitais','facodi-internacionalizacao-mercados-digitais','Do estudo de mercado e das experiências de entrada em Portugal à internacionalização por canais digitais. Dois casos de 2024, com leituras oficiais complementares nas UCs. Não cobre todos os modelos teóricos nem confirma incentivos atuais.','pt','active',true,'manual',array['internacionalização','mercados internacionais'],jsonb_build_object('playlist_type','facodi_owned_editorial_sequence','video_count',2,'review_status','metadata_curated_pending_pedagogical_review','curation_batch',b||'_sequence','metadata_review_only',true,'full_video_review_completed',false,'video_playback_verified',false,'academic_approval_claimed',false,'teacher_approved',false,'copyright_rehosting_allowed',false,'is_youtube_native_playlist',false)) returning id into s;
 for v in select * from unnest(array['u1l66IRIn8U','50feP15fdps']) with ordinality x(vid,pos) loop
 select x.id into strict o from facodi.learning_objects x join facodi.youtube_videos y on y.learning_object_id=x.id and y.youtube_video_id=v.vid and y.status='published' where x.source_id=v.vid and x.published and x.status='active' and x.metadata->>'curation_batch'=b;
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(s,o,'contains',v.pos::integer,'metadata_based_educational_curation',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','curation_batch',b||'_sequence','full_video_reviewed',false,'editorial_approval_only',true));
 end loop;
 end if;
 foreach t in array targets loop
 if not exists(select 1 from facodi.learning_object_relations where parent_object_id=t and child_object_id=s and relation_type='contains') then
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(t,s,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=t and relation_type='contains'),0)+1,'structured_catalog_import',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','correspondence','topic_level_not_official_syllabus','curation_batch',b||'_sequence','teacher_approved',false,'institutional_approval',false));
 end if;
 end loop;
 for v in select * from (values
 ('https://www.portugalexporta.pt/produtos-e-servicos/informacao-de-mercado/entrar-mercados-internacionais/opcoes-estrategicas-formas-entrada','Portugal Exporta — Formas de entrada nos mercados internacionais','Leitura institucional sobre exportação direta e indireta, filiais e parcerias. Comparar controlo, investimento e risco de cada opção.'),
 ('https://www.gov.pt/guias/investir-em-portugal-internacionalizacao','gov.pt — Internacionalização','Guia oficial atualizado em 28 de agosto de 2026 sobre pesquisa de mercados, planeamento da exportação e apoio institucional. Consultar sempre a versão em vigor.')
 ) x(url,title,description) loop
 perform pg_advisory_xact_lock(hashtext(v.url));
 select id into o from facodi.learning_objects where source_url=v.url and metadata->>'curation_batch'=b and published and status='active';
 if o is null then
 if exists(select 1 from facodi.learning_objects where source_url=v.url) then raise exception 'Existing external identity';end if;
 insert into facodi.learning_objects(object_type,title,slug,description,language,status,published,source_type,source_url,keywords,metadata) values('external_resource',v.title,'kf-reference-'||substr(md5(v.url),1,20),v.description,'pt-PT','active',true,'external',v.url,array['internacionalização'],jsonb_build_object('source_kind','institutional','review_scope','external_landing_page','publication_type','external_link_only','official_uc_material',false,'source_content_copied',false,'curation_batch',b,'verification_scope','publisher_page_index','live_access_verified',false)) returning id into o;
 end if;
 foreach t in array targets loop
 if not exists(select 1 from facodi.learning_object_relations where parent_object_id=t and child_object_id=o and relation_type='contains') then
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(t,o,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=t and relation_type='contains'),0)+1,'verified_external_reading_curation',jsonb_build_object('kind','institutional','review_scope','external_landing_page','review_status','approved','copyright_mode','external_link_only','official_uc_approval_claimed',false,'batch',b,'scope','supplementary_reference','review_note',v.description,'verification_scope','publisher_page_index','live_access_verified',false));
 end if;
 end loop;
 end loop;
end $batch$;