-- Reuse existing conceptual sequences; preserve canonical identities and learner progress.
do $batch$
declare v record; target uuid; donor uuid; seq uuid; b constant text:='kf_economics_biochemistry_reuse_20261129';
begin
 for v in select * from (values
 ('matematica-aplicada-economia-gestao','18391017','economia','14401016','8c7bfa45-00d3-44e1-8cf3-20ed52b1fcb4'::uuid,2,'Ambas as UCs incluem teoria dos jogos e equilíbrio geral; a sequência Yale complementa a decisão estratégica e o equilíbrio de Nash.'),
 ('matematica-aplicada-economia-gestao','18391018','economia','14401015','a5e97fe8-94f9-4bcd-be93-e264eed6e66d'::uuid,3,'Ambas as UCs incluem crescimento económico e o modelo de Solow; a sequência complementa este tópico, sem cobrir macroeconomia aberta.'),
 ('bioquimica','14921086','bioquimica','14921077','6a02ccb6-f52f-410b-98d7-366b8ce3bfdc'::uuid,2,'O programa inclui cromatografia de troca iónica; o percurso conceptual compara separação por carga e por tamanho. Não constitui protocolo experimental.'),
 ('bioquimica','14921114','bioquimica','14921077','6a02ccb6-f52f-410b-98d7-366b8ce3bfdc'::uuid,2,'O programa inclui técnicas separativas e cromatografia líquida; o percurso conceptual ilustra dois princípios de separação, sem substituir métodos instrumentais ou procedimentos locais.')
 ) x(course_slug,code,donor_course,donor_code,seq_id,items,rationale) loop
 select u.learning_object_id into strict target from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects p on p.id=u.learning_object_id where c.slug=v.course_slug and u.code=v.code and u.published and u.status='active' and c.published and c.status='active' and p.published and p.status='active';
 select u.learning_object_id into strict donor from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects p on p.id=u.learning_object_id where c.slug=v.donor_course and u.code=v.donor_code and u.published and u.status='active' and c.published and c.status='active' and p.published and p.status='active';
 perform pg_advisory_xact_lock(hashtext(target::text||':'||v.seq_id::text));
 select o.id into strict seq from facodi.learning_objects o where o.id=v.seq_id and o.object_type='playlist' and o.published and o.status='active' and o.metadata->>'playlist_type'='facodi_owned_editorial_sequence' and exists(select 1 from facodi.learning_object_relations r where r.parent_object_id=donor and r.child_object_id=o.id and r.relation_type='contains' and r.metadata->>'review_status'='approved' and r.metadata->>'review_scope'='title_and_channel_only');
 if (select count(*) from facodi.learning_object_relations r join facodi.learning_objects o on o.id=r.child_object_id where r.parent_object_id=seq and r.relation_type='contains' and o.published and o.status='active' and o.object_type='video')<>v.items then raise exception 'Unexpected sequence size: %',seq;end if;
 if not exists(select 1 from facodi.learning_object_relations where parent_object_id=target and child_object_id=seq and relation_type='contains') then
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(target,seq,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=target and relation_type='contains'),0)+1,'structured_catalog_import',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','correspondence','topic_level_not_official_syllabus','curation_batch',b,'match_rationale',v.rationale,'donor_unit_code',v.donor_code,'donor_course',v.donor_course,'donor_object_id',donor,'teacher_approved',false,'institutional_approval',false,'full_video_reviewed',false));
 end if;
 end loop;
end $batch$;