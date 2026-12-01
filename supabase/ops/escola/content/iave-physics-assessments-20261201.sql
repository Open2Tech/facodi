-- Scoped draft-only IAVE physics assessment enrichment, 2026-12-01.
-- Exact official exam and definitive criteria links; no full reproduction.
-- One-time operation: only these two unchanged unreviewed drafts; do not replay.
DO $apply$
DECLARE changed integer;
BEGIN
 PERFORM set_config('lock_timeout','3s',true);
 PERFORM set_config('statement_timeout','30s',true);
 LOCK TABLE facodi.course_editorial_review_decisions IN SHARE ROW EXCLUSIVE MODE;
 WITH payload(slug,expected_hash,reference_activity,reference_deliverable,reference_criteria,reference_guidance) AS (VALUES
 ('facodi-escola-pratica-pt-10-fisica-quimica-a-energia', '7fe05b86bc54e76d8e0edbd1d6b8ef9ea35db163e9d9777c3980712caac7f73d', 'Atividade de referência — IAVE, exame nacional de Física e Química A (715), 2026, 1.ª fase, versão 1, item 8.3 (p. 13). Planeia a experiência proposta na prova para comparar a energia mecânica inicial e final. Trata-se de planeamento teórico; uma execução real exige supervisão docente. Prova oficial: https://iave.pt/wp-content/uploads/2026/06/EX-FQA715-F1-2026-V1_net.pdf#page=13', 'Entrega: procedimento, instrumentos, grandezas a medir, cálculo das energias e critério de comparação. O item estende a prática de energia potencial a energia cinética.', 'Após resolver, consulta a grelha definitiva do item 8.3 (12 pontos): https://iave.pt/wp-content/uploads/2026/06/EX-FQA715-F1-2026-CC-VD_net.pdf#page=8 . Confirma as medições, o tratamento de dados e a conclusão, expressos com linguagem científica.', 'Para o modelo de partícula da prova, compara mgh no início com mv²/2 na base, tomando a base como nível de referência e a esfera inicialmente em repouso. Explica a influência da incerteza experimental. Não assumas que uma esfera real em rotação é sempre bem representada por uma partícula.'),
 ('facodi-escola-pratica-pt-11-fisica-quimica-a-cinematica', '3950dda8397bfeba7f4307587228a5d2a53bc332153cc89d8b0af9f464d74035', 'Atividade de referência — IAVE, exame nacional de Física e Química A (715), 2026, 1.ª fase, versão 1, item 8.5 (p. 14). Resolve o item sobre o movimento idealizado de Galileu e justifica a relação entre a resultante das forças e a velocidade. Prova oficial: https://iave.pt/wp-content/uploads/2026/06/EX-FQA715-F1-2026-V1_net.pdf#page=14', 'Entrega: alternativa escolhida e justificação física; como extensão FACODI, representa qualitativamente os gráficos posição-tempo e velocidade-tempo.', 'Confere depois de resolver: alternativa A na versão 1, item 8.5 (10 pontos). Critérios definitivos: https://iave.pt/wp-content/uploads/2026/06/EX-FQA715-F1-2026-CC-VD_net.pdf#page=9 . Os gráficos são uma extensão FACODI, não um requisito original do item.', 'Uma resultante nula implica aceleração nula; com velocidade inicial não nula, o movimento permanece retilíneo uniforme. O gráfico posição-tempo tem declive constante; o gráfico velocidade-tempo é horizontal.')
 )
 UPDATE facodi.learning_objects m
 SET metadata = m.metadata || jsonb_build_object(
   'activity_prompt',p.reference_activity || E'\n\nPrática de aquecimento FACODI (exemplo interno): ' || (m.metadata->>'activity_prompt'),
   'suggested_deliverable',p.reference_deliverable || E'\n\nAquecimento: ' || (m.metadata->>'suggested_deliverable'),
   'self_review_criteria',p.reference_criteria || E'\n\nAquecimento: ' || (m.metadata->>'self_review_criteria'),
   'worked_solution',p.reference_guidance || E'\n\nResolução do aquecimento FACODI:\n' || (m.metadata->>'worked_solution')
 )
 FROM payload p
 WHERE m.slug=p.slug AND m.object_type='module' AND m.status='draft' AND NOT m.published
 AND m.source_type='generated' AND m.source_url IS NULL
 AND m.metadata->>'batch'='facodi_escola_pt_br_v1'
 AND NOT EXISTS(SELECT 1 FROM facodi.course_editorial_review_decisions d WHERE d.target_object_id=m.id AND d.issue_kind='study_module')
 AND encode(sha256(convert_to(jsonb_build_object('title',m.title,'description',m.description,'language',m.language,'objectives',m.objectives,'concept_note',m.metadata->'concept_note','activity_prompt',m.metadata->'activity_prompt','suggested_deliverable',m.metadata->'suggested_deliverable','self_review_criteria',m.metadata->'self_review_criteria','worked_solution',m.metadata->'worked_solution','formative_quiz',m.metadata->'formative_quiz')::text,'UTF8')),'hex')=p.expected_hash;
 GET DIAGNOSTICS changed = ROW_COUNT;
 IF changed<>2 THEN RAISE EXCEPTION 'Expected exactly 2 unchanged unreviewed drafts; updated %',changed; END IF;
END $apply$;
