-- Sourced figures for news articles, plus the first editorial enrichment that uses them.
-- Each fact cites one of the article's own sources by URL, so a number is never shown without
-- the document that establishes it. Translations carry their own labels under
-- translations.<locale>.key_facts, exactly like sources.

alter table facodi.publications
  add column key_facts jsonb not null default '[]' check (jsonb_typeof(key_facts) = 'array');

comment on column facodi.publications.key_facts is
  'Sourced figures: [{"value": "≈300", "label": "participantes", "source": "https://…"}]. The source URL must be one of the article sources; translations.<locale>.key_facts overrides labels.';

-- Being SEA-EU, Gdańsk: figures from the official SEA-EU opening report and programme,
-- the rector's opening words quoted with attribution, and the official photo gallery named as a source.
update facodi.publications set
  key_facts = jsonb_build_array(
    jsonb_build_object('value', '15–17', 'label', 'de setembro de 2026, três dias de conferência', 'source', 'https://sea-eu.org/being-sea-eu-conference/'),
    jsonb_build_object('value', '≈300', 'label', 'participantes vindos de toda a Europa', 'source', 'https://sea-eu.org/hundreds-of-researchers-from-across-europe-have-gathered-at-the-university-of-gdansk-the-being-sea-eu-conference-has-begun/'),
    jsonb_build_object('value', '9', 'label', 'universidades costeiras parceiras na aliança SEA-EU', 'source', 'https://sea-eu.org/hundreds-of-researchers-from-across-europe-have-gathered-at-the-university-of-gdansk-the-being-sea-eu-conference-has-begun/'),
    jsonb_build_object('value', '5', 'label', 'painéis temáticos', 'source', 'https://sea-eu.org/hundreds-of-researchers-from-across-europe-have-gathered-at-the-university-of-gdansk-the-being-sea-eu-conference-has-begun/'),
    jsonb_build_object('value', '100+', 'label', 'apresentações ao longo da conferência', 'source', 'https://sea-eu.org/hundreds-of-researchers-from-across-europe-have-gathered-at-the-university-of-gdansk-the-being-sea-eu-conference-has-begun/')
  ),
  sources = jsonb_build_array(
    jsonb_build_object('label', 'Programa oficial · painel Student-Led Projects', 'url', 'https://beingsea-eu.ug.edu.pl/event/student-led-projects-panel/'),
    jsonb_build_object('label', 'SEA-EU · abertura da conferência, com galeria fotográfica oficial', 'url', 'https://sea-eu.org/hundreds-of-researchers-from-across-europe-have-gathered-at-the-university-of-gdansk-the-being-sea-eu-conference-has-begun/'),
    jsonb_build_object('label', 'Being SEA-EU Conference', 'url', 'https://sea-eu.org/being-sea-eu-conference/')
  ),
  body_html = replace(body_html,
    'aliança SEA-EU.</p>',
    'aliança SEA-EU.</p><blockquote><p>“O programa leva-nos à investigação climática e costeira, à saúde, à biotecnologia, à educação digital, às finanças verdes e à economia azul — um reflexo muito fiel da amplitude da nossa aliança.”</p><p>Prof. Piotr Stepnowski, reitor da Universidade de Gdańsk, na abertura da conferência, segundo a <a href="https://sea-eu.org/hundreds-of-researchers-from-across-europe-have-gathered-at-the-university-of-gdansk-the-being-sea-eu-conference-has-begun/">SEA-EU</a> (tradução livre).</p></blockquote>'),
  translations = jsonb_set(
    jsonb_set(translations, '{en,body_html}', to_jsonb(replace(translations->'en'->>'body_html',
      'held on 15–17 September.</p>',
      'held on 15–17 September.</p><blockquote><p>“The program takes us into climate and coastal research, health, biotechnology, digital education, green finance, and blue economy – a very good reflection of the breadth of our alliance.”</p><p>Prof. Piotr Stepnowski, Rector of the University of Gdańsk, opening the conference, as reported by <a href="https://sea-eu.org/hundreds-of-researchers-from-across-europe-have-gathered-at-the-university-of-gdansk-the-being-sea-eu-conference-has-begun/">SEA-EU</a>.</p></blockquote>'))),
    '{en,key_facts}', jsonb_build_array(
      jsonb_build_object('value', '15–17', 'label', 'September 2026, three days of conference', 'source', 'https://sea-eu.org/being-sea-eu-conference/'),
      jsonb_build_object('value', '≈300', 'label', 'participants from across Europe', 'source', 'https://sea-eu.org/hundreds-of-researchers-from-across-europe-have-gathered-at-the-university-of-gdansk-the-being-sea-eu-conference-has-begun/'),
      jsonb_build_object('value', '9', 'label', 'coastal partner universities in the SEA-EU alliance', 'source', 'https://sea-eu.org/hundreds-of-researchers-from-across-europe-have-gathered-at-the-university-of-gdansk-the-being-sea-eu-conference-has-begun/'),
      jsonb_build_object('value', '5', 'label', 'thematic panels', 'source', 'https://sea-eu.org/hundreds-of-researchers-from-across-europe-have-gathered-at-the-university-of-gdansk-the-being-sea-eu-conference-has-begun/'),
      jsonb_build_object('value', '100+', 'label', 'presentations across the conference', 'source', 'https://sea-eu.org/hundreds-of-researchers-from-across-europe-have-gathered-at-the-university-of-gdansk-the-being-sea-eu-conference-has-begun/')
    ))
