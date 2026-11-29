-- Share consecutive instrumental analysis references; retain original video identities.
do $batch$
declare v record; item record; t uuid; o uuid; s uuid; targets uuid[]; resp extensions.http_response; ev jsonb; b constant text:='kf_spectroscopy_shared_20261129';
begin
 select array_agg(u.learning_object_id order by u.code) into targets from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects p on p.id=u.learning_object_id where c.slug='bioquimica' and u.code in ('14921078','140064295') and u.published and u.status='active' and c.published and c.status='active' and p.published and p.status='active';
 if cardinality(targets) is distinct from 2 then raise exception 'Unexpected targets';end if;
 for v in select * from (values
 ('1o3FDlQQuKk','Análise Instrumental - Aula 05 - Espectroscopia óptica - Espectrofotometria  UV-vis','Aula sobre espectrofotometria UV-Vis, pertinente à absorção ótica e análise estrutural.',true),
 ('fMRBZttlR1Y','Análise Instrumental - Aula 06 - Espectroscopia no Infravermelho','Aula de Análise Instrumental da UNIVESP sobre espectroscopia no infravermelho; complemento à análise estrutural e à comparação de métodos espectroscópicos.',false),
 ('J6VnfYWyee4','Análise Instrumental - Aula 07 - Espectroscopia de ressonância magnética nuclear','Aula de Análise Instrumental da UNIVESP sobre espectroscopia de ressonância magnética nuclear, pertinente aos fundamentos de RMN.',false)
 ) x(vid,title,descr,reused) loop
 perform pg_advisory_xact_lock(hashtext(v.vid));
 select * into resp from extensions.http_get('https://www.youtube.com/oembed?url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D'||v.vid||'&format=json');
 if resp.status<>200 or resp.content::jsonb->>'title' is distinct from v.title or resp.content::jsonb->>'author_name' is distinct from 'UNIVESP' then raise exception 'Source identity changed: %',v.vid;end if;
 ev:=jsonb_build_object('title',v.title,'author','UNIVESP','method','youtube_oembed','status',200,'checked_at',now());
 if v.reused then
 select x.id into strict o from facodi.learning_objects x join facodi.youtube_videos y on y.learning_object_id=x.id and y.youtube_video_id=v.vid and y.status='published' where x.source_id=v.vid and x.published and x.status='active';
 else
 select id into o from facodi.learning_objects where source_id=v.vid and metadata->>'curation_batch'=b and published and status='active';
 if o is null then
 if exists(select 1 from facodi.learning_objects where source_id=v.vid or source_url='https://www.youtube.com/watch?v='||v.vid) or exists(select 1 from facodi.youtube_videos where youtube_video_id=v.vid) then raise exception 'Existing canonical source';end if;
 insert into facodi.learning_objects(object_type,title,slug,description,language,status,published,source_type,source_id,source_url,keywords,metadata) values('video',v.title,'youtube-'||lower(v.vid),v.descr,'pt-BR','active',true,'youtube',v.vid,'https://www.youtube.com/watch?v='||v.vid,array['espectroscopia','análise instrumental'],jsonb_build_object('channel','UNIVESP','source_evidence',ev,'publication_basis','user_authorized_metadata_based_public_reference','publication_scope','original_youtube_reference','curation_batch',b,'full_video_reviewed',false,'metadata_review_only',true,'video_playback_verified',false,'academic_approval_claimed',false,'youtube_platform_policy',jsonb_build_object('use','youtube_watch_or_original_embed_when_enabled','license_verified',false,'rehosting_allowed',false))) returning id into o;
 insert into facodi.youtube_videos(learning_object_id,youtube_video_id,canonical_url,title,channel_title,language,status,metadata) values(o,v.vid,'https://www.youtube.com/watch?v='||v.vid,v.title,'UNIVESP','pt-BR','published',jsonb_build_object('source_evidence',ev,'metadata_review_only',true,'full_video_reviewed',false,'video_playback_verified',false));
 end if;
 end if;
 foreach t in array targets loop
 if not exists(select 1 from facodi.learning_object_relations where parent_object_id=t and child_object_id=o and relation_type='contains') then
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(t,o,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=t and relation_type='contains'),0)+1,'metadata_based_educational_curation',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','source_metadata_verified','youtube_oembed','match_rationale',v.descr,'full_video_reviewed',false,'curation_batch',b,'source_evidence_url','https://www.youtube.com/watch?v='||v.vid));
 end if;
 end loop;
 end loop;
 perform pg_advisory_xact_lock(hashtext('facodi-espectroscopia-uvvis-ir-rmn'));
 select id into s from facodi.learning_objects where slug='facodi-espectroscopia-uvvis-ir-rmn' and metadata->>'curation_batch'=b||'_sequence' and published and status='active';
 if s is null then
 if exists(select 1 from facodi.learning_objects where slug='facodi-espectroscopia-uvvis-ir-rmn') or exists(select 1 from facodi.learning_objects p where p.object_type='playlist' and p.published and p.status='active' and p.metadata->>'playlist_type'='facodi_owned_editorial_sequence' and (select array_agg(x.source_id order by x.source_id) from facodi.learning_object_relations r join facodi.learning_objects x on x.id=r.child_object_id where r.parent_object_id=p.id and r.relation_type='contains')=(select array_agg(z order by z) from unnest(array['1o3FDlQQuKk','fMRBZttlR1Y','J6VnfYWyee4']) z)) then raise exception 'Existing sequence';end if;
 insert into facodi.learning_objects(object_type,title,slug,description,language,status,published,source_type,keywords,metadata) values('playlist','Espectroscopia — UV-Vis, infravermelho e RMN','facodi-espectroscopia-uvvis-ir-rmn','Três aulas consecutivas de Análise Instrumental da UNIVESP (05–07), em português do Brasil. UV-Vis e RMN são pertinentes à Bioquímica Física; infravermelho complementa a comparação de métodos e integra a análise estrutural em Química Orgânica II. Não cobre fluorescência, fosforescência nem espetrometria de massa.','pt','active',true,'manual',array['espectroscopia','UV-Vis','infravermelho','RMN'],jsonb_build_object('playlist_type','facodi_owned_editorial_sequence','video_count',3,'review_status','metadata_curated_pending_pedagogical_review','curation_batch',b||'_sequence','metadata_review_only',true,'full_video_review_completed',false,'video_playback_verified',false,'academic_approval_claimed',false,'teacher_approved',false,'copyright_rehosting_allowed',false,'is_youtube_native_playlist',false)) returning id into s;
 for item in select * from unnest(array['1o3FDlQQuKk','fMRBZttlR1Y','J6VnfYWyee4']) with ordinality x(vid,pos) loop
 select x.id into strict o from facodi.learning_objects x join facodi.youtube_videos y on y.learning_object_id=x.id and y.youtube_video_id=item.vid and y.status='published' where x.source_id=item.vid and x.published and x.status='active';
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(s,o,'contains',item.pos::integer,'metadata_based_educational_curation',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','curation_batch',b||'_sequence','full_video_reviewed',false,'editorial_approval_only',true));
 end loop;
 end if;
 foreach t in array targets loop
 if not exists(select 1 from facodi.learning_object_relations where parent_object_id=t and child_object_id=s and relation_type='contains') then
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(t,s,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=t and relation_type='contains'),0)+1,'structured_catalog_import',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','correspondence','topic_level_not_official_syllabus','curation_batch',b||'_sequence','teacher_approved',false,'institutional_approval',false));
 end if;
 end loop;
end $batch$;