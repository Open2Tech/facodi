-- The on-demand depth snapshot refresh rebuilds every public unit in one
-- statement (1-9 s depending on cache warmth), which exceeds the 8 s
-- authenticated role timeout. PostgREST applies a function-level timeout;
-- the advisory lock still serialises concurrent editor refreshes.
ALTER FUNCTION facodi.kf_refresh_curricular_depth_snapshot_v1(interval)
  SET statement_timeout = '30s';
