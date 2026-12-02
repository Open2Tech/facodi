#!/usr/bin/env bash
# Disposable CI database only. No network, provider calls, or production credentials.
set -euo pipefail
: "${CONTAINER:?Missing fixture container}"
psql_fixture() {
  docker exec "$CONTAINER" psql -X -qAt -U postgres -d kf_rehearsal -v ON_ERROR_STOP=1 "$@"
}
guard=$(psql_fixture -c "select current_database()")
[[ "$guard" == kf_rehearsal ]]
psql_fixture -c "update facodi.fixture_control set mode='claimed'"
# Hold the exact claim lock in a separate connection. Poll PostgreSQL lock state
# rather than relying on startup timing. Kill only the local CI client on failure.
holder=""
trap 'if [[ -n "$holder" ]]; then kill "$holder" 2>/dev/null || true; fi' EXIT
psql_fixture -c 'begin; select pg_advisory_xact_lock(391726,29); select pg_sleep(15); commit;' >/dev/null &
holder=$!
locked=0
for i in {1..50}; do
  if [[ "$(psql_fixture -c "select exists(select 1 from pg_locks where locktype='advisory' and classid=391726 and objid=29 and objsubid=2 and granted)")" == t ]]; then
    locked=1
    break
  fi
  sleep 0.1
done
[[ "$locked" == 1 ]]
request=00000000-0000-4000-8000-000000000005
psql_fixture -c "set role service_role; select facodi.assert_true(facodi.kf_claim_curricular_reuse_review_correlated_v1('$request')->>'reason'='busy','concurrent session respects claim lock')"
psql_fixture -c "set role service_role; select facodi.assert_true(facodi.kf_read_curricular_dispatch_receipt_v1('$request')->>'reason'='unknown_acknowledgment','lock contention does not fabricate receipt')"
wait "$holder"
holder=""
psql_fixture -c "set role service_role; select facodi.assert_true(facodi.kf_claim_curricular_reuse_review_correlated_v1('$request')->>'reason'='claimed','first delivery after lock release claims')"
psql_fixture -c "set role service_role; select facodi.assert_true(facodi.kf_read_curricular_dispatch_receipt_v1('$request')->>'job_status'='running','receipt visible after committed claim')"
psql_fixture -c "set role service_role; select facodi.assert_true((r->>'reason'='already_dispatched' and not(r ? 'lease_token') and not(r ? 'candidate')),'separate connection replay cannot obtain lease') from (select facodi.kf_claim_curricular_reuse_review_correlated_v1('$request') r) s"
psql_fixture -c "select facodi.assert_true((select count(*)=2 from facodi.analysis_jobs),'one additional job only')"
# A rollback must remove both the reservation and its receipt.
rolled_back=00000000-0000-4000-8000-000000000006
psql_fixture -c "begin; set local role service_role; select facodi.assert_true(facodi.kf_claim_curricular_reuse_review_correlated_v1('$rolled_back')->>'reason'='claimed','transactional fixture claim'); rollback;"
psql_fixture -c "set role service_role; select facodi.assert_true(facodi.kf_read_curricular_dispatch_receipt_v1('$rolled_back')->>'reason'='unknown_acknowledgment','rolled-back claim leaves no receipt')"
psql_fixture -c "select facodi.assert_true((select count(*)=2 from facodi.analysis_jobs),'rolled-back claim leaves no job')"
psql_fixture -c "drop function facodi.kf_read_curricular_dispatch_receipt_v1(uuid); drop function facodi.kf_claim_curricular_reuse_review_correlated_v1(uuid); drop table facodi.kf_curricular_dispatch_receipts; select facodi.assert_true(to_regprocedure('facodi.kf_claim_curricular_reuse_review_v1()') is not null and (select count(*)=2 from facodi.analysis_jobs),'rollback preserves original queue');"
