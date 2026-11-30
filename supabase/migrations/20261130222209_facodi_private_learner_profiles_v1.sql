-- FACODI private optional learning profile; never mirror individual rows to Odoo.
-- Additive, no backfill, no auth triggers, no changes to existing profile or roles.
create table facodi.learner_profiles (
 user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
 learning_context text check (learning_context in ('secondary_student','higher_education_student','educator','professional','independent_learner','organization_representative','other')),
 primary_goal text check (primary_goal in ('academic_support','digital_skills','professional_development','career_transition','lifelong_learning','teaching','institutional_collaboration','other')),
 institution_type text check (institution_type in ('university','polytechnic','school','training_center','company','nonprofit','public_body','none','other')),
 impact_opt_in boolean not null default false,
 impact_notice_version text check (char_length(btrim(impact_notice_version)) between 1 and 80),
 impact_consented_at timestamptz,
 adult_attested boolean not null default false,
 age_band text check (age_band in ('18_24','25_44','45_54','55_64','65_74','75_plus')),
 region_group text check (region_group in ('faro','algarve_other','portugal_other','brazil','eu_other','outside_eu')),
 education_level text check (education_level in ('below_secondary','secondary','postsecondary','higher_education','other')),
 employment_status text check (employment_status in ('employed','self_employed','seeking_work','student','retired','other_inactive')),
 digital_confidence smallint check (digital_confidence between 1 and 5),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 constraint learner_impact_requires_choice check (
 (impact_opt_in and adult_attested and impact_notice_version is not null and impact_consented_at is not null)
 or (not impact_opt_in and not adult_attested and impact_notice_version is null and impact_consented_at is null and age_band is null and region_group is null and education_level is null and employment_status is null and digital_confidence is null)
 )
);
alter table facodi.learner_profiles enable row level security;
revoke all on facodi.learner_profiles from public, anon, authenticated;
grant select, delete on facodi.learner_profiles to authenticated;
grant insert (user_id,learning_context,primary_goal,institution_type,impact_opt_in,impact_notice_version,adult_attested,age_band,region_group,education_level,employment_status,digital_confidence) on facodi.learner_profiles to authenticated;
grant update (learning_context,primary_goal,institution_type,impact_opt_in,impact_notice_version,adult_attested,age_band,region_group,education_level,employment_status,digital_confidence) on facodi.learner_profiles to authenticated;
grant select,insert,update,delete on facodi.learner_profiles to service_role;
create policy learner_profiles_select_own on facodi.learner_profiles for select to authenticated using ((select auth.uid())=user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');
create policy learner_profiles_insert_own on facodi.learner_profiles for insert to authenticated with check ((select auth.uid())=user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');
create policy learner_profiles_update_own on facodi.learner_profiles for update to authenticated using ((select auth.uid())=user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false') with check ((select auth.uid())=user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');
create policy learner_profiles_delete_own on facodi.learner_profiles for delete to authenticated using ((select auth.uid())=user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');
create function facodi.learner_profile_stamp_v1() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 new.updated_at := now();
 if not new.impact_opt_in then
  new.impact_consented_at := null;
  new.impact_notice_version := null;
  new.adult_attested := false;
  new.age_band := null;
  new.region_group := null;
  new.education_level := null;
  new.employment_status := null;
  new.digital_confidence := null;
 elsif tg_op='INSERT' then
  new.impact_consented_at := now();
 elsif not old.impact_opt_in or new.impact_notice_version is distinct from old.impact_notice_version then
  new.impact_consented_at := now();
 else
  new.impact_consented_at := old.impact_consented_at;
 end if;
 return new;
end $$;
revoke execute on function facodi.learner_profile_stamp_v1() from public,anon,authenticated;
create trigger learner_profile_stamp before insert or update on facodi.learner_profiles for each row execute function facodi.learner_profile_stamp_v1();
comment on table facodi.learner_profiles is 'Optional private FACODI self-declared profile. No backfill or student identity replication to Odoo. Impact fields only after affirmative, adult-attested, versioned choice. No reporting activation until privacy and eligibility review.';
comment on column facodi.learner_profiles.impact_opt_in is 'Current optional impact participation choice, not general marketing consent. Withdrawal clears the impact-only fields. No external sharing of individual rows.';

