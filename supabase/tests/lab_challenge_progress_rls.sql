-- Run on an isolated local/staging database after the migration, as postgres.
-- Creates disposable identities and rolls them back. Never run against production learner accounts.
begin;
insert into auth.users(id,email,aud,role)
values ('7cdd8000-7cab-4a01-8b5c-000000000001','lab-progress-a@example.invalid','authenticated','authenticated'),
       ('7cdd8000-7cab-4a01-8b5c-000000000002','lab-progress-b@example.invalid','authenticated','authenticated');

do $$
begin
  if has_table_privilege('anon','facodi.lab_challenge_progress','SELECT')
    or has_any_column_privilege('anon','facodi.lab_challenge_progress','INSERT')
    or has_table_privilege('anon','facodi.lab_challenge_progress','DELETE')
    or has_table_privilege('authenticated','facodi.lab_challenge_progress','UPDATE')
    or has_table_privilege('authenticated','facodi.lab_challenge_progress','TRUNCATE')
    or has_column_privilege('authenticated','facodi.lab_challenge_progress','user_id','INSERT')
    or has_column_privilege('authenticated','facodi.lab_challenge_progress','completed_at','INSERT') then
    raise exception 'Unexpected progress privileges';
  end if;
end $$;

set local role authenticated;
select set_config('request.jwt.claim.sub','7cdd8000-7cab-4a01-8b5c-000000000001',true);
select set_config('request.jwt.claims','{"sub":"7cdd8000-7cab-4a01-8b5c-000000000001","role":"authenticated"}',true);
insert into facodi.lab_challenge_progress(model_kind,challenge_id) values ('bubble_sort','bubbleSorted');
insert into facodi.lab_challenge_progress(model_kind,challenge_id) values ('bubble_sort','bubbleSorted') on conflict do nothing;
do $$
begin
  if (select count(*) from facodi.lab_challenge_progress) <> 1 then raise exception 'Retry must be idempotent'; end if;
  begin
    insert into facodi.lab_challenge_progress(model_kind,challenge_id) values ('bubble_sort','searchLast');
    raise exception 'Mismatched challenge was accepted';
  exception when check_violation then null;
  end;
  begin
    insert into facodi.lab_challenge_progress(user_id,model_kind,challenge_id)
    values ('7cdd8000-7cab-4a01-8b5c-000000000002','bubble_sort','bubbleReverse');
    raise exception 'Client could supply another owner';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub','7cdd8000-7cab-4a01-8b5c-000000000002',true);
select set_config('request.jwt.claims','{"sub":"7cdd8000-7cab-4a01-8b5c-000000000002","role":"authenticated"}',true);
do $$
begin
  if exists(select 1 from facodi.lab_challenge_progress) then raise exception 'Other learner can read progress'; end if;
  delete from facodi.lab_challenge_progress where model_kind='bubble_sort';
  if found then raise exception 'Other learner can delete progress'; end if;
end $$;
insert into facodi.lab_challenge_progress(model_kind,challenge_id) values ('bubble_sort','bubbleSorted');

select set_config('request.jwt.claim.sub','7cdd8000-7cab-4a01-8b5c-000000000001',true);
select set_config('request.jwt.claims','{"sub":"7cdd8000-7cab-4a01-8b5c-000000000001","role":"authenticated"}',true);
do $$
begin
  if (select count(*) from facodi.lab_challenge_progress) <> 1 then raise exception 'Owner isolation failed'; end if;
  delete from facodi.lab_challenge_progress where model_kind='bubble_sort' and challenge_id='bubbleSorted';
  if not found or exists(select 1 from facodi.lab_challenge_progress) then raise exception 'Owner reset failed'; end if;
end $$;

select set_config('request.jwt.claim.sub','7cdd8000-7cab-4a01-8b5c-000000000002',true);
select set_config('request.jwt.claims','{"sub":"7cdd8000-7cab-4a01-8b5c-000000000002","role":"authenticated"}',true);
do $$ begin
  if (select count(*) from facodi.lab_challenge_progress) <> 1 then raise exception 'Reset affected another learner'; end if;
end $$;
reset role;
rollback;
