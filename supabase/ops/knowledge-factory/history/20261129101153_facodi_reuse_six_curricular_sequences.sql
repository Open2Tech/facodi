-- Reuse reviewed canonical sequences; topic-level coverage only.
do $batch$
declare v record; target uuid; donor uuid; seq uuid; n integer;
begin
 for v in select * from (values
 ('ctesp-desenho-modelacao-digital','18431017','lesti','19411015','facodi-computacao-visual-geometria-modelos',3,'Geometria, projeção e modelos gráficos: fundamentos comuns, não cobre Blender nem a totalidade da visão computacional.'),
 ('ctesp-marketing-digital','19291000','ctesp-sti','18121012','facodi-empreendedorismo-casos-software',2,'Casos profissionais de negócios digitais e riscos de SaaS, complementares ao empreendedorismo e inovação; não substituem o plano de negócios.'),
 ('marketing','14181168','gestao','14181168','facodi-empreendedorismo-casos-software',2,'Mesmo código UAlg e temas de empreendedorismo e inovação; exemplos profissionais de software como complemento parcial, não formação integral.'),
 ('biologia','14241065','ciencias-biomedicas','14241065','facodi-mncn-sequencia-neuronios-sinapses',9,'Mesmo código UAlg de Neurobiologia; fundamentos de excitabilidade, sinapses e plasticidade, com recursos complementares de neurociência. Não constitui formação clínica.'),
 ('gestao','14181190','economia','14401005','facodi-macroeconomia-is-lm-politica-orcamental',2,'Agregados macroeconómicos e política económica: modelos de curto prazo IS-LM e política orçamental, com contextualização portuguesa.'),
 ('biologia','14881205','bioquimica','14881205','facodi-gestao-qualidade-fundamentos-ferramentas',4,'Mesmo código UAlg; fundamentos de gestão da qualidade e PDCA como apoio conceptual, sem substituir acreditação, normas ou validação laboratorial.')
 ) x(target_course,target_code,donor_course,donor_code,slug,expected,rationale) loop
 select u.learning_object_id into strict target from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects o on o.id=u.learning_object_id where c.slug=v.target_course and u.code=v.target_code and c.published and u.published and o.published and c.status='active' and u.status='active' and o.status='active';
 select u.learning_object_id into strict donor from facodi.curricular_units u join facodi.courses c on c.id=u.course_id join facodi.learning_objects o on o.id=u.learning_object_id where c.slug=v.donor_course and u.code=v.donor_code and c.published and u.published and o.published and c.status='active' and u.status='active' and o.status='active';
 perform pg_advisory_xact_lock(hashtext(target::text));
 select p.id into strict seq from facodi.learning_objects p where p.slug=v.slug and p.object_type='playlist' and p.published and p.status='active' and p.metadata->>'playlist_type'='facodi_owned_editorial_sequence' and nullif(p.metadata->>'canonical_playlist_slug','') is null and exists(select 1 from facodi.learning_object_relations r where r.parent_object_id=donor and r.child_object_id=p.id and r.relation_type='contains' and r.metadata->>'review_status'='approved');
 select count(*) into n from facodi.learning_object_relations r where r.parent_object_id=seq and r.relation_type='contains';
 if n<>v.expected or exists(select 1 from facodi.learning_object_relations r join facodi.learning_objects o on o.id=r.child_object_id where r.parent_object_id=seq and r.relation_type='contains' and (not o.published or o.status<>'active' or r.metadata->>'review_status' is distinct from 'approved' or exists(select 1 from facodi.kf_youtube_source_health h where h.learning_object_id=o.id and h.consecutive_unavailable_days>=2))) then raise exception 'Sequence eligibility changed: %',v.slug;end if;
 if exists(select 1 from facodi.learning_object_relations where parent_object_id=target and child_object_id=seq and relation_type='contains') then continue;end if;
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata)
 values(target,seq,'contains',coalesce((select max(position) from facodi.learning_object_relations where parent_object_id=target and relation_type='contains'),0)+1,'existing_public_playlist_mapping',jsonb_build_object('review_status','approved','review_scope','title_and_channel_only','editorial_match_rationale',v.rationale,'curation_batch','kf_reuse_six_units_20261129_1010','teacher_approved',false,'full_video_reviewed',false,'reuses_canonical_sequence',true,'coverage_claim','partial_only','academic_equivalence_claimed',false,'source_course_slug',v.donor_course,'source_unit_code',v.donor_code));
 end loop;
end $batch$;
