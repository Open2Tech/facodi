-- Bounded, manual editorial intake: 20 selected public references, all drafts.
-- No curriculum links, grants, new tables, source claims or publication.
begin;
select pg_advisory_xact_lock(391726, 74);
create temporary table culture_pilot_candidates on commit drop as
with manifest(youtube_id, theme, playlist_slug, description) as (values
  ('h30BO_6kFNM', 'society', 'curtas-brasileiros-cinema-de-autor', 'Uma proposta de reflexão sobre consumo, desigualdade e dignidade.'),
  ('NkdqLKFXuV8', 'cinema', 'curtas-brasileiros-cinema-de-autor', 'Explora narrativa, linguagem cinematográfica e a construção do ponto de vista.'),
  ('Qe6RGrCE2fc', 'history', 'silvio-tendler-historia-e-sociedade', 'Convida à investigação de fontes sobre a história política brasileira.'),
  ('gy9sNbPzjV0', 'history', 'silvio-tendler-historia-e-sociedade', 'Compara as perspetivas do documentário com fontes históricas sobre 1964.'),
  ('LFzNVo8KIKg', 'society', 'silvio-tendler-historia-e-sociedade', 'Uma referência para explorar os debates sobre fome e desigualdade.'),
  ('ifZ7PNTazgY', 'society', 'silvio-tendler-historia-e-sociedade', 'Um ponto de partida para investigar globalização, espaço e desigualdades.'),
  ('6-lC2PeB9-o', 'history', 'silvio-tendler-historia-e-sociedade', 'Investiga diferentes interpretações dos acontecimentos do século XX.'),
  ('CYSJA6b3YEM', 'lusophony', 'cinema-africano-lusofono', 'Explora memória, independência e construção histórica da Guiné-Bissau.'),
  ('RXsC-xV7RMk', 'lusophony', 'cinema-africano-lusofono', 'Uma referência para investigar as memórias sociais das roças de São Tomé e Príncipe.'),
  ('KUE5pqiqTz0', 'lusophony', 'cinema-africano-lusofono', 'Reflete sobre participação cívica e formas de expressão na sociedade.'),
  ('aqz-KE-bpKQ', 'arts', 'blender-open-movies-animacao-e-ficcao-cientifica', 'Observa a construção visual, o movimento e a expressão de personagens animadas.'),
  ('eRsGyueVLvQ', 'arts', 'blender-open-movies-animacao-e-ficcao-cientifica', 'Investiga como a animação digital pode construir ambientes e emoções.'),
  ('R6MlUcmOul8', 'arts', 'blender-open-movies-animacao-e-ficcao-cientifica', 'Explora a relação entre imagem real, efeitos digitais e narrativa.'),
  ('WhWc3b3KhnY', 'arts', 'blender-open-movies-animacao-e-ficcao-cientifica', 'Observa iluminação, composição e narrativa visual.'),
  ('UXqq0ZvbOnk', 'arts', 'blender-open-movies-animacao-e-ficcao-cientifica', 'Explora a criação de ambientes, personagens e movimento em computação gráfica.'),
  ('u9lj-c29dxI', 'arts', 'blender-open-movies-animacao-e-ficcao-cientifica', 'Observa o ritmo, a expressividade e a construção da ação em animação.'),
  ('PVGeM40dABA', 'arts', 'blender-open-movies-animacao-e-ficcao-cientifica', 'Uma referência para observar ritmo e linguagem visual na animação.'),
  ('Z6zwCGPIP-k', 'cinema', 'mazzaropi-classicos-do-cinema-brasileiro', 'Explora representações culturais e o humor no cinema popular brasileiro.'),
  ('chjyJKuScZ0', 'cinema', 'mazzaropi-classicos-do-cinema-brasileiro', 'Investiga a relação entre cultura popular, humor e identidade coletiva.'),
  ('UboKqML7Vwo', 'cinema', 'mazzaropi-classicos-do-cinema-brasileiro', 'Uma referência para observar personagens e representações sociais no cinema brasileiro.')
)
select distinct on (v.youtube_id) v.id as tube_video_id, v.youtube_id, v.title,
  coalesce(nullif(v.language,''),'und') as language, v.channel_name,
  p.id as playlist_id, p.name as collection_title, m.theme, m.description,
  pv.notes as source_notes, p.metadata->'source_evidence_by_video'->v.youtube_id as evidence,
  'https://www.youtube.com/watch?v='||v.youtube_id as canonical_url
