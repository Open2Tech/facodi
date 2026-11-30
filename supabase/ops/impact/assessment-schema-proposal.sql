-- PROPOSAL ONLY: not a migration, not applied to production.
-- Before activation: privacy review, approved instrument/notice, tested RLS and user rights.
-- A version's question definitions must not change once used. No public catalog or user data seed.
create table facodi.impact_instruments (
  id uuid primary key default gen_random_uuid(),
  key text not null check (key ~ '^[a-z][a-z0-9_]{0,63}$'),
  version integer not null check (version > 0),
  title text not null check (length(btrim(title)) between 1 and 200),
  unique (key, version)
);
create table facodi.impact_questions (
  instrument_id uuid not null references facodi.impact_instruments(id),
  question_key text not null check (question_key ~ '^[a-z][a-z0-9_]{0,63}$'),
  position smallint not null check (position between 1 and 50),
  label text not null check (length(btrim(label)) between 1 and 500),
  primary key (instrument_id, question_key),
  unique (instrument_id, position)
);
create table facodi.impact_cycles (
  id uuid primary key default gen_random_uuid(),
  project_key text not null check (project_key ~ '^[a-z][a-z0-9_]{0,63}$'),
  cycle_key text not null check (cycle_key ~ '^[a-z][a-z0-9_]{0,63}$'),
  instrument_id uuid not null references facodi.impact_instruments(id),
  status text not null default 'draft' check (status in ('draft','active','closed')),
  unique (project_key, cycle_key),
  unique (id, instrument_id)
);
create index impact_cycles_instrument_idx on facodi.impact_cycles(instrument_id);
create table facodi.impact_participations (
  cycle_id uuid not null references facodi.impact_cycles(id),
  user_id uuid not null references auth.users(id) on delete cascade,
  -- Current participation state, not independent evidence of consent delivery.
  notice_version text not null check (length(btrim(notice_version)) between 1 and 80),
  joined_at timestamptz not null default now(),
  primary key (cycle_id, user_id)
);
create index impact_participations_user_idx on facodi.impact_participations(user_id);
create table facodi.impact_answers (
  cycle_id uuid not null,
  user_id uuid not null,
  instrument_id uuid not null,
  phase text not null check (phase in ('baseline','exit','follow_up')),
  question_key text not null,
  score smallint not null check (score between 1 and 5),
  primary key (cycle_id,user_id,phase,question_key),
  foreign key (cycle_id,user_id) references facodi.impact_participations(cycle_id,user_id) on delete cascade,
  foreign key (cycle_id,instrument_id) references facodi.impact_cycles(id,instrument_id),
  foreign key (instrument_id,question_key) references facodi.impact_questions(instrument_id,question_key)
);
create index impact_answers_question_idx on facodi.impact_answers(instrument_id,question_key);
create index impact_answers_cycle_instrument_idx on facodi.impact_answers(cycle_id,instrument_id);
-- Default deny: no browser or server API collection enabled by this proposal.
alter table facodi.impact_instruments enable row level security;
alter table facodi.impact_questions enable row level security;
alter table facodi.impact_cycles enable row level security;
alter table facodi.impact_participations enable row level security;
alter table facodi.impact_answers enable row level security;
revoke all on facodi.impact_instruments,facodi.impact_questions,facodi.impact_cycles,
  facodi.impact_participations,facodi.impact_answers from public,anon,authenticated,service_role;
-- Future migration must define a bounded activation and submission contract with immutable
-- instrument versions, window checks, explicit opt-in, self-service withdrawal and access isolation.
