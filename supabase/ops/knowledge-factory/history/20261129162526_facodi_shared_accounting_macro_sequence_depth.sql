-- Original video references; metadata review only.
do $batch$
declare v record; target uuid; obj uuid; response extensions.http_response; evidence jsonb; n integer:=0;
begin
 for v in select * from (values ('economia','14401010','q1PlZHVmpc4','Economia monetária - Política monetária: operacionalização e instrumentos','Fábio Henrique Bittes Terra','pt-BR','Aula de 2021 sobre objetivos e instrumentos de política monetária, operações de mercado aberto e taxas de juro. Complemento conceptual, com contexto brasileiro; comparar com o Eurosistema.','política monetária'),
('economia','14401010','axOkbdz6Z4U','Ep. 61 | O que muda na sua vida quando o Banco Central Europeu mexe nas taxas de juro?','Banco de Portugal','pt-PT','Referência institucional do Banco de Portugal sobre a transmissão das taxas diretoras do BCE. Contextualização portuguesa, não informação sobre taxas atuais nem aconselhamento financeiro.','transmissão monetária')) as x(course_slug,code,vid,title,author,lang,rationale,topic) loop
 select u.learning_object_id into strict target from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects p on p.id=u.learning_object_id where c.slug=v.course_slug and u.code=v.code and u.published and u.status='active' and c.published and c.status='active' and p.published and p.status='active';
 perform pg_advisory_xact_lock(hashtext(v.vid));
 if exists(select 1 from facodi.learning_objects o join facodi.learning_object_relations r on r.child_object_id=o.id where o.source_id=v.vid and r.parent_object_id=target and r.relation_type='contains' and r.metadata->>'curation_batch'='kf_shared_depth_accounting_macro_20261129_1626') then n:=n+1;continue;end if;
 if exists(select 1 from facodi.learning_objects where source_id=v.vid or source_url='https://www.youtube.com/watch?v='||v.vid) or exists(select 1 from facodi.youtube_videos where youtube_video_id=v.vid) then raise exception 'Existing canonical identity; reconcile rather than duplicate'; end if;
 select * into response from extensions.http_get('https://www.youtube.com/oembed?url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D'||v.vid||'&format=json');
 if response.status<>200 then raise exception 'Source unavailable: %',v.vid;end if;
 if response.content::jsonb->>'title' is distinct from v.title or response.content::jsonb->>'author_name' is distinct from v.author then raise exception 'Source identity not verified'; end if;
 evidence:=jsonb_build_object('title',v.title,'author',v.author,'method','youtube_oembed','status',200,'checked_at',now());
 insert into facodi.learning_objects(object_type,title,slug,description,language,status,published,source_type,source_id,source_url,keywords,metadata)
 values('video',v.title,'youtube-'||lower(v.vid),v.rationale,v.lang,'active',true,'youtube',v.vid,'https://www.youtube.com/watch?v='||v.vid,array[v.topic],jsonb_build_object('channel',v.author,'source_evidence',evidence,'publication_basis','user_authorized_metadata_based_public_reference','publication_scope','original_youtube_reference','curation_batch','kf_shared_depth_accounting_macro_20261129_1626','full_video_reviewed',false,'metadata_review_only',true,'video_playback_verified',false,'academic_approval_claimed',false,'youtube_platform_policy',jsonb_build_object('use','youtube_watch_or_original_embed_when_enabled','license_verified',false,'rehosting_allowed',false))) returning id into obj;
 insert into facodi.youtube_videos(learning_object_id,youtube_video_id,canonical_url,title,channel_title,language,status,metadata)
 values(obj,v.vid,'https://www.youtube.com/watch?v='||v.vid,v.title,v.author,v.lang,'published',jsonb_build_object('source_evidence',evidence,'metadata_review_only',true,'full_video_reviewed',false,'video_playback_verified',false));
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata)
 values(target,obj,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=target and relation_type='contains'),0)+1,'metadata_based_educational_curation',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','source_metadata_verified','youtube_oembed','match_rationale',v.rationale,'full_video_reviewed',false,'curation_batch','kf_shared_depth_accounting_macro_20261129_1626','source_evidence_url','https://www.youtube.com/watch?v='||v.vid));
 n:=n+1;end loop;
 if n<>2 then raise exception 'Expected two references';end if;
