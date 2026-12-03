#!/usr/bin/env python3
"""Disposable PostgreSQL rehearsal only. No production database arguments."""
import os
import subprocess
import time
from concurrent.futures import ThreadPoolExecutor

ENV = dict(os.environ, PGCONNECT_TIMEOUT="3")
BASE = ["psql", "-h", "127.0.0.1", "-U", "postgres", "-d", "seo_rehearsal", "-X", "-v", "ON_ERROR_STOP=1", "-qAt"]
def run(sql):
    return subprocess.run(BASE + ["-c", sql], env=ENV, capture_output=True, text=True, timeout=15)

def checked(sql):
    result = run(sql)
    if result.returncode:
        raise RuntimeError(result.stderr)
    return result.stdout.strip()

assert checked("select current_database()") == "seo_rehearsal"
assert checked("select source_id from facodi_seo_private.revision_config") == "disposable-test"

def pair(enabled):
    state = "ENABLE" if enabled else "DISABLE"
    for table in ("courses", "learning_objects"):
        checked(f"ALTER TABLE facodi.{table} {state} TRIGGER seo_revision_v1")
    # Distinct primary keys: the fixture never conflicts on catalogue rows.
    # Wait until each session holds its first table's revision lock before
    # allowing the second writes. Application names are local to this test.
    first = ("courses", "learning_objects")
    second = ("learning_objects", "courses")
    def transaction(order, n):
        a,b = order
        sql = f"""
        SET application_name = 'seo-rehearsal-{n}';
        SET statement_timeout='8s';
        SET deadlock_timeout='200ms';
        BEGIN;
        INSERT INTO facodi.{a} VALUES ({100+n},true);
        SELECT pg_sleep(2);
        INSERT INTO facodi.{b} VALUES ({100+n},true);
        COMMIT;"""
        start = time.monotonic()
        result = run(sql)
        return {"returncode": result.returncode, "seconds": round(time.monotonic()-start, 3),
                "deadlock": "deadlock detected" in result.stderr, "stderr": result.stderr}
    with ThreadPoolExecutor(max_workers=2) as pool:
        a = pool.submit(transaction, first, 1)
        b = pool.submit(transaction, second, 2)
        results = [a.result(), b.result()]
    print(f"trigger_enabled={enabled} results={results}", flush=True)
    for table in ("courses", "learning_objects"):
        checked(f"DELETE FROM facodi.{table} WHERE id IN (101,102)")
    return results

baseline = pair(False)
assert all(row["returncode"] == 0 for row in baseline), baseline
with_triggers = pair(True)
# The prototype is expected to introduce a deadlock for opposite-order
# writers. This is a rejection gate for production, not a passing perf target.
assert sum(row["deadlock"] for row in with_triggers) == 1, with_triggers
assert sum(row["returncode"] == 0 for row in with_triggers) == 1, with_triggers
print("REHEARSAL RESULT: counter design introduces a deadlock; do not install in production.", flush=True)
