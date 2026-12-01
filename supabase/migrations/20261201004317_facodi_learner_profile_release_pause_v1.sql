set local lock_timeout='3s';
set local statement_timeout='15s';
create function facodi.learner_profile_release_pause_v1() returns trigger
language plpgsql security invoker set search_path='' as $gate$
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
  if tg_op = 'UPDATE' then
    -- Allow withdrawal (including idempotent retry) only, preserving core preferences.
    -- The existing stamp trigger clears all impact-only fields when opt-in is false.
    if new.impact_opt_in is false
      and row(new.user_id,new.learning_context,new.primary_goal,new.institution_type,new.created_at)
        is not distinct from row(old.user_id,old.learning_context,old.primary_goal,old.institution_type,old.created_at)
    then return new; end if;
  end if;
  raise exception using errcode='42501', message='FACODI learner profile collection is paused';
end $gate$;
revoke execute on function facodi.learner_profile_release_pause_v1() from public, anon, authenticated;
create trigger learner_profile_release_gate before insert or update on facodi.learner_profiles
for each row execute function facodi.learner_profile_release_pause_v1();