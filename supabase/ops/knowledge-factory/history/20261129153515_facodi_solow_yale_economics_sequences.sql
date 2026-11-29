-- Original video references; metadata review only.
do $batch$
declare v record; target uuid; obj uuid; response extensions.http_response; evidence jsonb; n integer:=0;
begin
 for v in select * from (values ('economia','14401015','IqUuxEQUt4I','The Solow Model 1 - Introduction','Marginal Revolution University','en','Introdução ao modelo de Solow, acumulação de capital e crescimento económico. Complemento conceptual de macroeconomia.','modelo de Solow'),
('economia','14401015','LQR7rO-I96A','The Solow Model and the Steady State','Marginal Revolution University','en','O modelo de Solow e o estado estacionário: investimento, depreciação e acumulação de capital.','estado estacionário'),
('economia','14401015','-yPDlowSL1w','The Solow Model and Ideas','Marginal Revolution University','en','O papel das ideias, inovação e progresso tecnológico no crescimento económico de longo prazo.','crescimento e inovação'),
('economia','14401016','nM3rTU927io','1. Introduction: five first lessons','YaleCourses','en','Aula 1 do curso ECON 159 de Ben Polak: estratégias, resultados, dominância, dilema do prisioneiro e coordenação. Referência académica original.','teoria dos jogos'),
('economia','14401016','Ac2vCCuf8-s','5. Nash equilibrium: bad fashion and bank runs','YaleCourses','en','Aula 5 do curso ECON 159: definição de equilíbrio de Nash, dominância e coordenação. Seleção complementar não equivalente ao curso integral.','equilíbrio de Nash')) as x(course_slug,code,vid,title,author,lang,rationale,topic) loop
 select u.learning_object_id into strict target from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects p on p.id=u.learning_object_id where c.slug=v.course_slug and u.code=v.code and u.published and u.status='active' and c.published and c.status='active' and p.published and p.status='active';
 perform pg_advisory_xact_lock(hashtext(v.vid));
 if exists(select 1 from facodi.learning_objects o join facodi.learning_object_relations r on r.child_object_id=o.id where o.source_id=v.vid and r.parent_object_id=target and r.relation_type='contains' and r.metadata->>'curation_batch'='kf_solow_yale_20261129_1536') then n:=n+1;continue;end if;
 if exists(select 1 from facodi.learning_objects where source_id=v.vid or source_url='https://www.youtube.com/watch?v='||v.vid) or exists(select 1 from facodi.youtube_videos where youtube_video_id=v.vid) then raise exception 'Existing canonical identity; reconcile rather than duplicate'; end if;
 select * into response from extensions.http_get('https://www.youtube.com/oembed?url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D'||v.vid||'&format=json');
 if response.status<>200 then raise exception 'Source unavailable: %',v.vid;end if;
 if response.content::jsonb->>'title' is distinct from v.title or response.content::jsonb->>'author_name' is distinct from v.author then raise exception 'Source identity not verified'; end if;
 evidence:=jsonb_build_object('title',v.title,'author',v.author,'method','youtube_oembed','status',200,'checked_at',now());
 insert into facodi.learning_objects(object_type,title,slug,description,language,status,published,source_type,source_id,source_url,keywords,metadata)
 values('video',v.title,'youtube-'||lower(v.vid),v.rationale,v.lang,'active',true,'youtube',v.vid,'https://www.youtube.com/watch?v='||v.vid,array[v.topic],jsonb_build_object('channel',v.author,'source_evidence',evidence,'publication_basis','user_authorized_metadata_based_public_reference','publication_scope','original_youtube_reference','curation_batch','kf_solow_yale_20261129_1536','full_video_reviewed',false,'metadata_review_only',true,'video_playback_verified',false,'academic_approval_claimed',false,'youtube_platform_policy',jsonb_build_object('use','youtube_watch_or_original_embed_when_enabled','license_verified',false,'rehosting_allowed',false))) returning id into obj;
 insert into facodi.youtube_videos(learning_object_id,youtube_video_id,canonical_url,title,channel_title,language,status,metadata)
 values(obj,v.vid,'https://www.youtube.com/watch?v='||v.vid,v.title,v.author,v.lang,'published',jsonb_build_object('source_evidence',evidence,'metadata_review_only',true,'full_video_reviewed',false,'video_playback_verified',false));
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata)
 values(target,obj,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=target and relation_type='contains'),0)+1,'metadata_based_educational_curation',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','source_metadata_verified','youtube_oembed','match_rationale',v.rationale,'full_video_reviewed',false,'curation_batch','kf_solow_yale_20261129_1536','source_evidence_url','https://www.youtube.com/watch?v='||v.vid));
 n:=n+1;end loop;
 if n<>5 then raise exception 'Expected five references';end if;