where slug = 'facodi-apresentada-em-gdansk'
  and position('aliança SEA-EU.</p>' in body_html) > 0
  and position('held on 15–17 September.</p>' in translations->'en'->>'body_html') > 0
  and position('Stepnowski' in body_html) = 0;

-- SEA-EU Student-Led Projects 2026: the terms of the call, from the official call page and document.
update facodi.publications set
  key_facts = jsonb_build_array(
    jsonb_build_object('value', '3.ª', 'label', 'edição consecutiva da iniciativa Student-Led Projects', 'source', 'https://sea-eu.org/student-led-projects-call-2026/'),
    jsonb_build_object('value', '4000 €', 'label', 'financiamento máximo por projeto', 'source', 'https://sea-eu.org/student-led-projects-call-2026/'),
    jsonb_build_object('value', '2+', 'label', 'estudantes de universidades parceiras diferentes, no mínimo, por projeto', 'source', 'https://sea-eu.org/student-led-projects-call-2026/'),
    jsonb_build_object('value', '16.03–30.11', 'label', 'fase de execução dos projetos em 2026', 'source', 'https://sea-eu.org/student-led-projects-call-2026/')
  ),
  sources = sources || jsonb_build_array(
    jsonb_build_object('label', 'SEA-EU · regulamento da call (PDF)', 'url', 'https://sea-eu.org/wp-content/uploads/2025/11/Call-for-Projects.pdf')
  ),
  translations = jsonb_set(jsonb_set(translations,
    '{en,sources}', jsonb_build_array(
      jsonb_build_object('label', 'SEA-EU · Student-Led Projects call 2026', 'url', 'https://sea-eu.org/student-led-projects-call-2026/'),
      jsonb_build_object('label', 'SEA-EU · Student-Led Projects initiative', 'url', 'https://sea-eu.org/student-led-projects/'),
      jsonb_build_object('label', 'SEA-EU · call document (PDF)', 'url', 'https://sea-eu.org/wp-content/uploads/2025/11/Call-for-Projects.pdf'),
      jsonb_build_object('label', 'FACODI institutional background', 'url', 'https://edu-facodi.odoo.com/sobre')
    )),
    '{en,key_facts}', jsonb_build_array(
      jsonb_build_object('value', '3rd', 'label', 'consecutive round of the Student-Led Projects initiative', 'source', 'https://sea-eu.org/student-led-projects-call-2026/'),
      jsonb_build_object('value', '€4,000', 'label', 'maximum funding per project', 'source', 'https://sea-eu.org/student-led-projects-call-2026/'),
      jsonb_build_object('value', '2+', 'label', 'students from different partner universities, at minimum, per project', 'source', 'https://sea-eu.org/student-led-projects-call-2026/'),
      jsonb_build_object('value', '16.03–30.11', 'label', 'project phase in 2026', 'source', 'https://sea-eu.org/student-led-projects-call-2026/')
    ))
where slug = 'sea-eu-student-led-projects-2026'
  and not sources @> '[{"url": "https://sea-eu.org/wp-content/uploads/2025/11/Call-for-Projects.pdf"}]';
