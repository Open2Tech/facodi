#!/usr/bin/env python3
"""School outcome review: real Supabase Auth + PostgREST integration on a disposable LOCAL stack only."""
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


# Use the actual local Auth functions and roles; never install their synthetic equivalents.
fixture = (root / "scripts/fixtures/curricular_module_progress_fixture.sql").read_text()
start = fixture.index("create table facodi.courses")
fixture = fixture[start:]
school = (root / "scripts/fixtures/school_outcome_review_fixture.sql").read_text()
proposal = (root / "supabase/ops/escola/outcome-review/proposal.sql").read_text()
sql("BEGIN;\n" + fixture + school + proposal + "\nCOMMIT;\nNOTIFY pgrst, 'reload schema';")

def request(path, token, body=None, method=None, admin=False, prefer=None):
    headers = {"apikey": admin_key if admin else anon_key,
               "Authorization": "Bearer " + token, "Content-Type": "application/json"}
    if path.startswith("/rest/v1/"):
        headers.update({"Accept-Profile": "facodi", "Content-Profile": "facodi"})
    if prefer:
        headers["Prefer"] = prefer
    req = urllib.request.Request(api.rstrip("/") + path,
                                 data=None if body is None else json.dumps(body).encode(),
                                 headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=15) as result:
            return result.status, json.loads(result.read() or b"null")
    except urllib.error.HTTPError as error:
        return error.code, json.loads(error.read() or b"null")

def ok(response, label):
    status, data = response
    assert 200 <= status < 300, f"{label} failed HTTP {status}, code {data.get('code') if isinstance(data, dict) else None}"
    return data

def account(label):
    email = f"{label}@example.com"
    password = secrets.token_urlsafe(24)
    user = ok(request("/auth/v1/admin/users", admin_key,
        {"email": email, "password": password, "email_confirm": True,
         "user_metadata": {"role": "admin"}}, admin=True), "local user creation")
    session = ok(request("/auth/v1/token?grant_type=password", anon_key,
        {"email": email, "password": password}), "local sign-in")
    assert session["user"]["id"] == user["id"]
    return user["id"], session["access_token"]

import hashlib
outcome = str(uuid.UUID(hashlib.md5(b"outcome-fixture-objective").hexdigest()))
a_id, a = account("outcome-a")
b_id, b = account("outcome-b")
guest = ok(request("/auth/v1/signup", anon_key, {}), "anonymous auth")["access_token"]
table = "/rest/v1/school_outcome_review_checks"
rpc = "/rest/v1/rpc/school_outcome_review_fingerprint_v1"

def fingerprint(token):
    return request(rpc, token, {"p_outcome_id": outcome})

def context(token):
    return request("/rest/v1/rpc/school_outcome_review_context_v1", token, {"p_outcome_id": outcome})

def rows(token, extra=""):
    return request(table + "?select=user_id,outcome_id,content_fingerprint,criterion_index&outcome_id=eq." + outcome + extra, token)

def save(token, version, index=0, extra=None):
    body = {"outcome_id": outcome, "content_fingerprint": version, "criterion_index": index}
    body.update(extra or {})
    return request(table, token, body, prefer="resolution=ignore-duplicates,return=minimal")

def clear(token, version, extra=""):
    return request(table + "?outcome_id=eq." + outcome + "&content_fingerprint=eq." + version + extra,
                   token, method="DELETE", prefer="return=minimal")

for _ in range(10):
    response = fingerprint(a)
    if response[0] == 200:
        break
    time.sleep(1)
version = ok(response, "fingerprint")
assert isinstance(version, str) and len(version) == 64
assert ok(fingerprint(b), "second fingerprint") == version
old_context = ok(context(a), "initial context")
assert old_context["content_fingerprint"] == version
assert old_context["outcome_id"] == outcome
assert old_context["criteria"] == ["First criterion", "Second criterion", "Third criterion"]
assert old_context["guidance"] == "Synthetic guidance"
assert old_context["reference_url"] == "https://example.invalid/practice"
assert ok(context(b), "second context") == old_context
assert context(anon_key)[0] in (401, 403, 404)
assert ok(context(guest), "guest context") is None
assert fingerprint(anon_key)[0] in (401, 403, 404)
assert rows(anon_key)[0] in (401, 403, 404)
assert ok(fingerprint(guest), "guest fingerprint") is None
assert ok(rows(guest), "guest rows") == []
assert save(guest, version)[0] in (401, 403)
assert save(anon_key, version)[0] in (401, 403, 404)
assert save(a, "0" * 64)[0] in (401, 403)
assert save(a, version, extra={"user_id": b_id})[0] in (401, 403)
assert save(a, version, extra={"checked_at": "2020-01-01T00:00:00Z"})[0] in (401, 403)
assert save(a, version, index=3)[0] == 400
ok(save(a, version), "owner check")
ok(save(a, version), "idempotent repeat")
owned = ok(rows(a), "owner rows")
assert len(owned) == 1 and owned[0]["user_id"] == a_id and owned[0]["criterion_index"] == 0
assert ok(rows(b), "cross-account read") == []
ok(clear(b, version, "&user_id=eq." + a_id), "cross-account delete no-op")
assert len(ok(rows(a), "owner retained")) == 1
ok(save(b, version), "second owner check")
assert len(ok(rows(b), "second owner rows")) == 1

sql("UPDATE facodi.learning_outcomes SET metadata=jsonb_set(metadata,'{facodi_formative_review_v1,criteria,0}',to_jsonb('Revised local criterion'::text)) WHERE id=md5('outcome-fixture-objective')::uuid;")
fresh = ok(fingerprint(a), "new fingerprint")
assert isinstance(fresh, str) and fresh != version
new_context = ok(context(a), "revised context")
assert new_context["content_fingerprint"] == fresh
assert new_context["criteria"][0] == "Revised local criterion"
assert new_context["criteria"][1:] == old_context["criteria"][1:]
assert save(a, old_context["content_fingerprint"], index=1)[0] in (401, 403)
assert ok(rows(a, "&content_fingerprint=eq." + fresh), "current version rows") == []
assert save(a, version, index=1)[0] in (401, 403)
ok(save(a, fresh, index=1), "current version check")
ok(clear(a, fresh), "uncheck")
assert ok(rows(a, "&content_fingerprint=eq." + fresh), "unchecked rows") == []
assert len(ok(rows(b), "other owner retained")) == 1

sql("UPDATE facodi.learning_objects SET published=false WHERE id=md5('outcome-fixture-reference')::uuid;")
assert ok(fingerprint(a), "withdrawn fingerprint") is None
assert ok(context(a), "withdrawn context") is None
assert save(a, fresh, index=2)[0] in (401, 403)
ok(clear(a, version), "owner history removal")
assert ok(rows(a), "history removed") == []
assert len(ok(rows(b), "other owner history retained")) == 1
print("school_outcome_review_real_auth_local_passed")