end $batch$;






-- Reuse existing approved video objects; create two coherent editorial sequences.
do $batch$
declare v record; item record; target uuid; seq uuid; obj uuid; n integer; donor uuid;
begin
 for v in select * from (values ('economia','14401015','facodi-macroeconomia-solow-crescimento','Macroeconomia — modelo de Solow e crescimento económico','Três aulas em inglês da Marginal Revolution University, da introdução ao estado estacionário e ao papel das ideias. Complemento parcial ao crescimento económico, sem cobrir todos os modelos e a macroeconomia aberta.','en',array['IqUuxEQUt4I','LQR7rO-I96A','-yPDlowSL1w'],array['Macroeconomia','Solow','Crescimento económico']),
('economia','14401016','facodi-microeconomia-teoria-jogos-nash-yale','Microeconomia II — teoria dos jogos e equilíbrio de Nash','Duas aulas originais de Ben Polak (Yale ECON 159), em inglês, sobre fundamentos da decisão estratégica e equilíbrio de Nash. Seleção temática complementar, não curso completo.','en',array['nM3rTU927io','Ac2vCCuf8-s'],array['Microeconomia','Teoria dos jogos','Equilíbrio de Nash'])) x(course_slug,code,slug,title,description,lang,ids,keywords) loop
 select u.learning_object_id into strict target from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects p on p.id=u.learning_object_id where c.slug=v.course_slug and u.code=v.code and u.published and u.status='active' and c.published and c.status='active' and p.published and p.status='active';
 perform pg_advisory_xact_lock(hashtext(v.slug));
 if exists(select 1 from facodi.learning_objects where slug=v.slug) then raise exception 'Sequence already exists: %',v.slug;end if;
 if exists(select 1 from facodi.learning_objects p where p.object_type='playlist' and p.published and p.status='active' and p.metadata->>'playlist_type'='facodi_owned_editorial_sequence' and (select array_agg(o.source_id order by o.source_id) from facodi.learning_object_relations r join facodi.learning_objects o on o.id=r.child_object_id where r.parent_object_id=p.id and r.relation_type='contains')=(select array_agg(z order by z) from unnest(v.ids) z)) then raise exception 'Identical existing sequence: %',v.slug;end if;
 insert into facodi.learning_objects(object_type,title,slug,description,language,status,published,source_type,keywords,metadata)
 values('playlist',v.title,v.slug,v.description,v.lang,'active',true,'manual',v.keywords,jsonb_build_object('playlist_type','facodi_owned_editorial_sequence','video_count',cardinality(v.ids),'review_status','metadata_curated_pending_pedagogical_review','curation_batch','kf_solow_yale_20261129_1536_sequences','metadata_review_only',true,'full_video_review_completed',false,'video_playback_verified',false,'academic_approval_claimed',false,'teacher_approved',false,'copyright_rehosting_allowed',false,'is_youtube_native_playlist',false,'mixed_language',v.lang='und')) returning id into seq;
 n:=0;
 for item in select * from unnest(v.ids) with ordinality x(vid,pos) loop
 select o.id into strict obj from facodi.learning_objects o join facodi.youtube_videos y on y.learning_object_id=o.id and y.youtube_video_id=item.vid and y.status='published' where o.object_type='video' and o.source_id=item.vid and o.published and o.status='active' and o.source_url='https://www.youtube.com/watch?v='||item.vid and (o.language=v.lang or (v.lang='pt' and o.language in ('pt','pt-PT','pt-BR')) or (v.lang='und' and o.language in ('pt','pt-PT','und'))) and exists(select 1 from facodi.learning_object_relations r where r.parent_object_id=target and r.child_object_id=o.id and r.relation_type='contains' and r.metadata->>'review_status'='approved' and r.metadata->>'review_scope'='title_and_channel_only') and not exists(select 1 from facodi.kf_youtube_source_health h where h.learning_object_id=o.id and h.consecutive_unavailable_days>=2);
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(seq,obj,'contains',item.pos::integer,'metadata_based_educational_curation',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','curation_batch','kf_solow_yale_20261129_1536_sequences','full_video_reviewed',false,'editorial_approval_only',true));
 n:=n+1;
 end loop;
 if n<>cardinality(v.ids) then raise exception 'Unexpected sequence size';end if;
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(target,seq,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=target and relation_type='contains'),0)+1,'structured_catalog_import',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','correspondence','topic_level_not_official_syllabus','curation_batch','kf_solow_yale_20261129_1536_sequences','teacher_approved',false,'institutional_approval',false));
 end loop;
 end $batch$;