end $batch$;
-- Extend existing canonical sequences without changing existing membership or ordering.
do $batch$
declare v record; item record; seq uuid; donor uuid; obj uuid; before_ids text[]; n integer; uses integer;
begin
 for v in select * from (values
 ('facodi-contabilidade-financeira-metodo-digrafico','ctesp-contabilidade','18021027',array['Ze_JtkEeWLE','HPmOrhYwfuE'],array['KFTsVIqySpE'],'Três aulas públicas de Miguel Fragoso, da CERTFORM, em português de Portugal: introdução à movimentação de contas, análise das demonstrações financeiras e ligação entre balancete, balanço, resultados e fluxos de caixa. Os vídeos podem divulgar formação paga; são utilizadas apenas referências públicas. Consultar SNC vigente.'),
 ('facodi-macroeconomia-is-lm-politica-orcamental','economia','14401010',array['EAvCWs__uSY','h4cQxDgot90'],array['q1PlZHVmpc4','axOkbdz6Z4U'],'Aulas de Fábio Henrique Bittes Terra sobre modelo IS-LM, política orçamental e instrumentos de política monetária, complementadas por uma referência do Banco de Portugal sobre transmissão das taxas diretoras do BCE. Comparar os exemplos brasileiros com a economia portuguesa e a área do euro. Apoio conceptual parcial, não informação sobre taxas atuais.')
 ) x(slug,course_slug,code,expected,add_ids,description) loop
 select p.id into strict seq from facodi.learning_objects p where p.slug=v.slug and p.object_type='playlist' and p.published and p.status='active' and p.metadata->>'playlist_type'='facodi_owned_editorial_sequence' and nullif(p.metadata->>'canonical_playlist_slug','') is null for update;
 perform pg_advisory_xact_lock(hashtext(v.slug));
 select u.learning_object_id into strict donor from facodi.curricular_units u join facodi.courses c on c.id=u.course_id where c.slug=v.course_slug and u.code=v.code and u.published and u.status='active' and c.published and c.status='active';
 if not exists(select 1 from facodi.learning_object_relations r where r.parent_object_id=donor and r.child_object_id=seq and r.relation_type='contains' and r.metadata->>'review_status'='approved') then raise exception 'Donor association changed';end if;
 select array_agg(o.source_id order by r.position) into before_ids from facodi.learning_object_relations r join facodi.learning_objects o on o.id=r.child_object_id where r.parent_object_id=seq and r.relation_type='contains';
 if before_ids is distinct from v.expected then raise exception 'Membership changed: %',v.slug;end if;
 if exists(select 1 from facodi.learning_object_relations r join facodi.learning_objects o on o.id=r.child_object_id where r.parent_object_id=seq and r.relation_type='contains' and (o.object_type<>'video' or not o.published or o.status<>'active' or r.metadata->>'review_status' is distinct from 'approved')) then raise exception 'Existing sequence eligibility changed';end if;
 select count(distinct r.parent_object_id) into uses from facodi.learning_object_relations r join facodi.kf_curricular_depth_rows_v1 d on d.learning_object_id=r.parent_object_id where r.child_object_id=seq and r.relation_type='contains' and r.metadata->>'review_status'='approved';
 if uses<>9 then raise exception 'Shared scope changed';end if;
 for item in select * from unnest(v.add_ids) with ordinality x(vid,pos) loop
 select o.id into strict obj from facodi.learning_objects o join facodi.youtube_videos y on y.learning_object_id=o.id and y.youtube_video_id=item.vid and y.status='published' where o.object_type='video' and o.source_id=item.vid and o.source_url='https://www.youtube.com/watch?v='||item.vid and o.published and o.status='active' and o.language in ('pt','pt-PT','pt-BR') and exists(select 1 from facodi.learning_object_relations r where r.parent_object_id=donor and r.child_object_id=o.id and r.relation_type='contains' and r.metadata->>'review_status'='approved' and r.metadata->>'review_scope'='title_and_channel_only') and not exists(select 1 from facodi.kf_youtube_source_health h where h.learning_object_id=o.id and h.consecutive_unavailable_days>=2);
 if exists(select 1 from facodi.learning_object_relations where parent_object_id=seq and child_object_id=obj and relation_type='contains') then raise exception 'Already a member';end if;
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(seq,obj,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=seq and relation_type='contains'),0)+1,'metadata_based_educational_curation',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','curation_batch','kf_shared_depth_accounting_macro_20261129_1626_append','full_video_reviewed',false,'editorial_approval_only',true,'coverage_claim','partial_only'));
 end loop;
 select count(*) into n from facodi.learning_object_relations where parent_object_id=seq and relation_type='contains';
 if n<>cardinality(v.expected)+cardinality(v.add_ids) then raise exception 'Unexpected size';end if;
 update facodi.learning_objects set description=v.description, metadata=metadata||jsonb_build_object('video_count',n,'last_depth_enrichment_batch','kf_shared_depth_accounting_macro_20261129_1626_append','metadata_review_only',true,'full_video_review_completed',false,'video_playback_verified',false,'academic_approval_claimed',false) where id=seq;
 end loop;
end $batch$;
