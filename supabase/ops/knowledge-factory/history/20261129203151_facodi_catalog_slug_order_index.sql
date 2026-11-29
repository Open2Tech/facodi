set local lock_timeout = '2s';
set local statement_timeout = '15s';
create index if not exists facodi_learning_objects_slug_idx on facodi.learning_objects (slug);
