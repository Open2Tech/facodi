-- Private, self-reported formative practice milestones, separate from formal lesson progress.
-- Add future authored challenge IDs through a versioned migration; never persist answers or attempts.
create table facodi.lab_challenge_progress (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  model_kind text not null,
  challenge_id text not null,
  completed_at timestamptz not null default now(),
  primary key (user_id, model_kind, challenge_id),
  constraint lab_challenge_progress_known_challenge check ((model_kind, challenge_id) in (
    ('quadratic', 'quadraticVertex'),
    ('vector_sum', 'vectorLength'),
    ('linear_transform', 'linearDet'),
    ('derivative', 'derivativeSlope'),
    ('euler', 'eulerEnd'),
    ('riemann', 'riemannMid'),
    ('kinematics', 'motionVelocity'),
    ('harmonic', 'harmonicPeriod'),
    ('first_law', 'energyChange'),
    ('series_circuit', 'seriesResistance'),
    ('descriptive_stats', 'statsMedian'),
    ('binomial', 'binomialOne'),
    ('bayes', 'bayesPosterior'),
    ('break_even', 'breakEvenUnits'),
    ('market_equilibrium', 'marketShortage'),
    ('ideal_gas', 'gasRatio'),
    ('mendelian', 'mendelianRecessive'),
    ('population', 'populationZero'),
    ('bubble_sort', 'bubbleSorted'),
    ('bubble_sort', 'bubbleReverse'),
    ('search_algorithms', 'searchLast'),
    ('search_algorithms', 'searchMissing'),
    ('sort_comparison', 'sortNearly'),
    ('sort_comparison', 'sortSwaps')
  ))
);

comment on table facodi.lab_challenge_progress is
  'Private formative practice milestones, self-reported by the learner. Not grades, attendance, or course credit.';

alter table facodi.lab_challenge_progress enable row level security;
revoke all on table facodi.lab_challenge_progress from public, anon, authenticated, service_role;
grant select, delete on table facodi.lab_challenge_progress to authenticated;
grant insert (model_kind, challenge_id) on table facodi.lab_challenge_progress to authenticated;

create policy lab_challenge_progress_owner_select on facodi.lab_challenge_progress
  for select to authenticated using (user_id = (select auth.uid()));
create policy lab_challenge_progress_owner_insert on facodi.lab_challenge_progress
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy lab_challenge_progress_owner_delete on facodi.lab_challenge_progress
  for delete to authenticated using (user_id = (select auth.uid()));
