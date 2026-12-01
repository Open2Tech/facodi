#!/usr/bin/env python3
"""Exercise two real PostgreSQL connections with synthetic editor identities.
Run only against the disposable school_editorial_schema_ci database in CI.
"""
import os
import select
import subprocess
import time

assert os.environ.get("PGDATABASE") == "school_editorial_schema_ci", "Disposable database only"

COURSE = "md5('school-br')::uuid"
MODULE = "'school-br-module'"
QUEUE = f"facodi.list_editor_school_review_queue_v1({COURSE})"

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

def fingerprint(session):
    value = session.run(f"select content_fingerprint from {QUEUE} where module_slug={MODULE};").strip()
    assert len(value) == 64 and all(c in "0123456789abcdef" for c in value), value
    return value

def review(session, digest, decision, note):
    return session.run(f"select facodi.record_editor_school_review_v1({COURSE},{MODULE},'{digest}','{decision}','{note}');")

def current(session):
    return session.run(f"select coalesce(latest_editorial_decision,'pending') from {QUEUE} where module_slug={MODULE};").strip()

a, b = Session(), Session()
try:
    # First editor records a decision, then a different connection changes content
    # before the review commits. Old content must never look currently approved.
    a.begin("editor-a")
    original = fingerprint(a)
    review(a, original, "editorial_verified", "Synthetic concurrent review A")
    b.begin("editor-b")
    b.run(f"update facodi.learning_objects set metadata=metadata||jsonb_build_object('concept_note','Concurrent changed theory') where slug={MODULE} and object_type='module';")
    changed = fingerprint(b)
    assert changed != original
    b.run("commit;")
    a.run("commit;")
    b.begin("editor-b")
    assert current(b) == "pending", "Old approval remained current after edit"
    b.run(f"""do $test$ begin
      perform facodi.record_editor_school_review_v1({COURSE},{MODULE},'{original}','editorial_verified','Synthetic outdated review');
      raise exception 'Outdated fingerprint accepted';
    exception when invalid_parameter_value then null;
    end $test$;""")
    b.run("commit;")

    # Two concurrent legitimate decisions on the same version are append-only.
    # The later transaction timestamp wins, not commit order.
    a.begin("editor-a")
    assert fingerprint(a) == changed
    review(a, changed, "editorial_verified", "Synthetic concurrent current A")
    b.begin("editor-b")
    assert fingerprint(b) == changed
    review(b, changed, "revision_required", "Synthetic concurrent current B")
    b.run("commit;")
    a.run("commit;")
    a.begin("editor-a")
    assert current(a) == "revision_required", "Later recorded negative decision was lost"
    counts = a.run(f"""select count(*)||':'||count(distinct reviewed_by) from facodi.course_editorial_review_decisions
where course_id={COURSE} and issue_key='escola-v1:module:school-br-module';""").strip()
    assert counts == "3:2", counts
    assert a.run(f"select published::text from facodi.learning_objects where slug={MODULE} and object_type='module';").strip() == "false"
    a.run("commit;")
    print("school_editorial_concurrency_passed")
finally:
    a.close()
    b.close()
