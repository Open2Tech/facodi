-- Reuse exact published references in two supplemental editorial sequences.
do $batch$
declare v record; item record; target uuid; seq uuid; obj uuid; n integer;
begin
 for v in select * from (values
 ('bioquimica','15301102','facodi-producao-biologica-fundamentos-bioprocessos','Produção Biológica — fundamentos de bioprocessos','Percurso teórico complementar: células e meios de cultivo, cinética, biorreatores e balanços de massa em regime contínuo. Aulas originais em português do Brasil, selecionadas por metadados. Não constitui protocolo experimental nem substitui formação laboratorial.','pt-BR',array['jwul3uStFa0','sDsgqvAh3aA','An_KO102IFg','mgxJrSBoN1M'],array['Bioprocessos','Cinética','Biorreatores']),
 ('desporto','15381204','facodi-canoagem-introducao-canoe-polo','Canoagem — introdução ao canoe polo','Percurso complementar de observação pedagógica: equipamento e entrada no caiaque, com materiais oficiais da International Canoe Federation em inglês. Não substitui formação prática supervisionada ou instruções de segurança locais.','en',array['x5j1RRuidNo','GPRiNzGr50Y'],array['Canoagem','Canoe polo','Pedagogia desportiva'])
 ) as x(course_slug,code,slug,title,description,lang,ids,keywords) loop
 select u.learning_object_id into strict target from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects p on p.id=u.learning_object_id where c.slug=v.course_slug and u.code=v.code and u.published and u.status='active' and c.published and c.status='active' and p.published and p.status='active';
 perform pg_advisory_xact_lock(hashtext(v.slug));
 select id into seq from facodi.learning_objects where slug=v.slug;
 if seq is not null then
  if exists(select 1 from facodi.learning_objects where id=seq and object_type='playlist' and published and status='active' and metadata->>'curation_batch'='kf_bioprocess_canoe_sequences_20261129')
    and exists(select 1 from facodi.learning_object_relations where parent_object_id=target and child_object_id=seq and relation_type='contains' and metadata->>'review_status'='approved')
    and (select array_agg(o.source_id order by r.position) from facodi.learning_object_relations r join facodi.learning_objects o on o.id=r.child_object_id where r.parent_object_id=seq and r.relation_type='contains')=v.ids then continue;end if;
  raise exception 'Existing sequence differs: %',v.slug;
 end if;
 insert into facodi.learning_objects(object_type,title,slug,description,language,status,published,source_type,keywords,metadata)
 values('playlist',v.title,v.slug,v.description,v.lang,'active',true,'manual',v.keywords,jsonb_build_object('playlist_type','facodi_owned_editorial_sequence','video_count',cardinality(v.ids),'review_status','metadata_curated_pending_pedagogical_review','curation_batch','kf_bioprocess_canoe_sequences_20261129','metadata_review_only',true,'full_video_review_completed',false,'video_playback_verified',false,'academic_approval_claimed',false,'teacher_approved',false,'copyright_rehosting_allowed',false,'is_youtube_native_playlist',false)) returning id into seq;
 n:=0;
 for item in select * from unnest(v.ids) with ordinality x(vid,pos) loop
  select o.id into strict obj from facodi.learning_objects o where o.object_type='video' and o.source_id=item.vid and o.source_type='youtube' and o.published and o.status='active' and o.language=v.lang and o.source_url='https://www.youtube.com/watch?v='||item.vid and exists(select 1 from facodi.learning_object_relations r where r.parent_object_id=target and r.child_object_id=o.id and r.relation_type='contains' and r.metadata->>'review_status'='approved' and r.metadata->>'curation_batch'='kf_bioprocess_canoe_archaeology_education_20261129') and not exists(select 1 from facodi.kf_youtube_source_health h where h.learning_object_id=o.id and h.consecutive_unavailable_days>=2);
  insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(seq,obj,'contains',item.pos::integer,'metadata_based_educational_curation',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','curation_batch','kf_bioprocess_canoe_sequences_20261129','full_video_reviewed',false,'editorial_approval_only',true));
  n:=n+1;
 end loop;
 if n<>cardinality(v.ids) then raise exception 'Unexpected sequence size';end if;
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(target,seq,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=target and relation_type='contains'),0)+1,'structured_catalog_import',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','correspondence','topic_level_not_official_syllabus','curation_batch','kf_bioprocess_canoe_sequences_20261129','teacher_approved',false,'institutional_approval',false));
 end loop;
end $batch$;
