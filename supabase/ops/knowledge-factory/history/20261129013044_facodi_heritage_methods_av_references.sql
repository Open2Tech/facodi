-- Original public video references; metadata review, not full playback or teacher approval.
do $batch$
declare v record; target uuid; obj uuid; response extensions.http_response; evidence jsonb; linked integer:=0;
begin
 for v in select * from (values
 ('patrimonio-cultural-arqueologia','16851030','yRvzEtN1NTo','Zooarqueologia: que histórias contam os bichos? Uma conversa com Cleia Detry','Museu do Dinheiro','pt','Entrevista institucional sobre a identificação de vestígios faunísticos numa escavação em Lisboa. Complementa o estudo da interpretação arqueofaunística e das relações entre humanos e animais; não substitui os protocolos laboratoriais.'),
 ('ctesp-desenho-modelacao-digital','18431009','nMV6ekiU2AA','Fotogrametría Digital para el Estudio y la Difusión del Patrimonio','UNIARQ FLUL','es','Aula aberta de arqueologia sobre fotogrametria digital aplicada ao estudo e divulgação do património. Complementa os métodos de levantamento e registo digital de bens e edifícios; não substitui a formação prática de inventariação.')
 ) as x(course,code,vid,title,author,lang,rationale) loop
 select u.learning_object_id into strict target from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects p on p.id=u.learning_object_id
 where c.slug=v.course and u.code=v.code and u.published and u.status='active' and c.published and c.status='active' and p.published and p.status='active';
 perform pg_advisory_xact_lock(hashtext(v.vid));
 if exists(select 1 from facodi.learning_objects where source_id=v.vid or source_url='https://www.youtube.com/watch?v='||v.vid) or exists(select 1 from facodi.youtube_videos where youtube_video_id=v.vid) then raise exception 'Existing canonical identity; reconcile rather than duplicate'; end if;
 select * into response from extensions.http_get('https://www.youtube.com/oembed?url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D'||v.vid||'&format=json');
 if response.status<>200 or response.content::jsonb->>'title' is distinct from v.title or response.content::jsonb->>'author_name' is distinct from v.author then raise exception 'Source identity not verified'; end if;
 evidence:=jsonb_build_object('title',v.title,'author',v.author,'method','youtube_oembed','status',200,'checked_at',now());
 insert into facodi.learning_objects(object_type,title,slug,description,language,status,published,source_type,source_id,source_url,keywords,metadata)
 values('video',v.title,'youtube-'||lower(v.vid),v.rationale,v.lang,'active',true,'youtube',v.vid,'https://www.youtube.com/watch?v='||v.vid,array['património','arqueologia'],jsonb_build_object('channel',v.author,'source_evidence',evidence,'publication_basis','user_authorized_metadata_based_public_reference','publication_scope','original_youtube_reference','curation_batch','kf_heritage_methods_av_20261129','full_video_reviewed',false,'metadata_review_only',true,'video_playback_verified',false,'academic_approval_claimed',false,'youtube_platform_policy',jsonb_build_object('use','youtube_watch_or_original_embed_when_enabled','license_verified',false,'rehosting_allowed',false))) returning id into obj;
 insert into facodi.youtube_videos(learning_object_id,youtube_video_id,canonical_url,title,channel_title,language,status,metadata)
 values(obj,v.vid,'https://www.youtube.com/watch?v='||v.vid,v.title,v.author,v.lang,'published',jsonb_build_object('source_evidence',evidence,'metadata_review_only',true,'full_video_reviewed',false,'video_playback_verified',false));
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata)
 values(target,obj,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=target and relation_type='contains'),0)+1,'metadata_based_educational_curation',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','source_metadata_verified','youtube_oembed','match_rationale',v.rationale,'full_video_reviewed',false,'curation_batch','kf_heritage_methods_av_20261129','source_evidence_url','https://www.youtube.com/watch?v='||v.vid));
 linked:=linked+1;
 end loop;
 if linked<>2 then raise exception 'Expected two relations'; end if;
end $batch$;