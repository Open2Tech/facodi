-- Clarify choice slots; do not attach arbitrary study materials or change curriculum identifiers.
with guidance(id, code, course_slug, old_summary, new_summary, plan, topics) as (values
 ('4ae5e90a-648c-183d-c9f1-017aa086a573'::uuid,'14491104','engenharia-civil','Unidade curricular de opção definida em cada ano letivo pela unidade orgânica (ISE); pode ocupar a Opção I ou a Opção II.','Esta entrada representa uma opção de 5 ECTS definida anualmente pelo ISE, disponível nos grupos Opção I ou Opção II. Consulta o plano oficial e confirma a oferta do teu ano letivo com o secretariado ou a direção do curso. Depois de escolhida a disciplina concreta, procura os materiais dessa UC no FACODI. Não existe um programa de estudo único para esta entrada.','https://ise.ualg.pt/curso/1449/plano',array['Confirmar oferta anual','Escolher a disciplina concreta','Consultar a ficha da disciplina']),
 ('4d49f91e-fdd2-4532-806b-4e0197f52ed4'::uuid,'140064315','biologia','UC da Licenciatura em Biologia (UAlg, 2026/27). Alternativa no conjunto de opções QAC; não acresce ao total de ECTS por si só.','Esta entrada é uma alternativa curricular de 5 ECTS no plano de Biologia, não uma disciplina com programa próprio. Consulta o grupo de opções aplicável ao teu ramo e confirma com a Faculdade a disciplina elegível, os ECTS e as condições de inscrição. Depois de escolhida a disciplina concreta, consulta a respetiva ficha e materiais no FACODI.','https://fct.ualg.pt/curso/1413/plano',array['Consultar opções do ramo','Confirmar disciplina elegível','Consultar a ficha da disciplina']),
 ('9ebbd909-07f6-f57c-693b-911a2e70a7aa'::uuid,'140064482','matematica-aplicada-economia-gestao','Opção do grupo III (a.c. Gestão), escolhida pelo estudante por requerimento na UALGNET; os conteúdos dependem da UC escolhida.','Esta entrada representa uma opção de 6 ECTS do grupo III (área de Gestão). A escolha é efetuada por requerimento na UALGNET. Consulta o plano oficial e confirma a elegibilidade da disciplina e o procedimento em vigor com a direção do curso. Após a escolha, estuda pela ficha e pelos materiais da UC concreta. Esta entrada não tem programa próprio.','https://www.ualg.pt/curso/1839/plano',array['Consultar plano e opções de Gestão','Confirmar procedimento na UALGNET','Consultar a ficha da disciplina'])
), eligible as (
 select g.*,u.learning_object_id from guidance g join facodi.curricular_units u on u.id=g.id and u.code=g.code
 join facodi.courses c on c.id=u.course_id and c.slug=g.course_slug
 join facodi.learning_objects o on o.id=u.learning_object_id
 where u.published and u.status='active' and c.published and c.status='active' and o.published and o.status='active'
 and u.summary=g.old_summary
 and not exists (select 1 from facodi.learning_object_relations r join facodi.learning_objects child on child.id=r.child_object_id where r.parent_object_id=o.id and r.relation_type='contains' and child.published and child.status='active')
), units_updated as (
 update facodi.curricular_units u set summary=e.new_summary from eligible e where u.id=e.id returning u.id
)
update facodi.learning_objects o set description=e.new_summary,
 metadata=(coalesce(o.metadata,'{}'::jsonb)-'facodi_editorial_study_guide')||jsonb_build_object('study_topics',to_jsonb(e.topics),'facodi_elective_guidance_v1',jsonb_build_object('scope','administrative_choice_only','official_plan_url',e.plan,'observed_date','2026-11-29','fixed_syllabus',false))
from eligible e join units_updated x on x.id=e.id where o.id=e.learning_object_id;
