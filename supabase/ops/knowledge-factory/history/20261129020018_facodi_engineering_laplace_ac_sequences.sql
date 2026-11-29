-- Engineering references and two ordered editorial sequences. Original links only.
do $batch$
declare pr record; vr record; target uuid; seq uuid; child uuid; resp extensions.http_response; ev jsonb; n int:=0; total int:=0;
begin
 perform pg_advisory_xact_lock(hashtext('kf_engineering_laplace_ac_20261129'));
 for pr in select * from (values
 ('140064377','facodi-eec-laplace-aplicacoes','Transformada de Laplace: equações diferenciais e convolução','en','MIT OpenCourseWare','Três aulas de Gilbert Strang sobre transformada de Laplace aplicada a equações de primeira e segunda ordem, funções de transferência e convolução. Complemento à análise matemática da eletrotecnia.',array['9RJml41PFnc','kcLc4FsshO4','WZMQdLW4COQ'],array['Equações de primeira ordem','Equações de segunda ordem','Convolução e resposta ao impulso']),
 ('15241257','facodi-eec-circuitos-ca-fasores','Circuitos em corrente alternada: fasores e impedâncias','pt-BR','Ciência Elétrica','Quatro aulas sobre representação fasorial, impedâncias dos componentes e análise de circuitos em série e paralelo. Complemento aos fundamentos de corrente alternada sinusoidal.',array['tkXx9Szg1QI','Zbgo6gNpDhw','NIMeoSWhNp4','VqP2AxA7Vmc'],array['Fasores','Impedâncias RLC','Circuitos em série','Circuitos em paralelo e admitâncias'])
 ) x(code,slug,title,lang,channel,description,vids,topics) loop
 select u.learning_object_id into strict target from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects o on o.id=u.learning_object_id where u.code=pr.code and c.slug='engenharia-eletrotecnica-computadores' and u.published and c.published and o.published and u.status='active' and c.status='active' and o.status='active';
 if exists(select 1 from facodi.learning_objects where slug=pr.slug or source_id='facodi:kf:'||pr.slug) then raise exception 'Sequence exists'; end if;
 insert into facodi.learning_objects(object_type,title,slug,description,language,status,published,source_type,source_id,keywords,metadata)
 values('playlist',pr.title,pr.slug,pr.description,pr.lang,'active',true,'generated','facodi:kf:'||pr.slug,pr.topics,jsonb_build_object('playlist_type','facodi_owned_editorial_sequence','playlist_owner','FACODI','video_count',cardinality(pr.vids),'item_count',cardinality(pr.vids),'original_publisher',pr.channel,'curation_batch','kf_engineering_laplace_ac_20261129','topics',to_jsonb(pr.topics),'metadata_review_only',true,'teacher_approved',false,'full_video_review_completed',false,'playback_verified',false,'youtube_native_playlist',false,'copyright_rehosting_allowed',false,'official_curriculum_status','supplementary_not_homologated')) returning id into seq;
 n:=0;
 for vr in select * from (values
 ('9RJml41PFnc','Laplace Transform: First Order Equation','Aplicação da transformada a uma equação diferencial linear de primeira ordem.'),
 ('kcLc4FsshO4','Laplace Transform: Second Order Equation','Equações diferenciais de segunda ordem, função de transferência e polos.'),
 ('WZMQdLW4COQ','Laplace Transforms and Convolution','Relação entre convolução e resposta ao impulso de sistemas lineares.'),
 ('tkXx9Szg1QI','Aula 99 – Aplicação dos Fasores em Circuitos Elétricos','Representação fasorial aplicada à análise de circuitos.'),
 ('Zbgo6gNpDhw','Aula 100 - Impedância e Diagrama de Fasores para Resistores, Capacitores e Indutores','Impedância e comportamento de resistores, condensadores e bobinas em regime sinusoidal.'),
 ('NIMeoSWhNp4','Aula 101 - Circuitos em Corrente Alternada em Série | Diagrama Fasorial e de Impedância','Análise de componentes ligados em série usando fasores e impedâncias.'),
 ('VqP2AxA7Vmc','Aula 105 - Circuitos em Corrente Alternada em Paralelo | Diagrama Fasorial e de Admitâncias','Análise em paralelo e representação de admitâncias.')
 ) x(vid,title,description) where vid=any(pr.vids) order by array_position(pr.vids,vid) loop
 perform pg_advisory_xact_lock(hashtext(vr.vid));
 if vr.vid='9RJml41PFnc' then
 select o.id into strict child from facodi.learning_objects o join facodi.youtube_videos y on y.learning_object_id=o.id join facodi.learning_object_relations r on r.child_object_id=o.id and r.parent_object_id=target and r.relation_type='contains' where y.youtube_video_id=vr.vid and y.channel_title=pr.channel and o.published and o.status='active' and y.status='published' and r.metadata->>'review_status'='approved';
 else
 if exists(select 1 from facodi.learning_objects where source_id=vr.vid or source_url='https://www.youtube.com/watch?v='||vr.vid) or exists(select 1 from facodi.youtube_videos where youtube_video_id=vr.vid) then raise exception 'Existing video identity'; end if;
 select * into resp from extensions.http_get('https://www.youtube.com/oembed?url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D'||vr.vid||'&format=json');
 if resp.status<>200 or resp.content::jsonb->>'title' is distinct from vr.title or resp.content::jsonb->>'author_name' is distinct from pr.channel then raise exception 'Source verification failed: %',vr.vid; end if;
 ev:=jsonb_build_object('title',vr.title,'author',pr.channel,'method','youtube_oembed','status',200,'checked_at',now());
 insert into facodi.learning_objects(object_type,title,slug,description,language,status,published,source_type,source_id,source_url,keywords,metadata)
 values('video',vr.title,'youtube-'||lower(vr.vid),vr.description,pr.lang,'active',true,'youtube',vr.vid,'https://www.youtube.com/watch?v='||vr.vid,pr.topics,jsonb_build_object('channel',pr.channel,'source_evidence',ev,'publication_basis','user_authorized_metadata_based_public_reference','publication_scope','original_youtube_reference','curation_batch','kf_engineering_laplace_ac_20261129','full_video_reviewed',false,'metadata_review_only',true,'video_playback_verified',false,'academic_approval_claimed',false,'youtube_platform_policy',jsonb_build_object('use','youtube_watch_or_original_embed_when_enabled','license_verified',false,'rehosting_allowed',false))) returning id into child;
 insert into facodi.youtube_videos(learning_object_id,youtube_video_id,canonical_url,title,channel_title,language,status,metadata) values(child,vr.vid,'https://www.youtube.com/watch?v='||vr.vid,vr.title,pr.channel,pr.lang,'published',jsonb_build_object('source_evidence',ev,'metadata_review_only',true,'full_video_reviewed',false,'video_playback_verified',false));
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(target,child,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=target and relation_type='contains'),0)+1,'metadata_based_educational_curation',jsonb_build_object('review_status','approved','review_scope','title_and_channel_only','source_metadata_verified','youtube_oembed','match_rationale',vr.description,'full_video_reviewed',false,'curation_batch','kf_engineering_laplace_ac_20261129','source_evidence_url','https://www.youtube.com/watch?v='||vr.vid));
 total:=total+1;
 end if;
 n:=n+1;
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(seq,child,'contains',n,'metadata_based_educational_curation',jsonb_build_object('review_status','approved','review_scope','title_and_channel_only','source_video_id',vr.vid,'curation_batch','kf_engineering_laplace_ac_20261129','editorially_curated',true,'teacher_approved',false,'full_video_reviewed',false));
 end loop;
 if n<>cardinality(pr.vids) then raise exception 'Unexpected sequence cardinality'; end if;
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(target,seq,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=target and relation_type='contains'),0)+1,'metadata_based_educational_curation',jsonb_build_object('review_status','approved','review_scope','title_and_channel_only','curation_batch','kf_engineering_laplace_ac_20261129','editorial_match_rationale',pr.description,'teacher_approved',false,'full_video_reviewed',false));
 end loop;
 if total<>6 then raise exception 'Expected six new references'; end if;
end $batch$;