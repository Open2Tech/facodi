-- Draft-only cultural sequences. Never approve or publish from this operation.
begin;
select pg_advisory_xact_lock(391726,76);
create temporary table culture_path_manifest(slug text primary key,title text,description text,theme text,metadata jsonb,objectives jsonb) on commit drop;
insert into culture_path_manifest values
('cultura-percurso-lusofonia','Uma viagem pela lusofonia','Percurso cultural sobre memória histórica, identidades e participação cívica em países africanos de língua portuguesa.','lusophony','{"playlist_type":"facodi_owned_editorial_sequence","batch":"culture-paths-pilot-v1","culture_path":{"version":1,"theme":"lusophony"},"certification":false,"coverage_claim":"complementary_only","full_video_reviewed":false,"playback_verified":false,"ordering_policy":"editorial_topic_progression","review_scope":"proposed_pending_editorial_review","videos_hosted_externally":true,"is_youtube_native_playlist":false,"facodi_learning_design":{"scope":"proposed_editorial_support_objectives","basis":"existing_culture_pilot_titles_and_source_observations","teacher_approved":false,"official_syllabus_claimed":false,"full_video_reviewed":false,"learning_objectives":["Distinguir contextos históricos e culturais dos países representados.","Comparar testemunhos e perspetivas, sem generalizar experiências nacionais."],"suggested_activity":"Construir um mapa comparativo com três países, duas questões de investigação por obra e uma fonte institucional complementar para cada questão.","self_assessment_criteria":"Distinguir factos, testemunhos e interpretações; identificar as fontes e reconhecer limites da comparação."}}'::jsonb,'["Distinguir contextos históricos e culturais dos países representados.","Comparar testemunhos e perspetivas, sem generalizar experiências nacionais."]'::jsonb),
('cultura-percurso-memoria-sociedade','Compreender o Brasil — Memória e sociedade','Percurso introdutório de cinema e documentários para investigar história política, globalização e desigualdade no Brasil.','history','{"playlist_type":"facodi_owned_editorial_sequence","batch":"culture-paths-pilot-v1","culture_path":{"version":1,"theme":"history"},"certification":false,"coverage_claim":"complementary_only","full_video_reviewed":false,"playback_verified":false,"ordering_policy":"editorial_topic_progression","review_scope":"proposed_pending_editorial_review","videos_hosted_externally":true,"is_youtube_native_playlist":false,"facodi_learning_design":{"scope":"proposed_editorial_support_objectives","basis":"existing_culture_pilot_titles_and_source_observations","teacher_approved":false,"official_syllabus_claimed":false,"full_video_reviewed":false,"learning_objectives":["Contextualizar acontecimentos da história contemporânea brasileira.","Distinguir perspetivas documentais de fontes históricas primárias.","Relacionar questões de desigualdade e globalização."],"suggested_activity":"Construir uma linha temporal comentada e um pequeno ensaio com fontes independentes, distinguindo afirmações das obras e evidência documental.","self_assessment_criteria":"Cronologia coerente, referências identificadas e comparação crítica de interpretações."}}'::jsonb,'["Contextualizar acontecimentos da história contemporânea brasileira.","Distinguir perspetivas documentais de fontes históricas primárias.","Relacionar questões de desigualdade e globalização."]'::jsonb),
('cultura-percurso-animacao-digital','Da arte digital à animação 3D','Exploração da linguagem visual, personagens, movimento, composição e efeitos digitais a partir de Blender Open Movies.','arts','{"playlist_type":"facodi_owned_editorial_sequence","batch":"culture-paths-pilot-v1","culture_path":{"version":1,"theme":"arts"},"certification":false,"coverage_claim":"complementary_only","full_video_reviewed":false,"playback_verified":false,"ordering_policy":"editorial_topic_progression","review_scope":"proposed_pending_editorial_review","videos_hosted_externally":true,"is_youtube_native_playlist":false,"facodi_learning_design":{"scope":"proposed_editorial_support_objectives","basis":"existing_culture_pilot_titles_and_source_observations","teacher_approved":false,"official_syllabus_claimed":false,"full_video_reviewed":false,"learning_objectives":["Reconhecer escolhas de composição, movimento e iluminação.","Comparar estratégias narrativas em diferentes obras de animação.","Propor um storyboard original."],"suggested_activity":"Criar um storyboard original de seis planos com notas de composição, movimento, luz e intenção narrativa, sem copiar os filmes.","self_assessment_criteria":"Sequência visual legível, intenção narrativa clara e escolhas técnicas justificadas."}}'::jsonb,'["Reconhecer escolhas de composição, movimento e iluminação.","Comparar estratégias narrativas em diferentes obras de animação.","Propor um storyboard original."]'::jsonb);
create temporary table culture_path_members(slug text,youtube_id text,position integer,prompt text,primary key(slug,youtube_id),unique(slug,position)) on commit drop;
insert into culture_path_members values
('cultura-percurso-lusofonia','CYSJA6b3YEM',1,'Registar duas questões sobre independência e memória e procurar fontes históricas complementares.'),
('cultura-percurso-lusofonia','RXsC-xV7RMk',2,'Comparar as memórias sociais retratadas com documentação histórica sobre as roças.'),
('cultura-percurso-lusofonia','KUE5pqiqTz0',3,'Identificar questões de participação cívica para debate, respeitando o contexto local.'),
('cultura-percurso-memoria-sociedade','Qe6RGrCE2fc',1,'Investigar o contexto político do período JK com fontes independentes.'),
('cultura-percurso-memoria-sociedade','gy9sNbPzjV0',2,'Comparar a narrativa documental com documentação histórica sobre 1964.'),
('cultura-percurso-memoria-sociedade','h30BO_6kFNM',3,'Refletir sobre a relação entre consumo, desigualdade e dignidade.'),
('cultura-percurso-memoria-sociedade','LFzNVo8KIKg',4,'Investigar o contributo de Josué de Castro para o debate sobre a fome.'),
('cultura-percurso-memoria-sociedade','ifZ7PNTazgY',5,'Relacionar questões de globalização e desigualdade com exemplos contemporâneos.'),
('cultura-percurso-memoria-sociedade','6-lC2PeB9-o',6,'Selecionar uma questão histórica para aprofundar, distinguindo interpretação e facto.'),
('cultura-percurso-animacao-digital','aqz-KE-bpKQ',1,'Observar expressão e movimento das personagens.'),
('cultura-percurso-animacao-digital','eRsGyueVLvQ',2,'Analisar escolhas de ambiente e narrativa visual.'),
('cultura-percurso-animacao-digital','R6MlUcmOul8',3,'Investigar integração entre imagem real e efeitos digitais.'),
('cultura-percurso-animacao-digital','WhWc3b3KhnY',4,'Observar composição e iluminação.'),
('cultura-percurso-animacao-digital','PVGeM40dABA',5,'Comparar ritmo e continuidade visual.'),
('cultura-percurso-animacao-digital','UXqq0ZvbOnk',6,'Analisar construção de ambientes e ação.'),
('cultura-percurso-animacao-digital','u9lj-c29dxI',7,'Propor um storyboard original inspirado em técnicas, não na reprodução da obra.');
do $$ begin
  if (select count(*) from pg_temp.culture_path_members m join facodi.learning_objects o on o.source_type='tube' and o.source_id=m.youtube_id and o.metadata#>>'{culture,batch}'='culture-pilot-v1' and o.object_type='video'
    where exists(select 1 from facodi.external_sources s where s.learning_object_id=o.id and s.metadata->>'culture_batch'='culture-pilot-v1' and s.metadata#>>'{provider_observation,outcome}'='metadata_found' and s.metadata#>>'{provider_observation,http_status}'='200')) <> 16 then
    raise exception 'Pilot identity or evidence changed';
  end if;
  if exists(select 1 from pg_temp.culture_path_manifest m join facodi.learning_objects o on o.object_type='playlist' and o.slug=m.slug where o.metadata->>'batch' is distinct from 'culture-paths-pilot-v1') then
    raise exception 'Cultural sequence slug belongs to another object';
  end if;
end $$;
insert into facodi.learning_objects(object_type,title,slug,description,objectives,tags,language,status,published,source_type,metadata)
select 'playlist',m.title,m.slug,m.description,m.objectives,array['facodi-cultura','tube-o2',m.theme],'pt','draft',false,'manual',m.metadata
from pg_temp.culture_path_manifest m on conflict do nothing;
insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata)
select p.id,v.id,'contains',m.position,'culture_editorial_draft_intake',jsonb_build_object('batch','culture-paths-pilot-v1','review_status','pending','review_scope','proposed_pending_editorial_review','proposed_editorial_activity',m.prompt)
from pg_temp.culture_path_members m join facodi.learning_objects p on p.slug=m.slug and p.object_type='playlist' and p.metadata->>'batch'='culture-paths-pilot-v1' and p.status='draft' and not p.published
join facodi.learning_objects v on v.source_type='tube' and v.source_id=m.youtube_id and v.metadata#>>'{culture,batch}'='culture-pilot-v1'
on conflict(parent_object_id,child_object_id,relation_type) do nothing;
do $$ begin
  if exists(select 1 from pg_temp.culture_path_manifest m join facodi.learning_objects p on p.slug=m.slug and p.object_type='playlist' and p.metadata->>'batch'='culture-paths-pilot-v1'
    where p.status='draft' and not p.published and (
      (select count(*) from facodi.learning_object_relations r where r.parent_object_id=p.id and r.relation_type='contains')<>(select count(*) from pg_temp.culture_path_members x where x.slug=m.slug)
      or exists(select 1 from pg_temp.culture_path_members x where x.slug=m.slug and not exists(select 1 from facodi.learning_object_relations r join facodi.learning_objects v on v.id=r.child_object_id where r.parent_object_id=p.id and r.relation_type='contains' and r.position=x.position and v.source_type='tube' and v.source_id=x.youtube_id and r.metadata->>'batch'='culture-paths-pilot-v1'))
    )) then raise exception 'Cultural sequence identity/order conflict'; end if;
end $$;
commit;
