-- Evidence scope correction and bounded original-reference enrichment.
do $batch$
declare v record; t uuid; o uuid; s uuid; resp extensions.http_response; ev jsonb; b constant text:='kf_mass_spectrometry_evidence_20261129';
begin
 for v in select * from (values
 ('5ZlRk6vurv8','Introdução à fluorescência, fosforescência e diagrama de Jablonski, conforme o título do vídeo.'),
 ('6vNzLXEW1G8','Referência sobre emissão de fluorescência, conforme o título do vídeo.'),
 ('h-ydnnthjN8','Referência conceptual sobre navegar contra o vento. Não substitui formação prática ou avaliação meteorológica.'),
 ('H9HCUehmvOQ','Referência da UNIVESP sobre o pragmatismo de John Dewey, identificada pelo título e canal; complemento temático à aprendizagem em serviço.'),
 ('Ka2tjzijvRw','Referência histórica sobre o Japão e a natação olímpica, identificada pelo título e canal Olympic Games.'),
 ('KrMiU4PHtYg','Perspetiva profissional sobre LTV e CAC, conforme o título. Alegações promocionais não constituem garantias de resultados.'),
 ('oMMeF6awT6Q','Referência da UNIVESP sobre conceções de infância e educação, identificada pelo título e canal; complemento temático.'),
 ('sIobMWVB0M0','Aula de mecânica dos fluidos sobre impulsão e princípio de Arquimedes. Não constitui instrução prática de segurança aquática.'),
 ('wJB5bx-guXg','Referência iNerd da Faculdade de Medicina ULisboa sobre fisiologia da contração muscular. Não constitui orientação clínica ou prescrição de exercício.')
 ) x(vid,descr) loop
 select id into strict o from facodi.learning_objects where source_id=v.vid and object_type='video' and metadata->'source_evidence'->>'method'='youtube_oembed' and metadata->'source_evidence'->>'publisher_description_reviewed' in ('true','false') and metadata->>'curation_batch' in ('kf_childhood_service_sequences_20261129','kf_muscle_crm_swimming_20261129','kf_aquatic_foundations_20261129','kf_fluorescence_metals_20261129');
 update facodi.learning_objects set description=v.descr,metadata=jsonb_set(metadata,'{source_evidence,publisher_description_reviewed}','false'::jsonb)||jsonb_build_object('evidence_scope_correction',b,'full_video_reviewed',false) where id=o;
 update facodi.youtube_videos set metadata=jsonb_set(metadata,'{source_evidence,publisher_description_reviewed}','false'::jsonb)||jsonb_build_object('evidence_scope_correction',b) where learning_object_id=o and youtube_video_id=v.vid and metadata->'source_evidence'->>'method'='youtube_oembed';
 update facodi.learning_object_relations set metadata=metadata||jsonb_build_object('match_rationale',v.descr,'evidence_scope_correction',b) where child_object_id=o and created_by_mechanism='metadata_based_educational_curation' and metadata->>'review_scope'='title_and_channel_only' and metadata ? 'match_rationale' and metadata->>'curation_batch' in ('kf_childhood_service_sequences_20261129','kf_muscle_crm_swimming_20261129','kf_aquatic_foundations_20261129','kf_fluorescence_metals_20261129');
 end loop;
 for v in select * from (values
 ('140064295','O05BUsNhVtQ','Análise Instrumental - Aula 03 - Introdução aos métodos espectrométricos','UNIVESP','Introdução aos métodos espectrométricos, pertinente como revisão de análise instrumental.'),
 ('140064295','1pJt0wX9etw','Analisadores de massas na espectrometria de massas','Thiago Correra','Referência sobre analisadores de massa, pertinente à análise estrutural em Química Orgânica II.'),
 ('14921115','c6D_Hrwmywc','O Ferro e a Hemoglobina','Oscar Pacheco','Referência sobre ferro e hemoglobina, identificada por título e canal. Complemento temático sobre metais nos sistemas biológicos; não constitui orientação clínica.')
 ) x(code,vid,title,author,descr) loop
 select u.learning_object_id into strict t from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects p on p.id=u.learning_object_id where c.slug='bioquimica' and u.code=v.code and u.published and u.status='active' and c.published and c.status='active' and p.published and p.status='active';
 perform pg_advisory_xact_lock(hashtext(v.vid));
 select id into o from facodi.learning_objects where source_id=v.vid and metadata->>'curation_batch'=b and published and status='active';
 if o is null then
 if exists(select 1 from facodi.learning_objects where source_id=v.vid or source_url='https://www.youtube.com/watch?v='||v.vid) or exists(select 1 from facodi.youtube_videos where youtube_video_id=v.vid) then raise exception 'Existing source';end if;
 select * into resp from extensions.http_get('https://www.youtube.com/oembed?url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D'||v.vid||'&format=json');
 if resp.status<>200 or resp.content::jsonb->>'title' is distinct from v.title or resp.content::jsonb->>'author_name' is distinct from v.author then raise exception 'Source identity changed';end if;
 ev:=jsonb_build_object('title',v.title,'author',v.author,'method','youtube_oembed','status',200,'checked_at',now(),'publisher_description_reviewed',false);
 insert into facodi.learning_objects(object_type,title,slug,description,language,status,published,source_type,source_id,source_url,keywords,metadata) values('video',v.title,'youtube-'||lower(v.vid),v.descr,'pt','active',true,'youtube',v.vid,'https://www.youtube.com/watch?v='||v.vid,array['bioquímica','análise instrumental'],jsonb_build_object('channel',v.author,'source_evidence',ev,'publication_basis','user_authorized_metadata_based_public_reference','publication_scope','original_youtube_reference','curation_batch',b,'full_video_reviewed',false,'metadata_review_only',true,'video_playback_verified',false,'academic_approval_claimed',false,'youtube_platform_policy',jsonb_build_object('use','youtube_watch_or_original_embed_when_enabled','license_verified',false,'rehosting_allowed',false))) returning id into o;
 insert into facodi.youtube_videos(learning_object_id,youtube_video_id,canonical_url,title,channel_title,language,status,metadata) values(o,v.vid,'https://www.youtube.com/watch?v='||v.vid,v.title,v.author,'pt','published',jsonb_build_object('source_evidence',ev,'metadata_review_only',true,'full_video_reviewed',false,'video_playback_verified',false));
 end if;
 if not exists(select 1 from facodi.learning_object_relations where parent_object_id=t and child_object_id=o and relation_type='contains') then
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(t,o,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=t and relation_type='contains'),0)+1,'metadata_based_educational_curation',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','source_metadata_verified','youtube_oembed','match_rationale',v.descr,'full_video_reviewed',false,'curation_batch',b,'source_evidence_url','https://www.youtube.com/watch?v='||v.vid));
 end if;
 end loop;
 select u.learning_object_id into strict t from facodi.curricular_units u join facodi.courses c on c.id=u.course_id where c.slug='bioquimica' and u.code='140064295' and u.published and u.status='active';
 perform pg_advisory_xact_lock(hashtext('facodi-espectrometria-fundamentos-analisadores'));
 select id into s from facodi.learning_objects where slug='facodi-espectrometria-fundamentos-analisadores' and metadata->>'curation_batch'=b||'_sequence' and published and status='active';
 if s is null then
 if exists(select 1 from facodi.learning_objects where slug='facodi-espectrometria-fundamentos-analisadores') or exists(select 1 from facodi.learning_objects p where p.object_type='playlist' and p.published and p.status='active' and p.metadata->>'playlist_type'='facodi_owned_editorial_sequence' and (select array_agg(x.source_id order by x.source_id) from facodi.learning_object_relations r join facodi.learning_objects x on x.id=r.child_object_id where r.parent_object_id=p.id and r.relation_type='contains')=(select array_agg(z order by z) from unnest(array['O05BUsNhVtQ','1pJt0wX9etw']) z)) then raise exception 'Existing sequence';end if;
 insert into facodi.learning_objects(object_type,title,slug,description,language,status,published,source_type,keywords,metadata) values('playlist','Análise instrumental — métodos espectrométricos e analisadores de massa','facodi-espectrometria-fundamentos-analisadores','Revisão geral dos métodos espectrométricos seguida de referência sobre analisadores de massa. Cobertura parcial; não constitui um curso completo de espetrometria de massa nem de interpretação de espectros.','pt','active',true,'manual',array['análise instrumental','espetrometria de massa'],jsonb_build_object('playlist_type','facodi_owned_editorial_sequence','video_count',2,'review_status','metadata_curated_pending_pedagogical_review','curation_batch',b||'_sequence','metadata_review_only',true,'full_video_review_completed',false,'video_playback_verified',false,'academic_approval_claimed',false,'teacher_approved',false,'copyright_rehosting_allowed',false,'is_youtube_native_playlist',false)) returning id into s;
 for v in select * from unnest(array['O05BUsNhVtQ','1pJt0wX9etw']) with ordinality x(vid,pos) loop
 select id into strict o from facodi.learning_objects where source_id=v.vid and published and status='active' and metadata->>'curation_batch'=b;
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(s,o,'contains',v.pos::integer,'metadata_based_educational_curation',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','curation_batch',b||'_sequence','full_video_reviewed',false,'editorial_approval_only',true));
 end loop;
 end if;
 if not exists(select 1 from facodi.learning_object_relations where parent_object_id=t and child_object_id=s and relation_type='contains') then
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(t,s,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=t and relation_type='contains'),0)+1,'structured_catalog_import',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','correspondence','topic_level_not_official_syllabus','curation_batch',b||'_sequence','teacher_approved',false,'institutional_approval',false));
 end if;
end $batch$;