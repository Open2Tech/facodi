-- Scoped draft-only learning objectives, 2026-12-01.
-- Derived from existing concept, activities and review criteria; not official curricular accreditation.
-- Exact fingerprints, empty objectives and zero decisions; all six or rollback. Do not replay.
DO $apply$
DECLARE changed integer;
BEGIN
 PERFORM set_config('lock_timeout','3s',true);
 PERFORM set_config('statement_timeout','30s',true);
 LOCK TABLE facodi.course_editorial_review_decisions IN SHARE ROW EXCLUSIVE MODE;
 WITH payload(slug,expected_hash,objectives) AS (VALUES
 ('facodi-escola-pratica-pt-10-biologia-geologia-ecologia', '99c0c979a628b55bc4d6c67f37f028b0c2c7ab657bdebf9c3e3be3fb6ef2d795', '["Representar relações tróficas de um ecossistema através de uma rede alimentar.","Distinguir o fluxo de energia da reciclagem de matéria e o papel dos decompositores.","Justificar efeitos possíveis de perturbações ecológicas, distinguindo evidências de previsões."]'::jsonb),
 ('facodi-escola-pratica-pt-10-fisica-quimica-a-energia', 'eb1c51adc048b65d954b6a04e048afccca736dc6c6f2ee435278466a3e8b3ac4', '["Calcular variações de energia potencial gravítica, potência média e rendimento num modelo simples.","Comparar energia potencial e cinética num modelo de conservação de energia mecânica.","Planear teoricamente medições e tratamento de dados para testar a conservação de energia, reconhecendo limitações experimentais."]'::jsonb),
 ('facodi-escola-pratica-pt-11-biologia-geologia-evolucao', '0583f319e0bb4f432c9255ebf9d3da7b476e0178923510e738324c866c20fa6c', '["Explicar a seleção natural através de variação hereditária e sucesso reprodutivo diferencial.","Interpretar frequências de características em populações e relacioná-las com condições ambientais.","Distinguir hipóteses evolutivas de evidências e formular explicações alternativas testáveis."]'::jsonb),
 ('facodi-escola-pratica-pt-11-fisica-quimica-a-cinematica', 'c40c7d198c1f1e62c6cbe5ea93531ec8a73376074c89288dc3fbc6439a2c32a5', '["Interpretar posição, deslocamento e velocidade no movimento retilíneo uniforme.","Representar e comparar gráficos posição-tempo e velocidade-tempo.","Relacionar resultante das forças, aceleração e conservação da velocidade num modelo idealizado."]'::jsonb),
 ('facodi-escola-pratica-pt-12-biologia-genetica', 'a2543c5c2aff9ea117100a6fa6c3b7c514929ca779be5f401c2b7cd69a23fab3', '["Distinguir genótipo, fenótipo e gâmetas no modelo mendeliano de dominância completa.","Construir quadros de Punnett e calcular proporções esperadas de descendentes.","Comparar previsões de cruzamentos com resultados observados e reconhecer a incerteza amostral."]'::jsonb),
 ('facodi-escola-pratica-pt-12-quimica-cinetica', '103baebc89d909f7a3ec6a377880ecb2d92123664eeefde688805decf4526b2c', '["Calcular a velocidade média de desaparecimento de um reagente a partir da variação de concentração.","Interpretar gráficos de evolução de uma grandeza ao longo do tempo e distinguir declives médios de instantâneos.","Distinguir taxas de produção de gás e desaparecimento de reagentes, explicitando unidades e hipóteses do modelo."]'::jsonb)
 )
 UPDATE facodi.learning_objects m
 SET objectives=p.objectives
 FROM payload p
 WHERE m.slug=p.slug AND m.object_type='module' AND m.status='draft' AND NOT m.published
 AND m.metadata->>'batch'='facodi_escola_pt_br_v1'
 AND m.objectives='[]'::jsonb
 AND NOT EXISTS(SELECT 1 FROM facodi.course_editorial_review_decisions d WHERE d.target_object_id=m.id AND d.issue_kind='study_module')
 AND encode(sha256(convert_to(jsonb_build_object('title',m.title,'description',m.description,'language',m.language,'objectives',m.objectives,'concept_note',m.metadata->'concept_note','activity_prompt',m.metadata->'activity_prompt','suggested_deliverable',m.metadata->'suggested_deliverable','self_review_criteria',m.metadata->'self_review_criteria','worked_solution',m.metadata->'worked_solution','formative_quiz',m.metadata->'formative_quiz')::text,'UTF8')),'hex')=p.expected_hash;
 GET DIAGNOSTICS changed = ROW_COUNT;
 IF changed<>6 THEN RAISE EXCEPTION 'Expected exactly 6 unchanged unreviewed drafts; updated %',changed; END IF;
END $apply$;
