-- Read-only pre-release snapshot, not a migration or isolated integration test.
-- Run with a database operator able to SET ROLE authenticated (psql -v ON_ERROR_STOP=1).
-- Expected baseline: v2 absent, 39 visible legacy modules, 2 visible RH modules, no RH opt-ins.
-- No student data is queried; the synthetic JWT is transaction-local.
begin read only;
do $$
begin
  if to_regprocedure('facodi.get_my_curricular_module_progress_v2(text)') is not null
     or to_regprocedure('facodi.set_my_curricular_module_progress_v2(text,uuid,boolean)') is not null
     or to_regprocedure('facodi.list_trackable_curricular_modules_v2(text,uuid)') is not null
     or exists (select 1 from pg_policies where schemaname='facodi'
       and tablename='study_module_progress' and policyname in
       ('curricular_module_progress_insert_v2','curricular_module_progress_update_v2')) then
    raise exception 'Unexpected v2 deployment: inspect state before proceeding';
  end if;
  if not (select relrowsecurity from pg_class where oid='facodi.study_module_progress'::regclass)
     or has_table_privilege('anon','facodi.study_module_progress','SELECT') then
    raise exception 'Unexpected progress privileges';
  end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated","is_anonymous":false}',true);
do $$
declare legacy_count integer; pilot_count integer; pilot_optins integer;
begin
  with visible as (
    select distinct c.slug course_slug,u.id unit_id,m.id module_id,m.slug module_slug,
      e.metadata @> '{"study_progress":true}'::jsonb opted,
      u.metadata @> '{"presentation":{"curricular_progress":true}}'::jsonb ui_opted
    from facodi.courses c
    join facodi.curricular_units u on u.course_id=c.id
    join facodi.learning_objects p on p.id=u.learning_object_id
    join facodi.learning_object_relations e on e.parent_object_id=p.id and e.relation_type='contains'
    join facodi.learning_objects m on m.id=e.child_object_id
    where c.published and c.status='active' and u.published and u.status='active'
      and u.slug is not null and p.published and p.status='active' and p.object_type='curricular_unit'
      and m.published and m.status='active' and m.object_type='module'
      and ((c.slug='gestao' and u.code='14181094')
        or (c.id=md5('facodi:ifes:cariacica:administracao:2026:course:record')::uuid
          and m.metadata->>'batch'='facodi_ifes_adm26_public_practical_learning_20261115'
          and m.metadata->>'associated_unit_id'=u.id::text))
  )
  select count(distinct module_id) filter(where course_slug='ifes-cariacica-administracao-integrado-2026'),
    count(distinct module_id) filter(where course_slug='gestao' and module_slug in
      ('facodi-modulo-odoo19-rh-selecao','facodi-modulo-odoo19-rh-tempo')),
    count(*) filter(where course_slug='gestao' and (opted or ui_opted))
  into legacy_count,pilot_count,pilot_optins from visible;
  if legacy_count<>39 or pilot_count<>2 or pilot_optins<>0 then
    raise exception 'Baseline changed: legacy %, pilot %, opt-ins %',legacy_count,pilot_count,pilot_optins;
  end if;
  raise notice 'Read-only baseline: legacy %, RH %, opt-ins %',legacy_count,pilot_count,pilot_optins;
end $$;
select 'pre_release_read_only_baseline_passed' as result;
rollback;
