-- Two complementary original video references, one shared editorial sequence.
do $batch$
declare v record; t record; obj uuid; seq uuid; targets uuid[]; target uuid; response extensions.http_response; evidence jsonb; n int;
begin
 select array_agg(u.learning_object_id order by c.slug) into targets from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects p on p.id=u.learning_object_id where (c.slug,u.code) in (('marketing','15161077'),('ctesp-marketing-digital','19291016')) and u.published and u.status='active' and c.published and c.status='active' and p.published and p.status='active';
 if cardinality(targets) is distinct from 2 then raise exception 'Expected two target units';end if;
 for v in select * from (values
 ('Xl2mKmm_iNQ','Business English Vocabulary: MARKET, PRODUCTS, BRANDING, CONSUMERS, and more','Business English Benjamin · engVid','Vocabulário inglês sobre mercados, marcas, consumidores, produtos e publicidade; complementa os temas de marcas, mercados globais e marketing das duas UCs.'),
 ('Bmwgf_A7k-A','Business Meeting. The full guide. Speak like a professional | Business English Podcast ','Business English Podcast','Prática de compreensão oral B1/B2 com diálogos profissionais sobre orçamento de campanhas, relatórios de vendas e reuniões; complemento aplicado de inglês profissional, não formação de gestão financeira.')) x(vid,title,author,rationale)
 loop
 perform pg_advisory_xact_lock(hashtext(v.vid));
 select o.id into obj from facodi.learning_objects o join facodi.youtube_videos y on y.learning_object_id=o.id and y.youtube_video_id=v.vid and y.status='published' where o.source_id=v.vid and o.source_url='https://www.youtube.com/watch?v='||v.vid and o.metadata->>'curation_batch'='kf_shared_marketing_english_20261129' and o.published and o.status='active';
 if obj is null then
 if exists(select 1 from facodi.learning_objects where source_id=v.vid or source_url='https://www.youtube.com/watch?v='||v.vid) or exists(select 1 from facodi.youtube_videos where youtube_video_id=v.vid) then raise exception 'Existing identity; reconcile rather than duplicate';end if;
 select * into response from extensions.http_get('https://www.youtube.com/oembed?url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D'||v.vid||'&format=json');
 if response.status<>200 then raise exception 'Source unavailable: %',v.vid;end if;
 if response.content::jsonb->>'title' is distinct from v.title or response.content::jsonb->>'author_name' is distinct from v.author then raise exception 'Source identity changed';end if;
 evidence:=jsonb_build_object('title',v.title,'author',v.author,'method','youtube_oembed','status',200,'checked_at',now());
 insert into facodi.learning_objects(object_type,title,slug,description,language,status,published,source_type,source_id,source_url,keywords,metadata)
 values('video',btrim(v.title),'youtube-'||lower(v.vid),v.rationale,'en','active',true,'youtube',v.vid,'https://www.youtube.com/watch?v='||v.vid,array['business English','marketing'],jsonb_build_object('channel',v.author,'source_evidence',evidence,'publication_basis','user_authorized_metadata_based_public_reference','publication_scope','original_youtube_reference','curation_batch','kf_shared_marketing_english_20261129','full_video_reviewed',false,'metadata_review_only',true,'video_playback_verified',false,'academic_approval_claimed',false,'youtube_platform_policy',jsonb_build_object('use','youtube_watch_or_original_embed_when_enabled','license_verified',false,'rehosting_allowed',false))) returning id into obj;
 insert into facodi.youtube_videos(learning_object_id,youtube_video_id,canonical_url,title,channel_title,language,status,metadata) values(obj,v.vid,'https://www.youtube.com/watch?v='||v.vid,btrim(v.title),v.author,'en','published',jsonb_build_object('source_evidence',evidence,'metadata_review_only',true,'full_video_reviewed',false,'video_playback_verified',false));
 end if;
 foreach target in array targets loop
 if not exists(select 1 from facodi.learning_object_relations where parent_object_id=target and child_object_id=obj and relation_type='contains') then
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(target,obj,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=target and relation_type='contains'),0)+1,'metadata_based_educational_curation',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','source_metadata_verified','youtube_oembed','match_rationale',v.rationale,'full_video_reviewed',false,'curation_batch','kf_shared_marketing_english_20261129','source_evidence_url','https://www.youtube.com/watch?v='||v.vid));
 end if;
 end loop;
 end loop;
 perform pg_advisory_xact_lock(hashtext('facodi-business-english-marketing-meetings'));
 select id into seq from facodi.learning_objects where slug='facodi-business-english-marketing-meetings' and metadata->>'curation_batch'='kf_shared_marketing_english_20261129_sequences' and published and status='active';
 if seq is null then
 if exists(select 1 from facodi.learning_objects where slug='facodi-business-english-marketing-meetings') then raise exception 'Existing sequence slug';end if;
 if exists(select 1 from facodi.learning_objects p where p.object_type='playlist' and p.published and p.status='active' and p.metadata->>'playlist_type'='facodi_owned_editorial_sequence' and (select array_agg(o.source_id order by o.source_id) from facodi.learning_object_relations r join facodi.learning_objects o on o.id=r.child_object_id where r.parent_object_id=p.id and r.relation_type='contains')=(select array_agg(z order by z) from unnest(array['Xl2mKmm_iNQ','Bmwgf_A7k-A']) z)) then raise exception 'Identical sequence already exists';end if;
 insert into facodi.learning_objects(object_type,title,slug,description,language,status,published,source_type,keywords,metadata) values('playlist','Business English — vocabulário de marketing e reuniões','facodi-business-english-marketing-meetings','Começar pelo vocabulário de mercados, marcas, produtos e consumidores; depois praticar a compreensão oral em reuniões sobre campanhas e vendas. Duas aulas em inglês, com cobertura parcial dos programas, partilhadas entre Marketing e Marketing Digital.','en','active',true,'manual',array['business English','marketing'],jsonb_build_object('playlist_type','facodi_owned_editorial_sequence','video_count',2,'review_status','metadata_curated_pending_pedagogical_review','curation_batch','kf_shared_marketing_english_20261129_sequences','metadata_review_only',true,'full_video_review_completed',false,'video_playback_verified',false,'academic_approval_claimed',false,'teacher_approved',false,'copyright_rehosting_allowed',false,'is_youtube_native_playlist',false)) returning id into seq;
 for v in select * from unnest(array['Xl2mKmm_iNQ','Bmwgf_A7k-A']) with ordinality x(vid,pos) loop
 select o.id into strict obj from facodi.learning_objects o join facodi.youtube_videos y on y.learning_object_id=o.id and y.youtube_video_id=v.vid and y.status='published' where o.source_id=v.vid and o.published and o.status='active' and o.language='en' and o.metadata->>'curation_batch'='kf_shared_marketing_english_20261129';
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(seq,obj,'contains',v.pos::integer,'metadata_based_educational_curation',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','curation_batch','kf_shared_marketing_english_20261129_sequences','full_video_reviewed',false,'editorial_approval_only',true));
 end loop;
 end if;
 foreach target in array targets loop
 if not exists(select 1 from facodi.learning_object_relations where parent_object_id=target and child_object_id=seq and relation_type='contains') then
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(target,seq,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=target and relation_type='contains'),0)+1,'structured_catalog_import',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','correspondence','topic_level_not_official_syllabus','curation_batch','kf_shared_marketing_english_20261129_sequences','teacher_approved',false,'institutional_approval',false));
 end if;
 end loop;
end $batch$;