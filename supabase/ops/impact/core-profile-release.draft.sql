-- REVIEW ONLY. Do not apply to production until stage 1 is approved.
-- Preserve the existing trigger and RLS; change only the permitted write projection.
create or replace function facodi.learner_profile_release_pause_v1() returns trigger
language plpgsql security invoker set search_path='' as $gate$
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
  if tg_op = 'INSERT' then
    if new.impact_opt_in is false and new.adult_attested is false
      and new.impact_notice_version is null and new.impact_consented_at is null
      and new.age_band is null and new.region_group is null
      and new.education_level is null and new.employment_status is null
      and new.digital_confidence is null
    then return new; end if;
  elsif tg_op = 'UPDATE' then
    -- Core edits must preserve every impact column, including the original timestamp.
    if row(new.user_id,new.created_at,new.impact_opt_in,new.adult_attested,
           new.impact_notice_version,new.impact_consented_at,new.age_band,new.region_group,
           new.education_level,new.employment_status,new.digital_confidence)
       is not distinct from
       row(old.user_id,old.created_at,old.impact_opt_in,old.adult_attested,
           old.impact_notice_version,old.impact_consented_at,old.age_band,old.region_group,
           old.education_level,old.employment_status,old.digital_confidence)
    then return new; end if;
    -- The separate withdrawal path must retain the educational preferences.
    -- The existing stamp trigger clears impact-only columns before constraints run.
    if new.impact_opt_in is false
      and row(new.user_id,new.learning_context,new.primary_goal,new.institution_type,new.created_at)
        is not distinct from row(old.user_id,old.learning_context,old.primary_goal,old.institution_type,old.created_at)
    then return new; end if;
  end if;
  raise exception using errcode='42501', message='FACODI impact collection is paused';
end $gate$;
revoke execute on function facodi.learner_profile_release_pause_v1() from public, anon, authenticated;
