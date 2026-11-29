-- Original video references; metadata review only.
do $batch$
declare v record; target uuid; obj uuid; response extensions.http_response; evidence jsonb; n integer:=0;
begin
 for v in select * from (values ('psicologia','14521003','76O3rulk844','Lec 10 | MIT 9.00SC Introduction to Psychology, Spring 2011','MIT OpenCourseWare','en','Aula 10 Memory I de John Gabrieli, do MIT OpenCourseWare, sobre sistemas de memória e mecanismos cognitivos. Complemento universitário em inglês, não aplicação diagnóstica.','sistemas de memória'),
('psicologia','14521003','5DWK9a-K6zg','Memória e Aprendizagem: Como o cérebro codifica, consolida e atualiza informações - Dr. Júlio Santos','NeuroWiser','pt-BR','Aula de divulgação profissional sobre codificação, consolidação e diferenças entre memória explícita e implícita. Amostra de curso comercial; apoio conceptual, não orientação clínica.','consolidação da memória')) as x(course_slug,code,vid,title,author,lang,rationale,topic) loop
 select u.learning_object_id into strict target from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects p on p.id=u.learning_object_id where c.slug=v.course_slug and u.code=v.code and u.published and u.status='active' and c.published and c.status='active' and p.published and p.status='active';
 perform pg_advisory_xact_lock(hashtext(v.vid));
 if exists(select 1 from facodi.learning_objects o join facodi.learning_object_relations r on r.child_object_id=o.id where o.source_id=v.vid and r.parent_object_id=target and r.relation_type='contains' and r.metadata->>'curation_batch'='kf_memory_depth_20261129_1719') then n:=n+1;continue;end if;
 if exists(select 1 from facodi.learning_objects where source_id=v.vid or source_url='https://www.youtube.com/watch?v='||v.vid) or exists(select 1 from facodi.youtube_videos where youtube_video_id=v.vid) then raise exception 'Existing canonical identity; reconcile rather than duplicate'; end if;
 select * into response from extensions.http_get('https://www.youtube.com/oembed?url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D'||v.vid||'&format=json');
 if response.status<>200 then raise exception 'Source unavailable: %',v.vid;end if;
 if response.content::jsonb->>'title' is distinct from v.title or response.content::jsonb->>'author_name' is distinct from v.author then raise exception 'Source identity not verified'; end if;
 evidence:=jsonb_build_object('title',v.title,'author',v.author,'method','youtube_oembed','status',200,'checked_at',now());
 insert into facodi.learning_objects(object_type,title,slug,description,language,status,published,source_type,source_id,source_url,keywords,metadata)
 values('video',v.title,'youtube-'||lower(v.vid),v.rationale,v.lang,'active',true,'youtube',v.vid,'https://www.youtube.com/watch?v='||v.vid,array[v.topic],jsonb_build_object('channel',v.author,'source_evidence',evidence,'publication_basis','user_authorized_metadata_based_public_reference','publication_scope','original_youtube_reference','curation_batch','kf_memory_depth_20261129_1719','full_video_reviewed',false,'metadata_review_only',true,'video_playback_verified',false,'academic_approval_claimed',false,'youtube_platform_policy',jsonb_build_object('use','youtube_watch_or_original_embed_when_enabled','license_verified',false,'rehosting_allowed',false))) returning id into obj;
 insert into facodi.youtube_videos(learning_object_id,youtube_video_id,canonical_url,title,channel_title,language,status,metadata)
 values(obj,v.vid,'https://www.youtube.com/watch?v='||v.vid,v.title,v.author,v.lang,'published',jsonb_build_object('source_evidence',evidence,'metadata_review_only',true,'full_video_reviewed',false,'video_playback_verified',false));
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata)
 values(target,obj,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=target and relation_type='contains'),0)+1,'metadata_based_educational_curation',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','source_metadata_verified','youtube_oembed','match_rationale',v.rationale,'full_video_reviewed',false,'curation_batch','kf_memory_depth_20261129_1719','source_evidence_url','https://www.youtube.com/watch?v='||v.vid));
 n:=n+1;end loop;
 if n<>2 then raise exception 'Expected two references';end if;
end $batch$;