from manifest m join public.playlists p on p.slug=m.playlist_slug
join public.playlist_videos pv on pv.playlist_id=p.id
join public.videos v on v.id=pv.video_id and v.youtube_id=m.youtube_id
where p.is_public and not p.is_ordered and p.course_code is null and p.unit_code is null
  and p.metadata->>'section'='tv-tube' and p.metadata->>'format'='cinema'
  and v.youtube_id ~ '^[A-Za-z0-9_-]{11}$' and nullif(btrim(v.title),'') is not null
order by v.youtube_id,p.id;

do $$ begin
  if (select count(*) from pg_temp.culture_pilot_candidates) <> 20 then
    raise exception 'Cultural pilot eligibility changed; review manifest before intake';
  end if;
end $$;

insert into facodi.learning_objects(object_type,title,slug,description,tags,language,status,published,source_type,source_id,source_url,metadata)
select 'video',c.title,'cultura-youtube-'||c.youtube_id,c.description,
  array['facodi-cultura','tube-o2',c.theme],c.language,'draft',false,'tube',c.youtube_id,c.canonical_url,
  jsonb_build_object('youtube_video_id',c.youtube_id,'channel_name',c.channel_name,
    'origin','manual','full_video_reviewed',false,'content_license_verified',false,
    'review_scope','cultural_reference_pending_editorial_review',
    'culture',jsonb_strip_nulls(jsonb_build_object('version',1,'batch','culture-pilot-v1','theme',c.theme,
      'playlist_id',c.playlist_id,'collection_title',c.collection_title,'tube_video_id',c.tube_video_id,
      'director',c.evidence->'director','production_year',c.evidence->'production_year')))
from pg_temp.culture_pilot_candidates c
where not exists(select 1 from facodi.learning_objects o where
  o.source_url=c.canonical_url or o.source_id=c.youtube_id or o.metadata->>'youtube_video_id'=c.youtube_id)
and not exists(select 1 from facodi.youtube_videos y where y.youtube_video_id=c.youtube_id)
on conflict do nothing;

-- Link only this batch's own drafts; never overwrite another source or published record.
insert into facodi.youtube_videos(learning_object_id,youtube_video_id,canonical_url,title,channel_title,language,status,metadata)
select o.id,c.youtube_id,c.canonical_url,c.title,c.channel_name,c.language,'pending',
  jsonb_build_object('origin','tube-o2','culture_batch','culture-pilot-v1','playback_verified',false)
from pg_temp.culture_pilot_candidates c join facodi.learning_objects o on o.source_type='tube' and o.source_id=c.youtube_id
where o.metadata#>>'{culture,batch}'='culture-pilot-v1' and not o.published and o.status='draft'
on conflict(youtube_video_id) do nothing;

insert into facodi.external_sources(learning_object_id,source_type,external_id,source_url,title,metadata)
select o.id,'other','tube-o2:'||c.tube_video_id,'https://open2.tech/playlists/'||c.playlist_id,c.collection_title,
  jsonb_build_object('origin','tube-o2','culture_batch','culture-pilot-v1','source_notes',c.source_notes,
    'upstream_evidence',c.evidence,'source_verification','pending','youtube_id',c.youtube_id)
from pg_temp.culture_pilot_candidates c join facodi.learning_objects o on o.source_type='tube' and o.source_id=c.youtube_id
where o.metadata#>>'{culture,batch}'='culture-pilot-v1' and not o.published and o.status='draft'
on conflict do nothing;

do $$ begin
  if exists(select 1 from pg_temp.culture_pilot_candidates c
    join facodi.learning_objects o on o.source_type='tube' and o.source_id=c.youtube_id
    where o.metadata#>>'{culture,batch}'='culture-pilot-v1' and not o.published and o.status='draft'
    and (not exists(select 1 from facodi.youtube_videos y where y.youtube_video_id=c.youtube_id and y.learning_object_id=o.id)
      or not exists(select 1 from facodi.external_sources s where s.source_type='other' and s.external_id='tube-o2:'||c.tube_video_id and s.learning_object_id=o.id))) then
    raise exception 'Cultural intake identity conflict; transaction rolled back';
  end if;
end $$;
commit;
