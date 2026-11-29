-- Shared theoretical references for aquatic sports; not practical safety training.
do $batch$
declare v record; t uuid; o uuid; s uuid; item record; resp extensions.http_response; ev jsonb; b constant text:='kf_aquatic_foundations_20261129';
begin
 for v in select * from (values
 ('Ka2tjzijvRw','How Japan Changed Swimming Forever | The Olympics On The Record','Olympic Games','en','Perspetiva histórica sobre a participação japonesa na natação olímpica, divulgada pelo canal oficial Olympic Games. Complemento à história da modalidade.',array['15381173']),
 ('sIobMWVB0M0','Mecânica dos Fluidos - Aula 08 - Empuxo e Princípio de Arquimedes','UNIVESP','pt-BR','Aula universitária de mecânica dos fluidos sobre impulsão e princípio de Arquimedes. Fundamento físico para compreender a flutuação; não constitui instrução prática de natação ou segurança náutica.',array['15381173','15381176','15381205']),
 ('h-ydnnthjN8','Navegando contra o vento | Física todo dia | Física do cotidiano','Professor Douglas Gomes','pt-BR','Explicação introdutória da interação entre vento e vela. Complemento conceptual à teoria da embarcação; não substitui formação prática ou avaliação meteorológica.',array['15381176','15381205'])
 ) x(vid,title,author,lang,descr,codes) loop
 perform pg_advisory_xact_lock(hashtext(v.vid));
 select id into o from facodi.learning_objects where source_id=v.vid and metadata->>'curation_batch'=b and published and status='active';
 if o is null then
 if exists(select 1 from facodi.learning_objects where source_id=v.vid or source_url='https://www.youtube.com/watch?v='||v.vid) or exists(select 1 from facodi.youtube_videos where youtube_video_id=v.vid) then raise exception 'Existing source';end if;
 select * into resp from extensions.http_get('https://www.youtube.com/oembed?url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D'||v.vid||'&format=json');
 if resp.status<>200 or resp.content::jsonb->>'title' is distinct from v.title or resp.content::jsonb->>'author_name' is distinct from v.author then raise exception 'Source identity changed';end if;
 ev:=jsonb_build_object('title',v.title,'author',v.author,'method','youtube_oembed','status',200,'checked_at',now(),'publisher_description_reviewed',true);
 insert into facodi.learning_objects(object_type,title,slug,description,language,status,published,source_type,source_id,source_url,keywords,metadata) values('video',v.title,'youtube-'||lower(v.vid),v.descr,v.lang,'active',true,'youtube',v.vid,'https://www.youtube.com/watch?v='||v.vid,array['desporto','meio aquático'],jsonb_build_object('channel',v.author,'source_evidence',ev,'publication_basis','user_authorized_metadata_based_public_reference','publication_scope','original_youtube_reference','curation_batch',b,'full_video_reviewed',false,'metadata_review_only',true,'video_playback_verified',false,'academic_approval_claimed',false,'youtube_platform_policy',jsonb_build_object('use','youtube_watch_or_original_embed_when_enabled','license_verified',false,'rehosting_allowed',false))) returning id into o;
 insert into facodi.youtube_videos(learning_object_id,youtube_video_id,canonical_url,title,channel_title,language,status,metadata) values(o,v.vid,'https://www.youtube.com/watch?v='||v.vid,v.title,v.author,v.lang,'published',jsonb_build_object('source_evidence',ev,'metadata_review_only',true,'full_video_reviewed',false,'video_playback_verified',false));
 end if;
 for item in select * from unnest(v.codes) x(code) loop
 select u.learning_object_id into strict t from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects p on p.id=u.learning_object_id where c.slug='desporto' and u.code=item.code and u.published and u.status='active' and c.published and c.status='active' and p.published and p.status='active';
 if not exists(select 1 from facodi.learning_object_relations where parent_object_id=t and child_object_id=o and relation_type='contains') then
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(t,o,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=t and relation_type='contains'),0)+1,'metadata_based_educational_curation',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','source_metadata_verified','youtube_oembed','match_rationale',v.descr,'full_video_reviewed',false,'curation_batch',b,'source_evidence_url','https://www.youtube.com/watch?v='||v.vid));
 end if;
 end loop;
 end loop;
 for v in select * from (values
 ('facodi-natacao-historia-flutuacao','Natação — história olímpica e fundamentos da flutuação','Introdução histórica e princípio físico de impulsão. Vídeo olímpico em inglês e aula UNIVESP em português. Complemento parcial à metodologia da natação, não formação de segurança aquática.',array['Ka2tjzijvRw','sIobMWVB0M0'],array['15381173']),
 ('facodi-vela-fundamentos-fisicos','Vela — fundamentos físicos da flutuação e do vento','Da impulsão à interação entre vento e vela, em português. Apoio à compreensão teórica da embarcação, não instruções para navegar sem supervisão.',array['sIobMWVB0M0','h-ydnnthjN8'],array['15381176','15381205'])
 ) x(slug,title,descr,ids,codes) loop
 perform pg_advisory_xact_lock(hashtext(v.slug));
 select id into s from facodi.learning_objects where slug=v.slug and metadata->>'curation_batch'=b||'_sequence' and published and status='active';
 if s is null then
 if exists(select 1 from facodi.learning_objects where slug=v.slug) or exists(select 1 from facodi.learning_objects p where p.object_type='playlist' and p.published and p.status='active' and p.metadata->>'playlist_type'='facodi_owned_editorial_sequence' and (select array_agg(x.source_id order by x.source_id) from facodi.learning_object_relations r join facodi.learning_objects x on x.id=r.child_object_id where r.parent_object_id=p.id and r.relation_type='contains')=(select array_agg(z order by z) from unnest(v.ids) z)) then raise exception 'Existing sequence';end if;
 insert into facodi.learning_objects(object_type,title,slug,description,language,status,published,source_type,keywords,metadata) values('playlist',v.title,v.slug,v.descr,'pt','active',true,'manual',array['desporto','meio aquático'],jsonb_build_object('playlist_type','facodi_owned_editorial_sequence','video_count',2,'review_status','metadata_curated_pending_pedagogical_review','curation_batch',b||'_sequence','metadata_review_only',true,'full_video_review_completed',false,'video_playback_verified',false,'academic_approval_claimed',false,'teacher_approved',false,'copyright_rehosting_allowed',false,'is_youtube_native_playlist',false)) returning id into s;
 for item in select * from unnest(v.ids) with ordinality x(vid,pos) loop
 select x.id into strict o from facodi.learning_objects x join facodi.youtube_videos y on y.learning_object_id=x.id and y.youtube_video_id=item.vid and y.status='published' where x.source_id=item.vid and x.published and x.status='active' and x.metadata->>'curation_batch'=b;
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(s,o,'contains',item.pos::integer,'metadata_based_educational_curation',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','curation_batch',b||'_sequence','full_video_reviewed',false,'editorial_approval_only',true));
 end loop;
 end if;
 for item in select * from unnest(v.codes) x(code) loop
 select u.learning_object_id into strict t from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects p on p.id=u.learning_object_id where c.slug='desporto' and u.code=item.code and u.published and u.status='active' and c.published and c.status='active' and p.published and p.status='active';
 if not exists(select 1 from facodi.learning_object_relations where parent_object_id=t and child_object_id=s and relation_type='contains') then
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(t,s,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=t and relation_type='contains'),0)+1,'structured_catalog_import',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','correspondence','topic_level_not_official_syllabus','curation_batch',b||'_sequence','teacher_approved',false,'institutional_approval',false));
 end if;
 end loop;
 end loop;
 select u.learning_object_id into strict t from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects p on p.id=u.learning_object_id where c.slug='desporto' and u.code='15381176' and u.published and u.status='active' and c.published and c.status='active' and p.published and p.status='active';
 select p.id into strict s from facodi.learning_objects p where p.id='426dcc88-1ea8-4a4b-b87f-5bbafb2bcbd2' and p.published and p.status='active' and p.metadata->>'playlist_type'='facodi_owned_editorial_sequence' and exists(select 1 from facodi.learning_object_relations r join facodi.curricular_units u on u.learning_object_id=r.parent_object_id join facodi.courses c on c.id=u.course_id where r.child_object_id=p.id and c.slug='desporto' and u.code='15381204' and r.relation_type='contains' and r.metadata->>'review_status'='approved' and r.metadata->>'review_scope'='title_and_channel_only');
 if (select count(*) from facodi.learning_object_relations r join facodi.learning_objects x on x.id=r.child_object_id where r.parent_object_id=s and r.relation_type='contains' and x.published and x.status='active' and x.object_type='video')<>2 then raise exception 'Unexpected canoe sequence';end if;
 perform pg_advisory_xact_lock(hashtext(t::text||':'||s::text));
 if not exists(select 1 from facodi.learning_object_relations where parent_object_id=t and child_object_id=s and relation_type='contains') then
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(t,s,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=t and relation_type='contains'),0)+1,'structured_catalog_import',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','correspondence','topic_level_not_official_syllabus','curation_batch',b||'_reuse','match_rationale','A UC inclui equipamento e fundamentos da canoagem; observação dos exemplos ICF, não prática autónoma ou certificação de segurança.','donor_unit_code','15381204','teacher_approved',false,'institutional_approval',false));
 end if;
end $batch$;