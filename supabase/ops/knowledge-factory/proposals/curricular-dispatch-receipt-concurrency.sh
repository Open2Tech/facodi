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


# Phase 2a: durable dispatcher identity and independent sender reservations.
# No HTTP or provider invocation. Every call below uses a separate connection.
psql_fixture -f /tmp/kf-proposals/curricular-dispatch-receipt-intent.sql
psql_fixture -c "select facodi.assert_true(not has_table_privilege('anon','facodi.kf_curricular_dispatch_intents','SELECT') and not has_table_privilege('authenticated','facodi.kf_curricular_dispatch_intents','SELECT') and not has_function_privilege('service_role','facodi.kf_reserve_curricular_dispatch_send_v1(uuid)','EXECUTE') and not has_function_privilege('authenticated','facodi.kf_prepare_curricular_dispatch_v1()','EXECUTE'),'dispatch intent is scheduler-private')"
# Two independent sessions must converge on one request ID for this UTC hour.
intent=$(psql_fixture -c "select facodi.kf_prepare_curricular_dispatch_v1()->>'request_id'")
[[ "$intent" =~ ^[0-9a-f-]{36}$ ]]
psql_fixture -c "select facodi.assert_true(facodi.kf_prepare_curricular_dispatch_v1()->>'request_id'='$intent','committed request identity survives connection restart')"
psql_fixture -c "select facodi.assert_true((select count(*)=1 from facodi.kf_curricular_dispatch_intents),'one identity per UTC hour')"
psql_fixture -c "begin; select facodi.assert_true(facodi.kf_reserve_curricular_dispatch_send_v1('$intent')->>'reason'='send_reserved','reservation can be staged'); rollback;"
psql_fixture -c "select facodi.assert_true((select send_reserved_at is null from facodi.kf_curricular_dispatch_intents where request_id='$intent'),'rolled-back sender reservation leaves intent available')"
# Race two senders. Only the winner could perform transport AFTER its commit.
results_dir=$(mktemp -d)
trap 'rm -rf "$results_dir"' EXIT
psql_fixture -c "select facodi.kf_reserve_curricular_dispatch_send_v1('$intent')->>'reason'" > "$results_dir/a" &
a=$!
psql_fixture -c "select facodi.kf_reserve_curricular_dispatch_send_v1('$intent')->>'reason'" > "$results_dir/b" &
b=$!
wait "$a"
wait "$b"
[[ "$(sort "$results_dir/a" "$results_dir/b")" == $'already_reserved\nsend_reserved' ]]
echo "PASS: concurrent sender reservation has exactly one winner"
psql_fixture -c "select facodi.assert_true(facodi.kf_reserve_curricular_dispatch_send_v1('$intent')->>'reason'='already_reserved','lost transport acknowledgment cannot trigger second send')"
psql_fixture -c "select facodi.assert_true((facodi.kf_prepare_curricular_dispatch_v1()->>'send_reserved')::boolean,'prepared identity reports committed reservation')"
psql_fixture -c "select facodi.assert_true(facodi.kf_reserve_curricular_dispatch_send_v1('00000000-0000-4000-8000-000000000008')->>'reason'='unknown_or_expired_intent','unknown request cannot send')"
psql_fixture -c "insert into facodi.kf_curricular_dispatch_intents(slot_utc,request_id) values ((date_trunc('hour',statement_timestamp() at time zone 'UTC') at time zone 'UTC')-interval '2 hours','00000000-0000-4000-8000-000000000009'); select facodi.assert_true(facodi.kf_reserve_curricular_dispatch_send_v1('00000000-0000-4000-8000-000000000009')->>'reason'='unknown_or_expired_intent','expired intent cannot send in a later slot')"
psql_fixture -c "select facodi.assert_true((select count(*)=2 from facodi.analysis_jobs),'dispatcher intent creates no analysis job')"
rm -rf "$results_dir"
trap - EXIT
