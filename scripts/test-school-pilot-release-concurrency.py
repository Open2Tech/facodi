#!/usr/bin/env python3
"""Pilot release vs review locking, using the committed synthetic roundtrip fixture.
No hosted DB or real reviews. Run last in disposable school_editorial_schema_ci.
"""
import os
import select
import subprocess
import time
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor

assert os.environ.get("PGDATABASE") == "school_editorial_schema_ci", "Disposable database only"
COURSE = "md5('school-pt')::uuid"
MODULE = "'facodi-escola-pratica-pt-10-matematica-a-funcoes'"
QUEUE = f"facodi.list_editor_school_review_queue_v1({COURSE})"
SQL = Path(__file__).resolve().parents[1] / "supabase/ops/escola/release/release-transaction.sql"

class Session:
    def __init__(self):
        self.p = subprocess.Popen(
            ["psql", "-X", "-qAt", "-v", "ON_ERROR_STOP=1"],
            stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
        )
        self.pending = b""
        self.counter = 0

    def run(self, sql):
        self.counter += 1
        marker = f"__done_{self.counter}__".encode()
        self.p.stdin.write((sql + "\n\\echo " + marker.decode() + "\n").encode())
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

    def begin(self, editor):
        self.run(f"""begin;
set local statement_timeout='10s';
set local lock_timeout='5s';
set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('sub',md5('{editor}')::uuid,'role','authenticated','app_metadata',jsonb_build_object('role','editor'))::text,true);""")

    def close(self):
        if self.p.poll() is None:
            self.p.terminate()
            self.p.wait(timeout=5)


def start_operator(session):
    session.run("begin; set local statement_timeout='10s'; set local lock_timeout='3s';")

def review(session, digest, decision, note):
    return session.run(f"select facodi.record_editor_school_review_v1({COURSE},{MODULE},'{digest}','{decision}','{note}');").strip()

def release_call(digest, decision):
    return f"perform pg_temp.release_school_math_pilot({MODULE},'{decision}'::uuid,'{digest}');"

def expect_failure(session, statement, condition):
    session.run(f"""do $check$ begin
      begin
        {statement}
        raise exception 'Unexpected successful competing operation';
      exception when {condition} then null;
      end;
    end $check$;""")

