SET LOCAL lock_timeout = '5s';

WITH mappings(target_code, playlist_slug, rationale) AS (
  VALUES
    ('IFES-CAR-ENPRO-2023-10','facodi-gestao-qualidade-fundamentos-ferramentas','Operations strategy is supported by quality, PDCA and process improvement fundamentals.'),
    ('IFES-CAR-ENPRO-2023-10','facodi-ifes-pcp-previsao-plano-mestre-estoques','Demand, planning and stock sequences complement production strategy.'),
    ('IFES-CAR-ENPRO-2023-10','facodi-ifes-cadeia-suprimentos-processos-indicadores','Supply-chain processes and indicators complement operations strategy.'),
    ('IFES-CAR-ENPRO-2023-12','facodi-resistencia-materiais-tensao-flexao','Metallurgical production uses materials strength and deformation fundamentals.'),
    ('IFES-CAR-ENPRO-2023-12','facodi-ifes-metrologia-paquimetro-micrometro','Industrial measurement is a complementary production prerequisite.'),
    ('IFES-CAR-ENPRO-2023-12','facodi-automatos-ladder-simulacao','Automation and control complement production equipment contexts.'),
    ('IFES-CAR-ENPRO-2023-16','facodi-resistencia-materiais-tensao-flexao','Mechanical production relies on stress, deformation and flexion fundamentals.'),
    ('IFES-CAR-ENPRO-2023-16','facodi-resistencia-materiais-ii-mohr-encurvadura','Mechanical production is supported by advanced stress and buckling concepts.'),
    ('IFES-CAR-ENPRO-2023-16','facodi-ifes-metrologia-paquimetro-micrometro','Production machining uses dimensional metrology.'),
    ('IFES-CAR-ENPRO-2023-19','facodi-science-fisica-eletricidade-magnetismo','Física Geral III is supported by electricity and magnetism fundamentals.'),
    ('IFES-CAR-ENPRO-2023-19','facodi-math-analise2-calculo-vetorial','Vector calculus supports electromagnetism and field modelling.'),
    ('IFES-CAR-ENPRO-2023-25','facodi-etica-responsabilidade-social-stakeholders','Professional practice is supported by ethics and professional responsibility.'),
    ('IFES-CAR-ENPRO-2023-25','facodi-projetos-objetivos-requisitos','Professional engineering work requires project scope and requirements.'),
    ('IFES-CAR-ENPRO-2023-26','facodi-science-fisica-vetores-cinematica','Laboratory practice begins with measurement, vectors and kinematics.'),
    ('IFES-CAR-ENPRO-2023-26','facodi-science-fisica-eletricidade-magnetismo','Laboratory electricity and magnetism support experimental work.'),
    ('IFES-CAR-ENPRO-2023-26','facodi-science-fisica-calor-termodinamica','Laboratory calorimetry and thermodynamics complement the unit.'),
    ('IFES-CAR-ENPRO-2023-27','facodi-gestao-qualidade-fundamentos-ferramentas','Methods engineering uses process improvement and quality tools.'),
    ('IFES-CAR-ENPRO-2023-27','facodi-projetos-objetivos-requisitos','Methods work requires objectives, scope and requirements.'),
    ('IFES-CAR-ENPRO-2023-27','facodi-estatica-trelicas-metodo-nos','Structural method foundations complement industrial method analysis.'),
    ('IFES-CAR-ENPRO-2023-46','facodi-ifes-pcp-previsao-plano-mestre-estoques','Facility planning uses production flow and planning concepts.'),
    ('IFES-CAR-ENPRO-2023-46','facodi-gestao-obras-orcamento-cronograma','Facility projects require budgeting and critical-path planning.'),
    ('IFES-CAR-ENPRO-2023-47','facodi-ifes-simulacao-eventos-discretos-validacao','Discrete-event simulation directly supports advanced simulation studies.'),
    ('IFES-CAR-ENPRO-2023-47','facodi-seq-20261129-stochastic','Stochastic models support simulation scenarios and validation.'),
    ('IFES-CAR-ENPRO-2023-49','facodi-projetos-objetivos-requisitos','Knowledge, technology and innovation are organized through projects and requirements.'),
    ('IFES-CAR-ENPRO-2023-49','facodi-empreendedorismo-casos-software','Innovation is supported by entrepreneurship and software cases.'),
    ('IFES-CAR-ENPRO-2023-49','facodi-software-ecossistema-e-carreira','Technology ecosystems and professional knowledge support the unit.'),
    ('IFES-CAR-ENPRO-2023-OPT-02','facodi-gestao-qualidade-fundamentos-ferramentas','Editorial topic on production improvement is supported by quality and PDCA.'),
    ('IFES-CAR-ENPRO-2023-OPT-02','facodi-gestao-estrategica-swot-canvas','Production systems improvement benefits from strategic diagnosis.'),
    ('IFES-CAR-ENPRO-2023-OPT-03','facodi-ifes-cadeia-suprimentos-processos-indicadores','Supply-chain dynamics are directly supported by processes and indicators.'),
    ('IFES-CAR-ENPRO-2023-OPT-03','facodi-ifes-pcp-previsao-plano-mestre-estoques','Supply-chain planning and demand-to-stock planning complement the topic.'),
    ('IFES-CAR-ENPRO-2023-OPT-04','facodi-ifes-cadeia-suprimentos-processos-indicadores','Logistics and sourcing decisions use supply-chain processes and indicators.'),
    ('IFES-CAR-ENPRO-2023-OPT-04','facodi-ifes-pcp-mrp-erp-univesp','Materials and ERP planning complement replenishment and distribution.'),
    ('IFES-CAR-ENPRO-2023-OPT-05','facodi-investigacao-operacional-programacao-linear','Combinatorial and routing topics start from linear modelling and simplex.'),
    ('IFES-CAR-ENPRO-2023-OPT-05','facodi-investigacao-operacional-programacao-dinamica-munari','Dynamic programming supports sequential optimization and decisions.'),
    ('IFES-CAR-ENPRO-2023-OPT-08','facodi-economia-azul-esg-sustentabilidade','Circular production is supported by ESG and resource sustainability.'),
    ('IFES-CAR-ENPRO-2023-OPT-08','facodi-etica-responsabilidade-social-stakeholders','Circularity requires stakeholder and responsibility perspectives.'),
    ('IFES-CAR-ENPRO-2023-OPT-09','facodi-economia-azul-esg-sustentabilidade','Resource efficiency and sustainability use ESG indicators and governance.'),
    ('IFES-CAR-ENPRO-2023-OPT-09','facodi-etica-responsabilidade-social-stakeholders','Environmental decisions require responsibility and accountability.'),
    ('IFES-CAR-ENPRO-2023-OPT-10','facodi-projetos-objetivos-requisitos','Consulting engagements require scope, objectives and requirements.'),
    ('IFES-CAR-ENPRO-2023-OPT-10','facodi-organizacao-gestao-funcoes-estrutura','Consulting diagnostics need organizational and structural analysis.'),
    ('IFES-CAR-ENPRO-2023-OPT-10','facodi-empreendedorismo-casos-software','Consulting cases can use entrepreneurship and innovation contexts.'),
    ('IFES-CAR-ENPRO-2023-OPT-11','facodi-ifes-cadeia-suprimentos-processos-indicadores','Airport systems use supply-chain flows and operational indicators.'),
    ('IFES-CAR-ENPRO-2023-OPT-11','facodi-sistemas-operativos-processos-threads','Airport operational systems can be contextualized through process scheduling.'),
    ('IFES-CAR-ENPRO-2023-OPT-12','facodi-math-otimizacao-economia','DEA and decision analysis benefit from optimization and marginal analysis.'),
    ('IFES-CAR-ENPRO-2023-OPT-12','facodi-math-estatistica-regressao','Efficiency analysis relies on statistical modelling and regression.'),
    ('IFES-CAR-ENPRO-2023-OPT-12','facodi-math-estatistica-descritiva','DEA inputs and outputs require descriptive data analysis.'),
    ('IFES-CAR-ENPRO-2023-OPT-13','facodi-ifes-cadeia-suprimentos-processos-indicadores','Airport logistics uses supply-chain flows and operational indicators.'),
    ('IFES-CAR-ENPRO-2023-OPT-13','facodi-ifes-pcp-mrp-erp-univesp','Airport logistics complements materials planning and ERP operations.')
)
INSERT INTO facodi.learning_object_relations (
  parent_object_id,
  child_object_id,
  relation_type,
  position,
  weight,
  confidence_score,
  created_by_mechanism,
  metadata
)
SELECT u.learning_object_id,
       pl.id,
       'contains',
       row_number() over (partition by u.id order by m.playlist_slug),
       1,
       0.85,
       'curricular_content_reuse_v1',
       jsonb_build_object(
         'review_status','approved',
         'review_scope','editorial_topic_and_existing_catalog_availability',
         'curation_batch','ifes_enpro_remaining_reuse_20261220',
         'mapping_basis','existing_public_sequence_explicit_topic_match',
         'source_preserved',true,
         'rationale',m.rationale,
         'target_unit_code',m.target_code,
         'teacher_reviewed',false
       )
