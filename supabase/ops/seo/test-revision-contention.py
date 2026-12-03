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
    # Distinct primary keys isolate the revision locks from catalogue row
    # locks. Both sessions must reach the barrier after their first write.
    orders = [("courses", "learning_objects"), ("learning_objects", "courses")]
    sessions = []
    start = time.monotonic()
    pool = ThreadPoolExecutor(max_workers=2)
    try:
        for i, (first, _) in enumerate(orders, 1):
            proc = subprocess.Popen(BASE, env=ENV, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                    stderr=subprocess.PIPE, text=True)
            sessions.append(proc)
            proc.stdin.write(f"SET statement_timeout='8s'; SET deadlock_timeout='200ms'; BEGIN;\n"
                             f"INSERT INTO facodi.{first} VALUES ({100+i},true);\n"
                             "\\echo READY\n")
            proc.stdin.flush()
        barriers = [pool.submit(proc.stdout.readline) for proc in sessions]
        assert all(future.result(timeout=10).strip() == "READY" for future in barriers)
        completions = [
            pool.submit(proc.communicate,
                        f"INSERT INTO facodi.{orders[i][1]} VALUES ({101+i},true);\nCOMMIT;\n\\q\n",
                        timeout=12)
            for i, proc in enumerate(sessions)
        ]
        results = []
        for proc, future in zip(sessions, completions):
            _, stderr = future.result(timeout=13)
            results.append({"returncode": proc.returncode, "seconds": round(time.monotonic()-start, 3),
                            "deadlock": "deadlock detected" in stderr, "stderr": stderr})
    finally:
        for proc in sessions:
            if proc.poll() is None:
                proc.kill()
                proc.wait(timeout=3)
        pool.shutdown(wait=True)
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
