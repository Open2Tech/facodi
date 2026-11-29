-- Complementary original video references, not full-content or professional validation.
do $batch$
declare v record; target uuid; obj uuid; response extensions.http_response; evidence jsonb; n integer:=0;
begin
 for v in select * from (values
 ('16851143','EFHVvHU0Cuw','Desvendando o passado pelo prato: alimentação e Arqueologia na prática.','LECA - UNIPAMPA','pt-BR','Palestra de extensão universitária sobre alimentação e arqueologia, com historiadora da UFRJ. Complementa a interpretação das práticas alimentares do passado através de fontes arqueológicas e históricas.','arqueologia da alimentação'),
 ('16851143','YANX8yKKMMQ','I SBA. Mesa Redonda 2:  Dieta e produção de alimentos','Laboratório de Arqueobotânica e Paisagem','pt-BR','Mesa do I Simpósio Brasileiro de Arqueobotânica, documentada no programa do Museu Nacional/UFRJ, sobre dietas, produção alimentar e evidência vegetal em contextos arqueológicos. Complementa métodos de estudo da alimentação, sem substituir a formação prática.','arqueobotânica'),
 ('16851123','JkN7rNFI6Eo','Casa de Taipa de Pilão e Tijolo de Adobe','Bioestrutura Engenharia','pt-BR','Registo profissional de uma construção em taipa e adobe no Brasil. Permite distinguir dois sistemas de construção em terra e comparar técnicas com a tradição algarvia; não constitui projeto, instrução estrutural ou recomendação de intervenção em património.','construção tradicional')
 ) as x(code,vid,title,author,lang,rationale,topic) loop
 select u.learning_object_id into strict target from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects p on p.id=u.learning_object_id
 where c.slug='patrimonio-cultural-arqueologia' and u.code=v.code and u.published and u.status='active' and c.published and c.status='active' and p.published and p.status='active';
 perform pg_advisory_xact_lock(hashtext(v.vid));
 if exists(select 1 from facodi.learning_objects o join facodi.learning_object_relations r on r.child_object_id=o.id where o.source_id=v.vid and r.parent_object_id=target and r.relation_type='contains' and r.metadata->>'curation_batch'='kf_archaeology_food_earth_20261129') then n:=n+1;continue;end if;
 if exists(select 1 from facodi.learning_objects where source_id=v.vid or source_url='https://www.youtube.com/watch?v='||v.vid) or exists(select 1 from facodi.youtube_videos where youtube_video_id=v.vid) then raise exception 'Existing canonical identity; reconcile rather than duplicate'; end if;
 select * into response from extensions.http_get('https://www.youtube.com/oembed?url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D'||v.vid||'&format=json');
 if response.status<>200 then raise exception 'Source unavailable: %',v.vid;end if;
 if response.content::jsonb->>'title' is distinct from v.title or response.content::jsonb->>'author_name' is distinct from v.author then raise exception 'Source identity not verified'; end if;
 evidence:=jsonb_build_object('title',v.title,'author',v.author,'method','youtube_oembed','status',200,'checked_at',now());
 insert into facodi.learning_objects(object_type,title,slug,description,language,status,published,source_type,source_id,source_url,keywords,metadata)
 values('video',v.title,'youtube-'||lower(v.vid),v.rationale,v.lang,'active',true,'youtube',v.vid,'https://www.youtube.com/watch?v='||v.vid,array[v.topic],jsonb_build_object('channel',v.author,'source_evidence',evidence,'publication_basis','user_authorized_metadata_based_public_reference','publication_scope','original_youtube_reference','curation_batch','kf_archaeology_food_earth_20261129','full_video_reviewed',false,'metadata_review_only',true,'video_playback_verified',false,'academic_approval_claimed',false,'youtube_platform_policy',jsonb_build_object('use','youtube_watch_or_original_embed_when_enabled','license_verified',false,'rehosting_allowed',false))) returning id into obj;
 insert into facodi.youtube_videos(learning_object_id,youtube_video_id,canonical_url,title,channel_title,language,status,metadata)
 values(obj,v.vid,'https://www.youtube.com/watch?v='||v.vid,v.title,v.author,v.lang,'published',jsonb_build_object('source_evidence',evidence,'metadata_review_only',true,'full_video_reviewed',false,'video_playback_verified',false));
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata)
 values(target,obj,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=target and relation_type='contains'),0)+1,'metadata_based_educational_curation',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','source_metadata_verified','youtube_oembed','match_rationale',v.rationale,'full_video_reviewed',false,'curation_batch','kf_archaeology_food_earth_20261129','source_evidence_url','https://www.youtube.com/watch?v='||v.vid));
 n:=n+1;
 end loop;
 if n<>3 then raise exception 'Expected three references';end if;
end $batch$;