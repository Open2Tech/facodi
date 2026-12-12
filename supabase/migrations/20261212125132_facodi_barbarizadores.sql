-- Private, goal-oriented study plans. Existing catalogue and progress are untouched.
create table facodi.barbarizadores (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  unit_id uuid references facodi.curricular_units(id) on delete set null,
  goal text not null check (char_length(btrim(goal)) between 3 and 160),
  start_date date not null,
  target_date date not null check (target_date >= start_date),
  sequence_ids uuid[] not null default '{}' check (
    cardinality(sequence_ids) <= 12 and coalesce(array_ndims(sequence_ids), 1) = 1
    and array_position(sequence_ids, null) is null
  ),
  completed_steps text[] not null default '{}' check (
    cardinality(completed_steps) <= 15 and coalesce(array_ndims(completed_steps), 1) = 1
    and array_position(completed_steps, null) is null
    and completed_steps <@ (array['diagnose','practice','review'] || sequence_ids::text[])
  ),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table facodi.barbarizadores is
  'Owner-only study roadmaps. Sequence IDs are private user selections, resolved against the live public curriculum; checklist completion is self-declared, not academic or video progress.';
create index barbarizadores_owner_updated_idx on facodi.barbarizadores(owner_id, updated_at desc);
create index barbarizadores_unit_idx on facodi.barbarizadores(unit_id);
create trigger barbarizadores_set_updated_at before update on facodi.barbarizadores
  for each row execute function facodi.set_updated_at();

alter table facodi.barbarizadores enable row level security;
revoke all on facodi.barbarizadores from public, anon, authenticated;
grant select on facodi.barbarizadores to authenticated;
grant insert (unit_id, goal, start_date, target_date, sequence_ids) on facodi.barbarizadores to authenticated;
grant update (completed_steps, archived_at) on facodi.barbarizadores to authenticated;

create policy barbarizadores_read_own on facodi.barbarizadores for select to authenticated
  using ((select auth.uid()) = owner_id and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean), false));
create policy barbarizadores_insert_own on facodi.barbarizadores for insert to authenticated
  with check (
    (select auth.uid()) = owner_id and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean), false)
    and exists (
      select 1 from facodi.curricular_units u join facodi.courses c on c.id = u.course_id
      where u.id = unit_id and u.published and u.status = 'active' and u.slug is not null
      and c.published and c.status = 'active'
    )
  );
create policy barbarizadores_update_own on facodi.barbarizadores for update to authenticated
  using ((select auth.uid()) = owner_id and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean), false))
  with check ((select auth.uid()) = owner_id and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean), false));
