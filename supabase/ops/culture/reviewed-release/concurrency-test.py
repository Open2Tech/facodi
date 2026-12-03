#!/usr/bin/env python3
"""Two-session release race, strictly on the disposable synthetic CI database."""
import os
import select
import subprocess
import time
from concurrent.futures import ThreadPoolExecutor

assert os.environ.get("PGDATABASE") == "culture_release_ci", "Disposable database only"
PSQL = ["psql", "-X", "-qAt", "-v", "ON_ERROR_STOP=1"]
OBJ = "10000000-0000-4000-8000-000000000001"
STAMP = "2026-01-01T00:00:00Z"
REVIEW = '{"identity_confirmed":true,"publisher_rights_confirmed":true,"audience_checked":true,"framing_checked":true,"original_source_access_checked":true,"independent_review_attested":true}'
CALL = f"facodi.release_reviewed_cultural_video_v1('{OBJ}','{STAMP}','{STAMP}','{STAMP}','{REVIEW}'::jsonb,'Synthetic concurrent editorial decision.')"

def sql(statement):
    return subprocess.run(PSQL, input=statement, text=True, capture_output=True,
                          check=True, timeout=15).stdout.strip()

def begin(editor, name):
    return f"""begin;
set local statement_timeout='10s';
set local lock_timeout='8s';
set local application_name='{name}';
set local role authenticated;
select set_config('request.jwt.claims','{{"sub":"{editor}","app_metadata":{{"role":"editor"}}}}',true);
"""

class Session:
    def __init__(self):
        self.p = subprocess.Popen(PSQL, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                  stderr=subprocess.STDOUT)
        self.pending = b""
        self.counter = 0

    def run(self, statement):
        self.counter += 1
        marker = f"__culture_done_{self.counter}__".encode()
        self.p.stdin.write((statement + "\n\\echo " + marker.decode() + "\n").encode())
        self.p.stdin.flush()
        deadline = time.monotonic() + 15
        result = []
        while time.monotonic() < deadline:
            while b"\n" in self.pending:
                line, self.pending = self.pending.split(b"\n", 1)
                if line.strip() == marker:
                    return "\n".join(result)
                result.append(line.decode(errors="replace"))
            ready, _, _ = select.select([self.p.stdout], [], [], max(0, deadline - time.monotonic()))
            if not ready:
                break
            block = os.read(self.p.stdout.fileno(), 65536)
            if not block:
                raise RuntimeError("psql exited: " + "\n".join(result) + self.pending.decode(errors="replace"))
            self.pending += block
        raise RuntimeError("psql timed out: " + "\n".join(result))

    def close(self):
        if self.p.poll() is None:
            self.p.terminate()
            self.p.wait(timeout=5)

a, b = Session(), Session()
try:
    # The first session holds all publication writes uncommitted.
    a.run(begin("20000000-0000-4000-8000-000000000002", "culture_release_a"))
    receipt = a.run("select " + CALL + ";").strip()
    assert len(receipt) == 36, receipt
    # Another session must see neither publication while the first transaction is open.
    assert sql("set role anon; select count(*) from facodi.learning_objects; select count(*) from facodi.youtube_videos;") == "0\n0"
    b.run(begin("20000000-0000-4000-8000-000000000003", "culture_release_b"))
    pid = int(b.run("select pg_backend_pid();").strip())
    statement = f"""do $check$ begin
      begin
        perform {CALL};
        raise exception 'competing publication accepted';
      exception when serialization_failure then
        if sqlerrm <> 'culture_object_conflict' then raise; end if;
      end;
    end $check$;"""
    with ThreadPoolExecutor(max_workers=1) as pool:
        future = pool.submit(b.run, statement)
        blocked = False
        deadline = time.monotonic() + 4
        try:
            while time.monotonic() < deadline and not future.done():
                blocked = a.run(f"select pg_backend_pid()=any(pg_blocking_pids({pid}));").strip() == "t"
                if blocked:
                    break
                time.sleep(0.05)
        finally:
            a.run("commit;")
        future.result(timeout=12)
        assert blocked, "Did not observe actual lock contention"
    b.run("commit;")
    assert sql("set role anon; select count(*) from facodi.learning_objects; select count(*) from facodi.youtube_videos;") == "1\n1"
    assert sql(f"""select count(*) from facodi.external_sources
where metadata#>>'{{culture_release_receipt_v1,id}}'='{receipt}'
and metadata#>>'{{culture_release_receipt_v1,reviewer_id}}'='20000000-0000-4000-8000-000000000002';""") == "1"
    print("culture_release_concurrency_passed")
finally:
    a.close()
    b.close()
