-- Reuse canonical enzyme sequence; preserve source identities and scope.
do $batch$
declare v record; target uuid; donor uuid; seq uuid; b constant text:='kf_enzymology_reuse_20261129';
begin
 select u.learning_object_id into strict donor from facodi.curricular_units u join facodi.courses c on c.id=u.course_id where c.slug='bioquimica' and u.code='14921079' and u.published and u.status='active' and c.published and c.status='active';
 select o.id into strict seq from facodi.learning_objects o where o.id='59034bb4-a7c3-4d7c-b280-e4992d49e779' and o.object_type='playlist' and o.published and o.status='active' and o.metadata->>'playlist_type'='facodi_owned_editorial_sequence' and exists(select 1 from facodi.learning_object_relations r where r.parent_object_id=donor and r.child_object_id=o.id and r.relation_type='contains' and r.metadata->>'review_status'='approved' and r.metadata->>'review_scope'='title_and_channel_only');
 if (select count(*) from facodi.learning_object_relations r join facodi.learning_objects o on o.id=r.child_object_id where r.parent_object_id=seq and r.relation_type='contains' and o.published and o.status='active' and o.object_type='video' and r.metadata->>'review_status'='approved' and o.source_id in ('At_pFiU94ys','baEqda4cItI'))<>2 then raise exception 'Unexpected enzyme sequence';end if;
 for v in select * from (values
 ('15301090','A UC inclui enzimas em processos de biotecnologia alimentar. Revisão dos fundamentos enzimáticos; não cobre processos industriais, requisitos de segurança alimentar ou formulação de produtos.'),
 ('140064287','A UC inclui enzimas e cinética enzimática na regulação metabólica. Revisão conceptual da atividade enzimática; não substitui as aulas específicas sobre metabolismo e integração metabólica.')
 ) x(code,rationale) loop
 select u.learning_object_id into strict target from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects p on p.id=u.learning_object_id where c.slug='bioquimica' and u.code=v.code and u.published and u.status='active' and c.published and c.status='active' and p.published and p.status='active';
 perform pg_advisory_xact_lock(hashtext(target::text||':'||seq::text));
 if not exists(select 1 from facodi.learning_object_relations where parent_object_id=target and child_object_id=seq and relation_type='contains') then
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata) values(target,seq,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=target and relation_type='contains'),0)+1,'structured_catalog_import',jsonb_build_object('review_scope','title_and_channel_only','review_status','approved','correspondence','topic_level_not_official_syllabus','curation_batch',b,'match_rationale',v.rationale,'donor_unit_code','14921079','donor_course','bioquimica','donor_object_id',donor,'teacher_approved',false,'institutional_approval',false,'full_video_reviewed',false));
 end if;
 end loop;
end $batch$;