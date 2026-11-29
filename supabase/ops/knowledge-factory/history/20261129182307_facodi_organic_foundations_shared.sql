do $batch$
declare v record; t uuid; o uuid; s uuid; targets uuid[]; resp extensions.http_response; ev jsonb; b constant text:='kf_organic_foundations_20261129'; descr constant text:='Introdução à química bioinorgânica, identificada pelo título e canal. Referência temática complementar; conteúdo integral não revisto.';
begin
 select id into strict o from facodi.learning_objects where source_id='HBlvemcs01Q' and metadata->>'curation_batch'='kf_bioinorganic_cell_intro_20261129' and metadata->'source_evidence'->>'method'='youtube_oembed';
 update facodi.learning_objects set description=descr,metadata=jsonb_set(metadata,'{source_evidence}',((metadata->'source_evidence')-'publisher_description_evidence'::text)||jsonb_build_object('publisher_description_reviewed',false))||jsonb_build_object('evidence_scope_correction',b) where id=o;
 update facodi.youtube_videos set metadata=jsonb_set(metadata,'{source_evidence}',((metadata->'source_evidence')-'publisher_description_evidence'::text)||jsonb_build_object('publisher_description_reviewed',false))||jsonb_build_object('evidence_scope_correction',b) where learning_object_id=o and youtube_video_id='HBlvemcs01Q' and metadata->'source_evidence'->>'method'='youtube_oembed';
 update facodi.learning_object_relations set metadata=metadata||jsonb_build_object('match_rationale',descr,'evidence_scope_correction',b) where child_object_id=o and created_by_mechanism='metadata_based_educational_curation' and metadata->>'curation_batch'='kf_bioinorganic_cell_intro_20261129';
 select array_agg(u.learning_object_id order by c.slug,u.code) into targets from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects p on p.id=u.learning_object_id where ((c.slug='bioquimica' and u.code='140064306') or (c.slug='ciencias-biomedicas' and u.code='14241049')) and u.published and u.status='active' and c.published and c.status='active' and p.published and p.status='active';
 if cardinality(targets) is distinct from 2 then raise exception 'Unexpected targets';end if;
 for v in select * from (values
 ('Gqu1zsbbM-0','Química Orgânica I – Aula 01 - Substâncias orgânicas','Referência introdutória sobre substâncias orgânicas da UNIVESP, conforme título e canal.'),
 ('AelwHjHkTjA','Química Orgânica I – Aula 02 - Principais funções orgânicas e suas nomenclaturas','Aula sobre principais funções orgânicas e nomenclatura, conforme título e canal.')
 ) x(vid,title,descr) loop
 perform pg_advisory_xact_lock(hashtext(v.vid));
 select id into o from facodi.learning_objects where source_id=v.vid and metadata->>'curation_batch'=b and published and status='active';
 if o is null then
 if exists(select 1 from facodi.learning_objects where source_id=v.vid or source_url='https://www.youtube.com/watch?v='||v.vid) or exists(select 1 from facodi.youtube_videos where youtube_video_id=v.vid) then raise exception 'Existing source';end if;
 select * into resp from extensions.http_get('https://www.youtube.com/oembed?url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D'||v.vid||'&format=json');
 if resp.status<>200 or resp.content::jsonb->>'title' is distinct from v.title or resp.content::jsonb->>'author_name' is distinct from 'UNIVESP' then raise exception 'Source identity changed';end if;
 ev:=jsonb_build_object('title',v.title,'author','UNIVESP','method','youtube_oembed','status',200,'checked_at',now(),'publisher_description_reviewed',false,'spoken_language_verified',false);
 insert into facodi.learning_objects(object_type,title,slug,description,language,status,published,source_type,source_id,source_url,keywords,metadata) values('video',v.title,'youtube-'||lower(v.vid),v.descr,'pt','active',true,'youtube',v.vid,'https://www.youtube.com/watch?v='||v.vid,array['química orgânica','grupos funcionais'],jsonb_build_object('channel','UNIVESP','source_evidence',ev,'publication_basis','user_authorized_metadata_based_public_reference','publication_scope','original_youtube_reference','curation_batch',b,'full_video_reviewed',false,'metadata_review_only',true,'video_playback_verified',false,'academic_approval_claimed',false,'youtube_platform_policy',jsonb_build_object('use','youtube_watch_or_original_embed_when_enabled','license_verified',false,'rehosting_allowed',false))) returning id into o;
 insert into facodi.youtube_videos(learning_object_id,youtube_video_id,canonical_url,title,channel_title,language,status,metadata) values(o,v.vid,'https://www.youtube.com/watch?v='||v.vid,v.title,'UNIVESP','pt','published',jsonb_build_object('source_evidence',ev,'metadata_review_only',true,'full_video_reviewed',false,'video_playback_verified',false));
 end if;
 foreach t in array targets loop
 if not exists(select 1 from facodi.learning_object_relations where parent_object_id=t and child_object_id=o and relation_type='contains') then
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(t,o,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=t and relation_type='contains'),0)+1,'metadata_based_educational_curation',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','source_metadata_verified','youtube_oembed','match_rationale',v.descr,'full_video_reviewed',false,'curation_batch',b,'source_evidence_url','https://www.youtube.com/watch?v='||v.vid));
 end if;
 end loop;
 end loop;
 perform pg_advisory_xact_lock(hashtext('facodi-organica-substancias-funcoes'));
 select id into s from facodi.learning_objects where slug='facodi-organica-substancias-funcoes' and metadata->>'curation_batch'=b||'_sequence' and published and status='active';
 if s is null then
 if exists(select 1 from facodi.learning_objects where slug='facodi-organica-substancias-funcoes') then raise exception 'Existing sequence';end if;
 insert into facodi.learning_objects(object_type,title,slug,description,language,status,published,source_type,keywords,metadata) values('playlist','Química Orgânica — substâncias, grupos funcionais e nomenclatura','facodi-organica-substancias-funcoes','Aulas 01 e 02 de Química Orgânica I da UNIVESP, ordenadas conforme os títulos originais. Introdução às substâncias e funções orgânicas; cobertura parcial, sem estereoquímica ou mecanismos de reação.','pt','active',true,'manual',array['química orgânica','grupos funcionais','nomenclatura'],jsonb_build_object('playlist_type','facodi_owned_editorial_sequence','video_count',2,'review_status','metadata_curated_pending_pedagogical_review','curation_batch',b||'_sequence','metadata_review_only',true,'full_video_review_completed',false,'video_playback_verified',false,'academic_approval_claimed',false,'teacher_approved',false,'copyright_rehosting_allowed',false,'is_youtube_native_playlist',false)) returning id into s;
 for v in select * from unnest(array['Gqu1zsbbM-0','AelwHjHkTjA']) with ordinality x(vid,pos) loop
 select x.id into strict o from facodi.learning_objects x join facodi.youtube_videos y on y.learning_object_id=x.id and y.youtube_video_id=v.vid and y.status='published' where x.source_id=v.vid and x.published and x.status='active' and x.metadata->>'curation_batch'=b;
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(s,o,'contains',v.pos::integer,'metadata_based_educational_curation',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','curation_batch',b||'_sequence','full_video_reviewed',false,'editorial_approval_only',true));
 end loop;
 end if;
 foreach t in array targets loop
 if not exists(select 1 from facodi.learning_object_relations where parent_object_id=t and child_object_id=s and relation_type='contains') then
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(t,s,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=t and relation_type='contains'),0)+1,'structured_catalog_import',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','correspondence','topic_level_not_official_syllabus','curation_batch',b||'_sequence','teacher_approved',false,'institutional_approval',false));
 end if;
 end loop;
end $batch$;