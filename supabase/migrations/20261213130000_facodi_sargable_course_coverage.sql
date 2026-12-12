-- The coverage view compared relation parents as text (uuid::text = uuid::text),
-- which cannot use the parent_object_id indexes: as anon each course scanned
-- relations under ~25 RLS policies (9-29 s per course against a 3 s timeout),
-- so course pages always lost their coverage badges. Canonical uuid text is
-- injective, so uuid equality is the same predicate. Verified on production
-- (rolled back): identical anon output for sampled courses, 25.5 s -> 0.29 s.
do $$
declare
  def text := pg_get_viewdef('facodi.course_unit_content_coverage'::regclass);
  fixed text;
begin
  fixed := replace(replace(def,
    '((r.parent_object_id)::text = (u.learning_object_id)::text)', '(r.parent_object_id = u.learning_object_id)'),
    '((pr.parent_object_id)::text = (d.id)::text)', '(pr.parent_object_id = d.id)');
  if fixed = def or fixed ~ 'parent_object_id\)::text' then
    raise exception 'Unexpected course_unit_content_coverage definition';
  end if;
  execute 'create or replace view facodi.course_unit_content_coverage with (security_invoker = true) as ' || fixed;
end $$;
