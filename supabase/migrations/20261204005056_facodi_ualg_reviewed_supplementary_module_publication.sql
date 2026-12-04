set local lock_timeout='2s';
set local statement_timeout='15s';
-- Direct curricular publication: four explicitly reviewed supplementary matches.
-- Preserve the existing policy and its restrictions. No KF or scheduled work.
do $migration$
declare existing text;
begin
 select qual into strict existing from pg_policies where schemaname='facodi' and tablename='learning_object_relations' and policyname='facodi_public_read_ualg_20261203_approved_links';
 if position('facodi_university_depth_20261204_r63_resume' in existing)=0 then
 execute format('alter policy facodi_public_read_ualg_20261203_approved_links on facodi.learning_object_relations using ((%s) or (%s))', existing, $predicate$
 relation_type='contains'
 and created_by_mechanism='curricular_content_reuse_v1'
 and metadata->>'batch'='facodi_university_depth_20261204_r63_resume'
 and metadata->>'review_status'='approved'
 and metadata->>'review_scope'='previously_reviewed_source_and_explicit_topic_match'
 and metadata->>'mapping_basis'='explicit_topic_match_different_title'
 and exists (
 select 1 from facodi.curricular_units u
 join facodi.courses c on c.id=u.course_id
 join facodi.learning_objects p on p.id=u.learning_object_id
 join facodi.learning_objects cp on cp.id=c.learning_object_id
 join facodi.learning_objects ch on ch.id=learning_object_relations.child_object_id
 join facodi.curricular_units du on du.learning_object_id::text=learning_object_relations.metadata->>'donor_object_id'
 join facodi.courses dc on dc.id=du.course_id
 join facodi.learning_objects dp on dp.id=du.learning_object_id
 where u.learning_object_id=learning_object_relations.parent_object_id
 and c.slug='gestao-de-empresas'
 and c.institution='Universidade do Algarve'
 and dc.institution=c.institution
 and u.code=learning_object_relations.metadata->>'target_unit_code'
 and du.code=learning_object_relations.metadata->>'donor_unit_code'
 and dc.slug=learning_object_relations.metadata->>'donor_course'
 and (u.code,ch.slug,dc.slug,du.code) in (
 ('14391058','facodi-macro1-caso-eurostat-desemprego-2024-2025','economia','14401010'),
 ('14391001','facodi-ami-openstax-distancia-minima','engenharia-informatica','140064435'),
 ('14391006','facodi-amii-openstax-lagrange-restricao','engenharia-informatica','140064436'),
 ('14391039','facodi-analise-dados-uci-online-retail-qualidade','gestao-de-empresas','14391015')
 )
 and u.published and u.status='active' and c.published and c.status='active'
 and p.published and p.status='active' and p.object_type='curricular_unit'
 and cp.published and cp.status='active' and cp.object_type='course'
 and ch.published and ch.status='active' and ch.object_type='module'
 and du.published and du.status='active' and dc.published and dc.status='active'
 and dp.published and dp.status='active' and dp.object_type='curricular_unit'
 )
 $predicate$);
 end if;
end $migration$;
