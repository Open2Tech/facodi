-- Organize existing public videos into canonical complementary sequences; no new video identities.
do $batch$
declare pr record; uc record; vr record; seq uuid; target uuid; child uuid; n int; mapped int:=0;
begin
 perform pg_advisory_xact_lock(hashtext('kf_ufes_research_literature_20261129'));
 for pr in select * from (values
 ('facodi-ufes-pesquisa-planeamento','Pesquisa científica: projeto, planeamento e métodos','pt-BR','UNIVESP','Três aulas de metodologia científica: introdução ao projeto, planeamento e tipos de pesquisa para artigos. Fundamentos gerais complementares à investigação em Letras.',array['LET13952','LET13932'],array['rls5vAu_DcU','8VHW9mbL2LE','dDd5l8LGsqA'],array['Projeto de pesquisa','Planeamento científico','Tipos de pesquisa']),
 ('facodi-ufes-tcc-execucao','TCC: do projeto à apresentação','pt-BR','UNIVESP','Três aulas sobre consolidação do projeto, organização e execução do trabalho e preparação da apresentação final. Complementar às orientações institucionais da UFES.',array['LET13932'],array['ghAb-jhee0M','7fpnzYf1_AU','R2Bl3y9XaJw'],array['Consolidação do projeto','Execução do trabalho','Apresentação final']),
 ('facodi-ufes-literatura-afro-americana','Literatura afro-americana: identidade, memória e sociedade','en','CrashCourse','Seis aulas de análise literária sobre autores afro-americanos, da Harlem Renaissance a obras de Zora Neale Hurston, Ralph Ellison, Toni Morrison e Octavia Butler. Percurso complementar, sem substituir a leitura integral das obras.',array['LET13960'],array['ir0URpI9nKQ','4kF0U8kIMp4','hvfs4jIYHrI','6lQyPgaakY4','eAHYT5gIPZg','6iVGuMyKFgA'],array['Harlem Renaissance','Identidade e voz narrativa','Visibilidade e exclusão','Memória histórica','Comunidade e relações sociais','Futuros distópicos'])
 ) as x(slug,title,lang,channel,description,codes,vids,topics) loop
 if exists(select 1 from facodi.learning_objects where slug=pr.slug or source_id='facodi:ufes:'||pr.slug) then raise exception 'Existing sequence identity: %',pr.slug; end if;
 insert into facodi.learning_objects(object_type,title,slug,description,language,status,published,source_type,source_id,keywords,metadata)
 values('playlist',pr.title,pr.slug,pr.description,pr.lang,'active',true,'generated','facodi:ufes:'||pr.slug,pr.topics,jsonb_build_object('playlist_type','facodi_owned_editorial_sequence','playlist_owner','FACODI','video_count',cardinality(pr.vids),'item_count',cardinality(pr.vids),'original_publisher',pr.channel,'curation_batch','kf_ufes_research_literature_20261129','topics',to_jsonb(pr.topics),'metadata_review_only',true,'teacher_approved',false,'full_video_review_completed',false,'playback_verified',false,'youtube_native_playlist',false,'copyright_rehosting_allowed',false,'official_curriculum_status','supplementary_not_homologated')) returning id into seq;
 n:=0;
 for vr in select vid,pos from unnest(pr.vids) with ordinality as t(vid,pos) loop
 select o.id into strict child from facodi.learning_objects o join facodi.youtube_videos y on y.learning_object_id=o.id where o.source_id=vr.vid and o.object_type='video' and o.published and o.status='active' and y.status='published' and y.youtube_video_id=vr.vid and y.channel_title=pr.channel
 and (select count(distinct u.code) from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_object_relations r on r.parent_object_id=u.learning_object_id and r.child_object_id=o.id and r.relation_type='contains' where c.slug='ufes-letras-ingles' and u.code=any(pr.codes) and u.published and u.status='active' and r.metadata->>'review_status'='approved')=cardinality(pr.codes);
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(seq,child,'contains',vr.pos,'metadata_based_educational_curation',jsonb_build_object('review_status','approved','review_scope','title_and_channel_only','source_video_id',vr.vid,'curation_batch','kf_ufes_research_literature_20261129','editorially_curated',true,'teacher_approved',false,'full_video_reviewed',false));
 n:=n+1;
 end loop;
 if n<>cardinality(pr.vids) then raise exception 'Unexpected sequence count'; end if;
 for uc in select code from unnest(pr.codes) x(code) loop
 select u.learning_object_id into strict target from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects o on o.id=u.learning_object_id where u.code=uc.code and c.slug='ufes-letras-ingles' and u.published and c.published and o.published and u.status='active' and c.status='active' and o.status='active';
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(target,seq,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=target and relation_type='contains'),0)+1,'metadata_based_educational_curation',jsonb_build_object('review_status','approved','review_scope','title_and_channel_only','curation_batch','kf_ufes_research_literature_20261129','editorial_match_rationale','Todos os vídeos já associados e aprovados na UC; organização temática complementar.','teacher_approved',false,'full_video_reviewed',false));
 mapped:=mapped+1;
 end loop;
 end loop;
 if mapped<>4 then raise exception 'Expected four curricular associations'; end if;
end $batch$;