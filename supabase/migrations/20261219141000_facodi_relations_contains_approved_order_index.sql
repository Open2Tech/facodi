-- Featured videos read approved "contains" relations ordered by position; without
-- this partial index the anon query scanned ~21k relations and sorted them (~1.1 s).
set local lock_timeout = '5s';

create index if not exists facodi_relations_contains_approved_order_idx
  on facodi.learning_object_relations (position asc nulls last, child_object_id)
  where relation_type = 'contains' and (metadata->>'review_status') = 'approved';
