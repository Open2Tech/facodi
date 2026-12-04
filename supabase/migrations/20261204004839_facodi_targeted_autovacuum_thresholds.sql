set local lock_timeout='2s';
set local statement_timeout='10s';
alter table facodi.curricular_units set (autovacuum_vacuum_scale_factor=0.1);
alter table facodi.learning_outcomes set (autovacuum_vacuum_scale_factor=0.1);
alter table facodi.external_sources set (autovacuum_vacuum_scale_factor=0.1);
alter table facodi.learning_objects set (autovacuum_vacuum_scale_factor=0.1);

