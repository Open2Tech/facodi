-- Search titles and descriptions for the five recovered articles, written from their own published text.
-- Only empty fields are filled, so later editorial changes are never overwritten.
update facodi.publications p
set seo_title = coalesce(p.seo_title, v.seo_title),
    seo_description = coalesce(p.seo_description, v.seo_description)
from (values
  ('sea-eu-student-led-projects-2026',
   'FACODI selecionada nos SEA-EU Student-Led Projects 2026',
   'A 2 de março de 2026, o júri dos SEA-EU Student-Led Projects selecionou para financiamento a FACODI, liderada por um estudante da Universidade do Algarve.'),
  ('do-youtube-ao-facodi',
   'Do YouTube à FACODI: a origem do projeto',
   'Como a prática de estudar com vídeos do YouTube e planos de estudos da Universidade do Algarve deu origem à FACODI, um campus digital aberto.'),
  ('facodi-apresentada-em-gdansk',
   'FACODI apresentada na Being SEA-EU Conference em Gdańsk',
   'A 16 de setembro de 2026, a FACODI foi apresentada no painel Student-Led Projects da 3.ª Being SEA-EU Conference, na Universidade de Gdańsk.'),
  ('monynha-softwares-e-facodi',
   'Monynha Softwares e FACODI: o que as liga e o que as separa',
   'A FACODI e a Monynha Softwares partilham parte de uma história tecnológica, mas não são a mesma entidade: o que as aproxima e o que continua separado.'),
  ('catalogo-aberto-novembro-2026',
   'Catálogo aberto da FACODI: cursos, unidades e sequências',
   'Escolhe um curso, abre uma unidade e segue o teu percurso: como o catálogo aberto da FACODI liga recursos educativos públicos ao contexto curricular.')
) as v(slug, seo_title, seo_description)
where p.slug = v.slug and p.origin = 'recovered';
