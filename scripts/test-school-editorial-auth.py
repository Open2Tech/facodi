#!/usr/bin/env python3
"""Real Supabase Auth + PostgREST integration on a disposable LOCAL stack only."""
import json
import os
import pathlib
import secrets
import shlex
import subprocess
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid

root = pathlib.Path(os.environ["GITHUB_WORKSPACE"]).resolve()
cli = root / "node_modules/.bin/supabase"
assert pathlib.Path.cwd().name.startswith("facodi-school-auth-")
raw = subprocess.check_output([str(cli), "status", "-o", "env"], text=True)
env = {}
for line in raw.splitlines():
    if "=" in line:
        key, val = line.split("=", 1)
        if key in {"API_URL", "DB_URL", "ANON_KEY", "SERVICE_ROLE_KEY"}:
            env[key] = shlex.split(val)[0]
api, db = env["API_URL"], env["DB_URL"]
for url in (api, db):
    assert urllib.parse.urlparse(url).hostname in ("127.0.0.1", "localhost"), "Local stack only"
anon_key, admin_key = env["ANON_KEY"], env["SERVICE_ROLE_KEY"]

def sql(code):
    subprocess.run(["psql", "-X", "-v", "ON_ERROR_STOP=1", db], input=code, text=True, check=True)

snapshot = (root / "scripts/fixtures/school_editorial_schema_snapshot.sql").read_text()
# Real Auth provides auth.jwt() and auth.uid(); omit the synthetic implementation and ACL.
start = snapshot.index("create function auth.jwt()")
end = snapshot.index("CREATE OR REPLACE FUNCTION facodi.is_facodi_editor()")
snapshot = snapshot[:start] + snapshot[end:]
seed = (root / "scripts/fixtures/school_editorial_schema_seed.sql").read_text()
start = seed.index("insert into auth.users")
end = seed.index("insert into facodi.courses", start)
seed = seed[:start] + seed[end:]
sql("create schema if not exists facodi; grant usage on schema facodi to anon,authenticated,service_role;\n" + snapshot + seed + (root / "supabase/ops/escola/editorial-review/proposal.sql").read_text() + "\nnotify pgrst, 'reload schema';")

def request(path, token, body=None, admin=False):
    key = admin_key if admin else anon_key
    headers = {"apikey": key, "Authorization": "Bearer " + token,
               "Content-Type": "application/json"}
    if path.startswith("/rest/v1/"):
        headers.update({"Accept-Profile": "facodi", "Content-Profile": "facodi"})
    req = urllib.request.Request(api.rstrip("/") + path,
                                 data=None if body is None else json.dumps(body).encode(), headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=15) as result:
            return result.status, json.loads(result.read() or b"null")
    except urllib.error.HTTPError as error:
        return error.code, json.loads(error.read() or b"null")

def ok(response, label):
    status, data = response
    assert 200 <= status < 300, f"{label} failed HTTP {status}"
    return data

def account(label, editor=False):
    email = f"{label}@example.com"
    password = secrets.token_urlsafe(24)
    body = {"email": email, "password": password, "email_confirm": True,
            "app_metadata": {"role": "editor"} if editor else {},
            "user_metadata": {"role": "editor"}}
    user = ok(request("/auth/v1/admin/users", admin_key, body, admin=True), "local user creation")
    session = ok(request("/auth/v1/token?grant_type=password", anon_key,
                         {"email": email, "password": password}), "local sign-in")
    assert session["user"]["id"] == user["id"]
    return session["access_token"]

editor = account("editor", editor=True)
reader = account("reader")
guest = ok(request("/auth/v1/signup", anon_key, {}), "anonymous auth sign-in")["access_token"]
import hashlib
course = str(uuid.UUID(hashlib.md5(b"school-pt").hexdigest()))
def queue(token):
    return request("/rest/v1/rpc/list_editor_school_review_queue_v1", token, {"p_course_id": course})
def save(token, fingerprint):
    return request("/rest/v1/rpc/record_editor_school_review_v1", token,
        {"p_course_id": course, "p_module_slug": "school-pt-module",
         "p_expected_fingerprint": fingerprint, "p_decision": "editorial_verified",
         "p_review_note": "Synthetic isolated Auth integration review"})

for _ in range(10):
    response = queue(editor)
    if response[0] == 200:
        break
    time.sleep(1)
items = ok(response, "editor queue")
assert len(items) == 1 and items[0]["module_slug"] == "school-pt-module"
fingerprint = items[0]["content_fingerprint"]
assert len(fingerprint) == 64
assert items[0]["latest_editorial_decision"] is None
assert queue(anon_key)[0] in (401, 403, 404)
for token in (reader, guest):
    assert ok(queue(token), "non-editor queue") == []
    assert save(token, fingerprint)[0] in (401, 403)
assert save(anon_key, fingerprint)[0] in (401, 403, 404)
assert save(editor, "stale")[0] == 400
rid = ok(save(editor, fingerprint), "local editor decision")
uuid.UUID(rid)
assert ok(queue(editor), "editor queue after decision")[0]["latest_editorial_decision"] == "editorial_verified"
for token in (anon_key, reader, guest):
    assert ok(request("/rest/v1/learning_objects?select=id&slug=eq.school-pt-module", token), "draft isolation") == []
    assert ok(request("/rest/v1/courses?select=id&slug=eq.ensino-secundario-portugal", token), "course isolation") == []
sql("""do $$ begin
  if (select count(*) from facodi.course_editorial_review_decisions where issue_key like 'escola-v1:module:%')<>1
  or exists(select 1 from facodi.learning_objects where slug='school-pt-module' and published)
  then raise exception 'Unexpected local review/publication state'; end if;
end $$;""")
print("school_editorial_real_auth_local_passed")
