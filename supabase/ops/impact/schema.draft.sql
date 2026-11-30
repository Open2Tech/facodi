-- REVIEW-ONLY SQL. Do not apply to production until privacy and pedagogical gates pass.
-- Fixed eight-item instrument v1, reusable across projects and cohorts.
-- No client/API grants, no service_role grants, no policies, no seed participants.
begin;
create table facodi.impact_cohorts (
 id uuid primary key default gen_random_uuid(),
 project_key text not null check (project_key ~ '^[a-z0-9][a-z0-9-]{0,79}$'),
 cycle_key text not null check (cycle_key ~ '^[a-z0-9][a-z0-9-]{0,79}$'),
 instrument_key text not null default 'digital-confidence-v1' check (instrument_key = 'digital-confidence-v1'),
 title text not null check (char_length(btrim(title)) between 1 and 200),
 status text not null default 'draft' check (status in ('draft','closed')),
 created_at timestamptz not null default now(),
 unique(project_key,cycle_key)
);
create table facodi.impact_participants (
 cohort_id uuid not null references facodi.impact_cohorts(id) on delete restrict,
 id uuid not null default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(cohort_id,id),
 unique(cohort_id,user_id)
);
create index impact_participants_user_idx on facodi.impact_participants(user_id);
create table facodi.impact_assessments (
 cohort_id uuid not null,
 participant_id uuid not null,
 phase text not null check (phase in ('entry','exit','followup_6m')),
 scores smallint[] not null,
 submitted_at timestamptz not null default now(),
 primary key(cohort_id,participant_id,phase),
 foreign key(cohort_id,participant_id) references facodi.impact_participants(cohort_id,id) on delete cascade,
 constraint impact_scores_v1_shape check (
   array_ndims(scores)=1 and array_lower(scores,1)=1 and cardinality(scores)=8
 ),
 constraint impact_scores_v1_range check (1 <= all(scores) and 5 >= all(scores))
);
alter table facodi.impact_cohorts enable row level security;
alter table facodi.impact_participants enable row level security;
alter table facodi.impact_assessments enable row level security;
revoke all on facodi.impact_cohorts,facodi.impact_participants,facodi.impact_assessments from public,anon,authenticated,service_role;
comment on table facodi.impact_assessments is 'Draft owner-only design. No collection until separate approved consent, access and assessment windows are implemented. NULL score means unanswered, never zero.';
commit;