-- Reuse reviewed canonical sequences; topic-level coverage only.
do $batch$
declare v record; target uuid; donor uuid; seq uuid; n integer;
begin
 for v in select * from (values
('economia','14401025','economia','14401015','facodi-macroeconomia-solow-crescimento',3,'Modelo de Solow, acumulação de capital e inovação: complemento diretamente pertinente ao crescimento económico, não cobre Harrod-Domar ou AK.')
 ) x(target_course,target_code,donor_course,donor_code,slug,expected,rationale) loop
 select u.learning_object_id into strict target from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects o on o.id=u.learning_object_id where c.slug=v.target_course and u.code=v.target_code and c.published and u.published and o.published and c.status='active' and u.status='active' and o.status='active';
 select u.learning_object_id into strict donor from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects o on o.id=u.learning_object_id where c.slug=v.donor_course and u.code=v.donor_code and c.published and u.published and o.published and c.status='active' and u.status='active' and o.status='active';
 perform pg_advisory_xact_lock(hashtext(target::text));
 if exists(select 1 from facodi.kf_curricular_depth_rows_v1 where learning_object_id=target and editorial>0) then continue; end if;
 select p.id into strict seq from facodi.learning_objects p where p.slug=v.slug and p.object_type='playlist' and p.published and p.status='active' and p.metadata->>'playlist_type'='facodi_owned_editorial_sequence' and nullif(p.metadata->>'canonical_playlist_slug','') is null and exists(select 1 from facodi.learning_object_relations r where r.parent_object_id=donor and r.child_object_id=p.id and r.relation_type='contains' and r.metadata->>'review_status'='approved');
 select count(*) into n from facodi.learning_object_relations r where r.parent_object_id=seq and r.relation_type='contains';
 if n<>v.expected or exists(select 1 from facodi.learning_object_relations r join facodi.learning_objects o on o.id=r.child_object_id where r.parent_object_id=seq and r.relation_type='contains' and (o.object_type not in ('video','external_resource') or not o.published or o.status<>'active' or r.metadata->>'review_status' is distinct from 'approved' or exists(select 1 from facodi.kf_youtube_source_health h where h.learning_object_id=o.id and h.consecutive_unavailable_days>=2))) then raise exception 'Sequence eligibility changed: %',v.slug;end if;
 if exists(select 1 from facodi.learning_object_relations where parent_object_id=target and child_object_id=seq and relation_type='contains') then continue;end if;
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata)
 values(target,seq,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=target and relation_type='contains'),0)+1,'existing_public_playlist_mapping',jsonb_build_object('review_status','approved','review_scope','title_and_channel_only','editorial_match_rationale',v.rationale,'curation_batch','kf_solow_yale_20261129_1536_reuse','teacher_approved',false,'full_video_reviewed',false,'reuses_canonical_sequence',true,'coverage_claim','partial_only','academic_equivalence_claimed',false,'source_course_slug',v.donor_course,'source_unit_code',v.donor_code));
 end loop;
end $batch$;