operator, editor = Session(), Session()
try:
    start_operator(operator)
    operator.run(f"\\i {SQL}")
    digest = operator.run(f"select metadata->>'school_release_fingerprint' from facodi.learning_objects where slug={MODULE};").strip()
    assert len(digest) == 64 and all(c in "0123456789abcdef" for c in digest), digest
    operator.run(f"select pg_temp.withdraw_school_math_pilot({MODULE},'{digest}','Synthetic concurrent release setup');")
    operator.run("commit;")

    editor.begin("editor-a")
    prior = review(editor,digest,"editorial_verified","Synthetic initial concurrency approval")
    editor.run("commit;")

    # A legitimate negative review holds a RowExclusive ledger lock until commit.
    editor.begin("editor-b")
    negative = review(editor,digest,"revision_required","Synthetic concurrent negative decision")
    start_operator(operator)
    operator.run("set local lock_timeout='250ms';")
    expect_failure(operator,release_call(digest,prior),"lock_not_available")
    operator.run("rollback;")
    editor.run("commit;")

    start_operator(operator)
    expect_failure(operator,release_call(digest,prior),"invalid_parameter_value")
    expect_failure(operator,release_call(digest,negative),"invalid_parameter_value")
    operator.run("set local role anon;")
    assert operator.run(f"select count(*) from facodi.learning_objects where slug={MODULE};").strip() == "0"
    operator.run("commit;")

    editor.begin("editor-a")
    fresh = review(editor,digest,"editorial_verified","Synthetic fresh concurrency approval")
    editor.run("commit;")

    # Inverse order: release holds the ledger and graph lock. A competing
    # review can fail on the bounded lock, not silently publish a new decision.
    start_operator(operator)
    operator.run(f"select pg_temp.release_school_math_pilot({MODULE},'{fresh}'::uuid,'{digest}');")
    editor.begin("editor-b")
    editor.run("set local lock_timeout='250ms';")
    expect_failure(editor,f"perform facodi.record_editor_school_review_v1({COURSE},{MODULE},'{digest}','revision_required','Synthetic competing review after release lock');","lock_not_available")
    editor.run("rollback;")
    operator.run("commit;")

    editor.begin("editor-b")
    expect_failure(editor,f"perform facodi.record_editor_school_review_v1({COURSE},{MODULE},'{digest}','revision_required','Synthetic post-release negative decision');","invalid_parameter_value")
    editor.run("commit;")

    start_operator(operator)
    operator.run("set local role anon;")
    assert operator.run(f"select count(*) from facodi.learning_objects where slug={MODULE};").strip() == "1"
    operator.run("reset role;")
    assert operator.run(f"select count(*) from facodi.course_editorial_review_decisions where course_id={COURSE} and id in ('{prior}'::uuid,'{negative}'::uuid,'{fresh}'::uuid);").strip() == "3"
    operator.run("commit;")
    # A review that really waits must fail after the release commits, not
    # merely time out. Check both RPC and permitted direct ledger INSERT.
    for direct in (False, True):
        start_operator(operator)
        operator.run(f"select pg_temp.withdraw_school_math_pilot({MODULE},'{digest}','Synthetic resumed waiting review setup');")
        operator.run("commit;")
        editor.begin("editor-a")
        approval = review(editor,digest,"editorial_verified","Synthetic waiting-case approval")
        editor.run("commit;")

        start_operator(operator)
        operator.run(f"select pg_temp.release_school_math_pilot({MODULE},'{approval}'::uuid,'{digest}');")
        editor.begin("editor-b")
        pid = int(editor.run("select pg_backend_pid();").strip())
        if direct:
            statement = f"""insert into facodi.course_editorial_review_decisions
(course_id,issue_key,target_object_id,issue_kind,decision,review_note,reviewed_by,metadata)
values({COURSE},'escola-v1:module:'||{MODULE},md5('school-pt-module')::uuid,'study_module','revision_required',
'Synthetic waiting direct decision',auth.uid(),jsonb_build_object('recorded_via','record_editor_school_review_v1',
'scope','school_original_module_content_v1','content_fingerprint','{digest}','does_not_automatically_change_publication',true));"""
        else:
            statement = f"perform facodi.record_editor_school_review_v1({COURSE},{MODULE},'{digest}','revision_required','Synthetic waiting RPC decision');"
        with ThreadPoolExecutor(max_workers=1) as pool:
            future = pool.submit(expect_failure,editor,statement,"invalid_parameter_value or insufficient_privilege")
            deadline = time.monotonic() + 2
            blocked = False
            while time.monotonic() < deadline and not future.done():
                blocked = operator.run(f"select pg_backend_pid()=any(pg_blocking_pids({pid}));").strip() == "t"
                if blocked:
                    break
                time.sleep(0.03)
            # Always release the lock before awaiting the worker.
            operator.run("commit;")
            future.result(timeout=12)
            assert blocked, "Did not observe actual waiting on the release transaction"
        editor.run("commit;")
        start_operator(operator)
        assert operator.run(f"""select id::text from facodi.course_editorial_review_decisions
where course_id={COURSE} and issue_key='escola-v1:module:'||{MODULE}
order by reviewed_at desc,id desc limit 1;""").strip() == approval
        operator.run("set local role anon;")
        assert operator.run(f"select count(*) from facodi.learning_objects where slug={MODULE};").strip() == "1"
        operator.run("commit;")
    print("school_math_pilot_release_concurrency_passed")
finally:
    operator.close()
    editor.close()