-- Extend existing canonical sequences without changing existing membership or ordering.
do $batch$
declare v record; item record; seq uuid; donor uuid; obj uuid; before_ids text[]; n integer; uses integer;
begin
 for v in select * from (values
('facodi-memoria-hipocampo-caso-hm','psicologia','14521003',array['kypA43wfqXE'],array['76O3rulk844','5DWK9a-K6zg'],'Introdução ao caso histórico H.M., aula universitária do MIT sobre sistemas de memória em inglês e aula complementar em português do Brasil sobre codificação e consolidação. Consultar também https://pubmed.ncbi.nlm.nih.gov/25154857/ e https://doi.org/10.1038/ncomms4122. O caso H.M. não sustenta reduzir toda a memória ao hipocampo. A referência NeuroWiser é amostra de formação comercial; sem aplicação diagnóstica ou terapêutica.',3)
 ) x(slug,course_slug,code,expected,add_ids,description,expected_uses) loop
 select p.id into strict seq from facodi.learning_objects p where p.slug=v.slug and p.object_type='playlist' and p.published and p.status='active' and p.metadata->>'playlist_type'='facodi_owned_editorial_sequence' and nullif(p.metadata->>'canonical_playlist_slug','') is null for update;
 perform pg_advisory_xact_lock(hashtext(v.slug));
 select u.learning_object_id into strict donor from facodi.curricular_units u join facodi.courses c on c.id=u.course_id where c.slug=v.course_slug and u.code=v.code and u.published and u.status='active' and c.published and c.status='active';
 if not exists(select 1 from facodi.learning_object_relations r where r.parent_object_id=donor and r.child_object_id=seq and r.relation_type='contains' and r.metadata->>'review_status'='approved') then raise exception 'Donor association changed';end if;
 select array_agg(o.source_id order by r.position) into before_ids from facodi.learning_object_relations r join facodi.learning_objects o on o.id=r.child_object_id where r.parent_object_id=seq and r.relation_type='contains' and o.object_type='video';
 if before_ids is distinct from v.expected then raise exception 'Membership changed: %',v.slug;end if;
 if exists(select 1 from facodi.learning_object_relations r join facodi.learning_objects o on o.id=r.child_object_id where r.parent_object_id=seq and r.relation_type='contains' and not (v.slug='facodi-sea-google-ads-pesquisa' and o.object_type='document' and o.slug='facodi-ficha-analytics-funil-atribuicao' and r.position is null and r.metadata->>'relationship'='original_facodi_practice_worksheet') and (o.object_type<>'video' or not o.published or o.status<>'active' or r.metadata->>'review_status' is distinct from 'approved')) then raise exception 'Existing sequence eligibility changed';end if;
 select count(distinct r.parent_object_id) into uses from facodi.learning_object_relations r join facodi.kf_curricular_depth_rows_v1 d on d.learning_object_id=r.parent_object_id where r.child_object_id=seq and r.relation_type='contains' and r.metadata->>'review_status'='approved';
 if uses<>v.expected_uses then raise exception 'Shared scope changed';end if;
 for item in select * from unnest(v.add_ids) with ordinality x(vid,pos) loop
 select o.id into strict obj from facodi.learning_objects o join facodi.youtube_videos y on y.learning_object_id=o.id and y.youtube_video_id=item.vid and y.status='published' where o.object_type='video' and o.source_id=item.vid and o.source_url='https://www.youtube.com/watch?v='||item.vid and o.published and o.status='active' and o.language in ('pt','pt-PT','pt-BR','en') and exists(select 1 from facodi.learning_object_relations r where r.parent_object_id=donor and r.child_object_id=o.id and r.relation_type='contains' and r.metadata->>'review_status'='approved' and r.metadata->>'review_scope'='title_and_channel_only') and not exists(select 1 from facodi.kf_youtube_source_health h where h.learning_object_id=o.id and h.consecutive_unavailable_days>=2);
 if exists(select 1 from facodi.learning_object_relations where parent_object_id=seq and child_object_id=obj and relation_type='contains') then raise exception 'Already a member';end if;
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(seq,obj,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=seq and relation_type='contains'),0)+1,'metadata_based_educational_curation',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','curation_batch','kf_memory_depth_20261129_1719_append','full_video_reviewed',false,'editorial_approval_only',true,'coverage_claim','partial_only'));
 end loop;
 select count(*) into n from facodi.learning_object_relations r join facodi.learning_objects o on o.id=r.child_object_id where r.parent_object_id=seq and r.relation_type='contains' and o.object_type='video';
 if n<>cardinality(v.expected)+cardinality(v.add_ids) then raise exception 'Unexpected size';end if;
 update facodi.learning_objects set description=v.description, metadata=metadata||jsonb_build_object('video_count',n,'last_depth_enrichment_batch','kf_memory_depth_20261129_1719_append','metadata_review_only',true,'full_video_review_completed',false,'video_playback_verified',false,'academic_approval_claimed',false) where id=seq;
 end loop;
end $batch$;

do $lang$ declare n integer; begin update facodi.learning_objects set language='und' where slug='facodi-memoria-hipocampo-caso-hm' and language='pt' and metadata->>'last_depth_enrichment_batch'='kf_memory_depth_20261129_1719_append'; get diagnostics n=row_count; if n<>1 then raise exception 'Unexpected language change'; end if; end $lang$;
