#!/usr/bin/env python3
"""Actual Auth tokens and PostgREST on a disposable LOCAL stack, never hosted FACODI."""
import json
import os
import pathlib
import secrets
import shlex
import subprocess
import urllib.error
import urllib.parse
import urllib.request

root = pathlib.Path(os.environ["GITHUB_WORKSPACE"]).resolve()
cli = root / "node_modules/.bin/supabase"
assert pathlib.Path.cwd().name.startswith("facodi-learner-auth-")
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

def request(path, token, body=None, method=None, admin=False):
    key = admin_key if admin else anon_key
    headers = {"apikey": key, "Authorization": "Bearer " + token,
               "Content-Type": "application/json"}
    if path.startswith("/rest/v1/"):
        headers.update({"Accept-Profile": "facodi", "Content-Profile": "facodi",
                        "Prefer": "return=representation"})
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
    assert 200 <= status < 300, f"{label} failed HTTP {status}"
    return data

def denied(response, label, message=None):
    status, data = response
    assert status in (401, 403), f"{label} unexpectedly returned HTTP {status}"
    if message:
        assert data.get("code") == "42501" and data.get("message") == message, label

def account(label):
    email = f"{label}@example.com"
    password = secrets.token_urlsafe(24)
    user = ok(request("/auth/v1/admin/users", admin_key, {
        "email": email, "password": password, "email_confirm": True,
        "user_metadata": {"role": "editor"},
    }, admin=True), "local user creation")
    session = ok(request("/auth/v1/token?grant_type=password", anon_key,
                         {"email": email, "password": password}), "local sign-in")
    assert session["user"]["id"] == user["id"]
    return user["id"], session["access_token"]

a, token_a = account("learner-a")
b, token_b = account("learner-b")
guest_session = ok(request("/auth/v1/signup", anon_key, {}), "anonymous auth sign-in")
guest, token_guest = guest_session["user"]["id"], guest_session["access_token"]
table = "/rest/v1/learner_profiles"
def own(uid):
    return table + "?user_id=eq." + uid + "&select=*"

core = {"learning_context": "professional", "primary_goal": "digital_skills", "institution_type": "company"}
impact = {"impact_opt_in": True, "adult_attested": True, "impact_notice_version": "fixture-v1",
          "age_band": "25_44", "region_group": "faro", "education_level": "secondary",
          "employment_status": "employed", "digital_confidence": 3}
impact_nullable = ("impact_notice_version", "impact_consented_at", "age_band", "region_group",
                   "education_level", "employment_status", "digital_confidence")

def cleared(row):
    assert row["impact_opt_in"] is False and row["adult_attested"] is False
    assert all(row[field] is None for field in impact_nullable)

def seed():
    # Privileged fixture creation exclusively in the disposable stack, never a learner API path.
    return ok(request(table, admin_key, {"user_id": a, **core, **impact}, admin=True),
              "local fixture seed")[0]

pause = "FACODI learner profile collection is paused"
stage1 = "FACODI impact collection is paused"

# Production's full pause: prove the actual JWT -> PostgREST -> RLS/trigger contract.
assert ok(request(own(a), token_a), "empty own read") == []
denied(request(table, token_a, {"user_id": a, **core}), "paused insert", pause)
denied(request(table, token_a, {"user_id": a, **core, **impact}), "paused impact insert", pause)
original = seed()
assert original["impact_consented_at"] is not None
assert ok(request(own(a), token_a), "own legacy read")[0]["user_id"] == a
assert ok(request(own(a), token_b), "cross-account read") == []
assert ok(request(own(a), token_guest), "anonymous-auth read") == []
denied(request(own(a), anon_key), "unsigned read")
assert ok(request(own(a), token_b, {"primary_goal": "teaching"}, method="PATCH"), "cross-account update") == []
assert ok(request(own(a), token_b, method="DELETE"), "cross-account delete") == []
denied(request(own(a), token_a, {"primary_goal": "teaching"}, method="PATCH"), "paused core edit", pause)
denied(request(own(a), token_a, {"digital_confidence": 5}, method="PATCH"), "paused impact edit", pause)
row = ok(request(own(a), token_a, {"impact_opt_in": False}, method="PATCH"), "withdrawal")[0]
cleared(row)
assert all(row[k] == v for k, v in core.items())
denied(request(own(a), token_a, impact, method="PATCH"), "paused re-opt-in", pause)
assert len(ok(request(own(a), token_a, method="DELETE"), "own deletion")) == 1
assert ok(request(own(a), token_a), "deleted own read") == []
print("learner_profile_full_pause_real_auth_passed")

# Apply the explicitly review-only proposal to the isolated local function, not to production.
draft = (root / "supabase/ops/impact/core-profile-release.draft.sql").read_text()
subprocess.run(["psql", "-X", "-v", "ON_ERROR_STOP=1", "-1", db], input=draft, text=True, check=True)

original = seed()
denied(request(table, token_b, {"user_id": b, **core, **impact}), "stage1 impact insert", stage1)
denied(request(table, token_b, {"user_id": b, "age_band": "25_44"}), "hidden impact insert", stage1)
denied(request(table, token_guest, {"user_id": guest, **core}), "anonymous-auth insert")
denied(request(table, token_b, {"user_id": a, **core}), "cross-account insert")
row = ok(request(table, token_b, {"user_id": b, **core}), "core-only create")[0]
cleared(row)
row = ok(request(own(b), token_b, {"primary_goal": "teaching"}, method="PATCH"), "core-only edit")[0]
cleared(row)
assert row["primary_goal"] == "teaching"
denied(request(own(b), token_b, impact, method="PATCH"), "stage1 re-opt-in", stage1)
row = ok(request(own(a), token_a, {"primary_goal": "lifelong_learning"}, method="PATCH"), "legacy core edit")[0]
assert row["primary_goal"] == "lifelong_learning"
assert all(row[k] == v for k, v in impact.items())
assert row["impact_consented_at"] == original["impact_consented_at"]
denied(request(own(a), token_a, {"digital_confidence": 5}, method="PATCH"), "stage1 impact edit", stage1)
denied(request(own(a), token_a, {"primary_goal": "teaching", "impact_opt_in": False}, method="PATCH"), "mixed withdrawal", stage1)
row = ok(request(own(a), token_a, {"impact_opt_in": False}, method="PATCH"), "stage1 withdrawal")[0]
cleared(row)
assert row["primary_goal"] == "lifelong_learning"
assert ok(request(own(a), token_b), "stage1 cross-account read") == []
for uid, token in ((a, token_a), (b, token_b)):
    assert len(ok(request(own(uid), token, method="DELETE"), "stage1 deletion")) == 1
assert ok(request(table + "?select=user_id", admin_key, admin=True), "local cleanup") == []
print("learner_profile_core_only_real_auth_passed")
