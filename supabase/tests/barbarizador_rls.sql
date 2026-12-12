-- Run after the Barbarizador migration in an isolated database, as postgres.
-- Fixture identities and plans are rolled back; never use real learner accounts.
begin;
insert into auth.users(id,email,aud,role)
values ('7cdd8000-7cab-4a01-8b5c-000000000011','barbarizador-a@example.invalid','authenticated','authenticated'),
       ('7cdd8000-7cab-4a01-8b5c-000000000012','barbarizador-b@example.invalid','authenticated','authenticated');

do $$
begin
  if has_table_privilege('anon','facodi.barbarizadores','SELECT')
    or has_any_column_privilege('anon','facodi.barbarizadores','INSERT')
    or has_table_privilege('authenticated','facodi.barbarizadores','DELETE')
    or has_column_privilege('authenticated','facodi.barbarizadores','owner_id','INSERT')
    or has_column_privilege('authenticated','facodi.barbarizadores','owner_id','UPDATE')
    or has_column_privilege('authenticated','facodi.barbarizadores','goal','UPDATE') then
    raise exception 'Unexpected Barbarizador privileges';
  end if;
end $$;

set local role authenticated;
select set_config('request.jwt.claim.sub','7cdd8000-7cab-4a01-8b5c-000000000011',true);
select set_config('request.jwt.claims','{"sub":"7cdd8000-7cab-4a01-8b5c-000000000011","role":"authenticated"}',true);
insert into facodi.barbarizadores(unit_id,goal,start_date,target_date)
select u.id,'Test goal','2026-12-12','2026-12-20'
from facodi.curricular_units u join facodi.courses c on c.id=u.course_id
where u.published and u.status='active' and u.slug is not null and c.published and c.status='active' limit 1;

do $$
begin
  if (select count(*) from facodi.barbarizadores) <> 1 then raise exception 'Owner cannot create or read'; end if;
  update facodi.barbarizadores set completed_steps=array['diagnose'], archived_at=now();
  if not found then raise exception 'Owner cannot update'; end if;
  begin
    update facodi.barbarizadores set completed_steps=array['invalid'];
    raise exception 'Invalid step was accepted';
  exception when check_violation then null;
  end;
  begin
    insert into facodi.barbarizadores(unit_id,goal,start_date,target_date)
      values (null,'Invalid unit','2026-12-12','2026-12-20');
    raise exception 'Invalid unit was accepted';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub','7cdd8000-7cab-4a01-8b5c-000000000012',true);
select set_config('request.jwt.claims','{"sub":"7cdd8000-7cab-4a01-8b5c-000000000012","role":"authenticated","app_metadata":{"role":"editor"}}',true);
do $$
begin
  if exists(select 1 from facodi.barbarizadores) then raise exception 'Other learner or editor can read plans'; end if;
  update facodi.barbarizadores set archived_at=null;
  if found then raise exception 'Other learner can change plans'; end if;
end $$;

select set_config('request.jwt.claim.sub','7cdd8000-7cab-4a01-8b5c-000000000011',true);
select set_config('request.jwt.claims','{"sub":"7cdd8000-7cab-4a01-8b5c-000000000011","role":"authenticated","is_anonymous":true}',true);
do $$ begin
  if exists(select 1 from facodi.barbarizadores) then raise exception 'Anonymous session can read plans'; end if;
end $$;

reset role;
rollback;
