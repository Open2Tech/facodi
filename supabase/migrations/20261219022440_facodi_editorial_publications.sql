-- Editorial publications and public profile enrichment for the institutional surface.
-- One shared model covers news, stories, events and announcements through `category`.

create table facodi.publications (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  category text not null default 'update'
    check (category in ('update', 'milestone', 'event', 'partnership', 'initiative', 'story', 'announcement')),
  tags text[] not null default '{}',
  original_language text not null default 'pt' check (original_language in ('pt', 'en', 'es', 'fr')),
  title text not null check (length(btrim(title)) between 3 and 220),
  summary text not null default '' check (length(summary) <= 600),
  body_html text not null default '',
  cover_image_url text check (cover_image_url is null or cover_image_url ~ '^(https://|/)'),
  cover_image_alt text,
  published_on date not null default current_date,
  date_precision text not null default 'day' check (date_precision in ('day', 'month', 'year')),
  publication_state text not null default 'draft' check (publication_state in ('draft', 'published', 'archived')),
  origin text not null default 'manual' check (origin in ('manual', 'recovered')),
  provenance_note text,
  sources jsonb not null default '[]' check (jsonb_typeof(sources) = 'array'),
  historical_urls text[] not null default '{}',
  translations jsonb not null default '{}' check (jsonb_typeof(translations) = 'object'),
  seo_title text check (seo_title is null or length(seo_title) <= 70),
  seo_description text check (seo_description is null or length(seo_description) <= 170),
  published_at timestamptz,
  created_by uuid default auth.uid(),
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table facodi.publications is
  'FACODI editorial publications (news, stories, events, announcements). No hard deletes: archive instead.';
comment on column facodi.publications.translations is
  'Per-locale editorial versions: {"en": {"title", "summary", "body_html", "sources", "provenance_note"}}.';

create index publications_public_feed_idx on facodi.publications (published_on desc, id)
  where publication_state = 'published';
create index publications_category_idx on facodi.publications (category, published_on desc)
  where publication_state = 'published';

create or replace function facodi.publications_track_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  if new.publication_state = 'published' and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end;
$$;

create trigger publications_track_changes
  before insert or update on facodi.publications
  for each row execute function facodi.publications_track_changes();

create table facodi.publication_people (
  publication_id uuid not null references facodi.publications (id) on delete cascade,
  profile_id uuid not null references facodi.project_profiles (id) on delete restrict,
  role text not null check (role in ('author', 'contributor', 'reviewer', 'translator', 'curator', 'maintainer', 'subject', 'institution')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  primary key (publication_id, profile_id, role)
);

comment on table facodi.publication_people is
  'Verifiable relations between publications and project profiles (authorship, subject, institution...).';

create index publication_people_profile_idx on facodi.publication_people (profile_id);

alter table facodi.project_milestones
  add column publication_id uuid references facodi.publications (id) on delete set null;
create index project_milestones_publication_idx on facodi.project_milestones (publication_id);

alter table facodi.project_profiles
  add column links jsonb not null default '[]' check (jsonb_typeof(links) = 'array'),
  add column photo_url text check (photo_url is null or photo_url ~ '^(https://|/)'),
  add column affiliation text;

comment on column facodi.project_profiles.links is
  'Authorised public professional links: [{"kind": "linkedin|github|website", "url": "https://..."}].';
comment on column facodi.project_profiles.photo_url is
  'Authorised public photograph. Shown only while the profile itself is publicly visible.';

alter table facodi.publications enable row level security;
alter table facodi.publication_people enable row level security;

create policy publications_public_read on facodi.publications
  for select to anon, authenticated
  using (publication_state = 'published');
create policy publications_editor_manage on facodi.publications
  for all to authenticated
  using ((select facodi.is_facodi_editor()))
  with check ((select facodi.is_facodi_editor()));

create policy publication_people_public_read on facodi.publication_people
  for select to anon, authenticated
  using (
    exists (select 1 from facodi.publications p where p.id = publication_id and p.publication_state = 'published')
    and exists (select 1 from facodi.project_profiles pp where pp.id = profile_id)
  );
create policy publication_people_editor_manage on facodi.publication_people
  for all to authenticated
  using ((select facodi.is_facodi_editor()))
  with check ((select facodi.is_facodi_editor()));

revoke all on facodi.publications, facodi.publication_people from anon, authenticated;
grant select on facodi.publications, facodi.publication_people to anon, authenticated;
grant insert, update on facodi.publications to authenticated;
grant insert, delete on facodi.publication_people to authenticated;