FROM mappings m
JOIN facodi.curricular_units u
  ON u.code = m.target_code
JOIN facodi.courses c
  ON c.id = u.course_id
 AND c.slug = 'ifes-cariacica-engenharia-producao-2023'
JOIN facodi.learning_objects pl
  ON pl.slug = m.playlist_slug
 AND pl.object_type = 'playlist'
 AND pl.published
 AND pl.status = 'active'
 AND pl.metadata->>'playlist_type' = 'facodi_owned_editorial_sequence'
 AND nullif(pl.metadata->>'canonical_playlist_slug','') is null
WHERE u.published
  AND u.status = 'active'
  AND c.published
  AND c.status = 'active'
  AND exists (
    select 1
    from facodi.learning_object_relations lr
    join facodi.learning_objects v on v.id = lr.child_object_id
    join facodi.youtube_videos y on y.learning_object_id = v.id
    where lr.parent_object_id = pl.id
      and lr.relation_type = 'contains'
      and lr.metadata->>'review_status' = 'approved'
      and lr.metadata->>'review_scope' = 'title_and_channel_only'
      and v.object_type = 'video'
      and v.published
      and v.status = 'active'
      and y.status = 'published'
  )
  AND NOT EXISTS (
    select 1
    from facodi.learning_object_relations existing
    where existing.parent_object_id = u.learning_object_id
      and existing.child_object_id = pl.id
      and existing.relation_type = 'contains'
  );
