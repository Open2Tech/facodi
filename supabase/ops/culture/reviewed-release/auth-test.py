#!/usr/bin/env python3
"""Real Auth and PostgREST with synthetic cultural data; disposable LOCAL stack only."""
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
assert pathlib.Path.cwd().name.startswith("facodi-culture-auth-")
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
directory = root / "supabase/ops/culture/reviewed-release/"
OBJ = "10000000-0000-4000-8000-000000000001"
PATH_ID = "50000000-0000-4000-8000-000000000001"
STAMP = "2026-01-01T00:00:00Z"
REVIEW = {key: True for key in ("identity_confirmed", "publisher_rights_confirmed",
    "audience_checked", "framing_checked", "original_source_access_checked",
    "independent_review_attested")}

def sql(code):
    subprocess.run(["psql", "-X", "-v", "ON_ERROR_STOP=1", db], input=code, text=True, check=True)

# Reuse the tested fixture, but never replace real Auth's functions or roles.
fixture = (directory / "fixture.sql").read_text()
fixture = fixture[fixture.index("create function facodi.is_facodi_editor()"):]
sql(fixture + "\n" + (directory / "candidate.sql").read_text()
    + "\n" + (directory / "withdrawal-candidate.sql").read_text()
    + "\n" + (directory / "write-boundary-candidate.sql").read_text()
    + "\n" + (directory / "path-fixture.sql").read_text()
    + "\n" + (directory / "path-candidate.sql").read_text()
    + "\n" + (directory / "path-native-candidate.sql").read_text()
    + "\n" + (directory / "path-draft-edit-candidate.sql").read_text()
    + "\nrevoke all on facodi.external_sources from public,anon;"
    + "\nnotify pgrst, 'reload schema';")

def request(path, token, body=None, admin=False, method=None):
    key = admin_key if admin else anon_key
    headers = {"apikey": key, "Authorization": "Bearer " + token,
               "Content-Type": "application/json"}
    if path.startswith("/rest/v1/"):
        headers.update({"Accept-Profile": "facodi", "Content-Profile": "facodi"})
    req = urllib.request.Request(api.rstrip("/") + path,
                                 data=None if body is None else json.dumps(body).encode(), headers=headers, method=method)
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
    email = f"culture-{label}@example.com"
    password = secrets.token_urlsafe(24)
    user = ok(request("/auth/v1/admin/users", admin_key, {
        "email": email, "password": password, "email_confirm": True,
        "app_metadata": {"role": "editor"} if editor else {},
        "user_metadata": {"role": "editor"},
    }, admin=True), "local user creation")
    session = ok(request("/auth/v1/token?grant_type=password", anon_key,
                         {"email": email, "password": password}), "local sign-in")
    assert session["user"]["id"] == user["id"]
    return session["access_token"], str(uuid.UUID(user["id"]))

editor, editor_id = account("editor", editor=True)
creator, creator_id = account("creator", editor=True)
reader, _ = account("reader")
guest = ok(request("/auth/v1/signup", anon_key, {}), "anonymous auth sign-in")["access_token"]
# Update only the synthetic row to the genuine test creator, restoring the fixture timestamp.
sql(f"""alter table facodi.learning_objects disable trigger touch;
update facodi.learning_objects set created_by='{creator_id}'::uuid where id in ('{OBJ}'::uuid,'{PATH_ID}'::uuid);
alter table facodi.learning_objects enable trigger touch;""")
object_path = f"/rest/v1/learning_objects?select=id,published,status,metadata&id=eq.{OBJ}"
video_path = f"/rest/v1/youtube_videos?select=id,status&learning_object_id=eq.{OBJ}"
source_path = f"/rest/v1/external_sources?select=id,metadata&learning_object_id=eq.{OBJ}"
def release(token, **overrides):
    payload = {"p_object": OBJ, "p_expected_object_updated_at": STAMP,
        "p_expected_video_updated_at": STAMP, "p_expected_source_updated_at": STAMP,
        "p_review": REVIEW, "p_note": "Synthetic local editorial decision, not a production review."}
    return request("/rest/v1/rpc/release_reviewed_cultural_video_v1", token,
                   {**payload, **overrides})

# PostgREST may briefly have stale schema cache immediately after installation.
for _ in range(10):
    response = request(object_path, editor)
    if response[0] == 200:
        break
    time.sleep(1)
assert len(ok(response, "editor draft access")) == 1
# Probe RPC cache with an intentionally incomplete review; it cannot publish anything.
for _ in range(10):
    response = release(editor, p_review={})
    if response[0] != 404:
        break
    time.sleep(1)
assert response[0] == 400 and response[1]["message"] == "culture_review_required", "incomplete review must fail"
for token in (anon_key, reader, guest):
    assert ok(request(object_path, token), "draft object isolation") == []
    assert ok(request(video_path, token), "draft video isolation") == []
    private = request(source_path, token)
    assert private[0] in (401, 403, 404) or (private[0] == 200 and private[1] == [])
    assert release(token)[0] in (401, 403, 404), "noneditor release must fail"
assert release(admin_key)[0] in (401, 403, 404), "service-role release must fail"
response = release(creator)
assert response[0] == 409 and response[1]["code"] == "PT409" and response[1]["message"] == "culture_object_conflict"
response = release(editor, p_expected_source_updated_at="2025-01-01T00:00:00Z")
assert response[0] == 409 and response[1]["code"] == "PT409" and response[1]["message"] == "culture_source_conflict"
for path, patch in (
    (object_path, {"published": True, "status": "active"}),
    (video_path, {"status": "published"}),
    (source_path, {"metadata": {"culture_release_receipt_v1": {"id": "fabricated"}}}),
):
    response = request(path, creator, patch, method="PATCH")
    assert response[0] == 403 and response[1]["message"] == "culture_direct_write_forbidden"
path_table = f"/rest/v1/learning_objects?select=id,published,status,metadata&id=eq.{PATH_ID}"
relation_table = f"/rest/v1/learning_object_relations?select=id,metadata&parent_object_id=eq.{PATH_ID}"
path_rpc = "/rest/v1/rpc/get_cultural_path_review_v1"
path_queue = "/rest/v1/rpc/list_cultural_path_review_v1"
def path_snapshot(token):
    return ok(request(path_rpc, token, {"p_path": PATH_ID}), "path review snapshot")
def release_path(token, snapshot, **overrides):
    payload = {"p_path": PATH_ID, "p_expected_snapshot": snapshot,
        "p_review": {k: True for k in ("order_checked","activities_checked","scope_checked","independent_review_attested")},
        "p_note": "Synthetic local independent path decision."}
    return request("/rest/v1/rpc/release_reviewed_cultural_path_v1", token, {**payload, **overrides})
for token in (anon_key, reader, guest, admin_key):
    assert request(path_queue, token, {})[0] in (401,403,404), "private path queue exposed"
for url, patch in ((path_table, {"published": True, "status": "active"}),
    (relation_table, {"metadata": {"review_status": "approved"}})):
    response = request(url, editor, patch, method="PATCH")
    assert response[0] == 403 and response[1]["message"] == "culture_path_direct_write_forbidden"
assert ok(request(path_table, anon_key), "hidden draft path") == []
snap = path_snapshot(editor)
assert snap["eligible"] is False
assert release_path(editor, snap)[0] == 409, "unpublished member allowed"
assert ok(request(object_path, anon_key), "draft before release") == []
receipt = str(uuid.UUID(ok(release(editor), "authorized local release")))
for token in (anon_key, reader, guest):
    obj = ok(request(object_path, token), "public object")
    vid = ok(request(video_path, token), "public video")
    assert len(obj) == len(vid) == 1
    assert obj[0]["published"] and obj[0]["status"] == "active" and vid[0]["status"] == "published"
    assert obj[0]["metadata"]["culture_credit"]["attribution"] == "Synthetic producer"
    assert "reviewer_id" not in obj[0]["metadata"] and "culture_release_receipt_v1" not in obj[0]["metadata"]
    private = request(source_path, token)
    assert private[0] in (401, 403, 404) or (private[0] == 200 and private[1] == [])
rows = ok(request(source_path, editor), "private editor receipt")
assert len(rows) == 1
decision = rows[0]["metadata"]["culture_release_receipt_v1"]
assert decision["id"] == receipt and decision["reviewer_id"] == editor_id
assert decision["curricular_approval"] is False
response = release(editor)
assert response[0] == 409 and response[1]["code"] == "PT409" and response[1]["message"] == "culture_object_conflict"
print("culture_real_auth_postgrest_local_passed")
snap = path_snapshot(editor)
assert snap["eligible"] is True and snap["members"][0]["ready"] is True
assert path_snapshot(creator)["eligible"] is False
assert release_path(creator, path_snapshot(creator))[0] == 409, "creator accepted"
assert release_path(editor, snap, p_review={})[0] == 400
assert release_path(editor, {**snap,"updated_at":"stale"})[0] == 409
# Real Auth/PostgREST draft editing; race two edits against the same snapshot.
from concurrent.futures import ThreadPoolExecutor

def edit_path(token, snapshot, activity):
    return request("/rest/v1/rpc/edit_cultural_path_draft_v1", token, {
        "p_path": PATH_ID, "p_expected_snapshot": snapshot,
        "p_members": [{"video_id": OBJ, "activity": activity}],
    })

creator_snap = path_snapshot(creator)
for token in (anon_key, reader, guest, admin_key):
    assert edit_path(token, creator_snap, "Unauthorized attempt.")[0] in (401, 403, 404)
with ThreadPoolExecutor(max_workers=2) as pool:
    results = list(pool.map(lambda activity: edit_path(creator, creator_snap, activity),
                            ("Synthetic concurrent edit A.", "Synthetic concurrent edit B.")))
assert sorted(response[0] for response in results) == [200, 409], "one edit must win"
winner = next(response[1] for response in results if response[0] == 200)
assert winner["published"] is False and winner["eligible"] is False
assert winner["members"][0]["review_status"] == "pending"
assert winner["members"][0]["activity"] in ("Synthetic concurrent edit A.", "Synthetic concurrent edit B.")
assert edit_path(creator, creator_snap, "Replay edit.")[0] == 409
assert release_path(creator, path_snapshot(creator))[0] == 409
assert release_path(editor, snap)[0] == 409, "old review snapshot must be invalidated"
assert ok(request(path_table, anon_key), "draft after editing") == []
assert ok(request(relation_table, anon_key), "pending members remain private") == []
snap = path_snapshot(editor)
assert snap["eligible"] is True
print("culture_real_auth_draft_edit_concurrency_local_passed")
path_receipt = str(uuid.UUID(ok(release_path(editor, snap), "authorized local path review")))
for token in (anon_key, reader, guest):
    public_path = ok(request(path_table, token), "public reviewed path")
    public_rel = ok(request(relation_table, token), "public reviewed member")
    assert len(public_path) == len(public_rel) == 1
    assert public_path[0]["published"] and public_path[0]["metadata"]["culture_path_receipt_id"] == path_receipt
    assert public_rel[0]["metadata"]["review_status"] == "approved"
    assert "actor_id" not in public_path[0]["metadata"] and "note" not in public_path[0]["metadata"]
assert release_path(editor, snap)[0] == 409
assert edit_path(editor, path_snapshot(editor), "Forbidden published edit.")[0] == 409
print("culture_real_auth_path_publication_local_passed")

# Real local Auth withdrawal of the synthetic published reference.
def snapshots():
    return {
        "p_expected_object_updated_at": ok(request(object_path.replace("id,published", "id,updated_at,published"), editor), "object snapshot")[0]["updated_at"],
        "p_expected_video_updated_at": ok(request(video_path.replace("id,status", "id,updated_at,status"), editor), "video snapshot")[0]["updated_at"],
        "p_expected_source_updated_at": ok(request(source_path.replace("id,metadata", "id,updated_at,metadata"), editor), "source snapshot")[0]["updated_at"],
    }

def withdraw(token, **overrides):
    payload = {"p_object": OBJ, **withdrawal_snapshot,
               "p_reason": "Synthetic local withdrawal, not a production decision.", "p_confirm": True}
    return request("/rest/v1/rpc/withdraw_reviewed_cultural_video_v1", token, {**payload, **overrides})

withdrawal_snapshot = snapshots()
for token in (anon_key, reader, guest, admin_key):
    assert withdraw(token)[0] in (401, 403, 404), "noneditor withdrawal must fail"
response = withdraw(editor, p_confirm=False)
assert response[0] == 400 and response[1]["message"] == "culture_withdrawal_required"
for field, message in (
    ("p_expected_object_updated_at", "culture_object_conflict"),
    ("p_expected_video_updated_at", "culture_video_conflict"),
    ("p_expected_source_updated_at", "culture_source_conflict"),
):
    response = withdraw(editor, **{field: "2025-01-01T00:00:00Z"})
    assert response[0] == 409 and response[1]["code"] == "PT409" and response[1]["message"] == message
assert ok(request(object_path, anon_key), "publication preserved after invalid withdrawal")[0]["published"]
withdrawal = str(uuid.UUID(ok(withdraw(editor), "authorized local withdrawal")))
for token in (anon_key, reader, guest):
    assert ok(request(object_path, token), "withdrawn object isolation") == []
    assert ok(request(video_path, token), "withdrawn video isolation") == []
    private = request(source_path, token)
    assert private[0] in (401, 403, 404) or (private[0] == 200 and private[1] == [])
obj = ok(request(object_path, editor), "archived object")[0]
vid = ok(request(video_path, editor), "archived video")[0]
assert obj["status"] == vid["status"] == "archived" and obj["published"] is False
private = ok(request(source_path, editor), "withdrawal audit")[0]["metadata"]
assert private["culture_release_receipt_v1"] == decision
assert private["culture_withdrawal_receipt_v1"]["id"] == withdrawal
assert private["culture_withdrawal_receipt_v1"]["actor_id"] == editor_id
assert private["culture_withdrawal_receipt_v1"]["release_receipt_id"] == receipt
assert "culture_withdrawal_receipt_v1" not in obj["metadata"]
response = withdraw(editor)
assert response[0] == 409 and response[1]["code"] == "PT409"
assert release(editor)[0] == 409, "archived reference cannot be automatically re-released"
print("culture_real_auth_withdrawal_local_passed")
for token in (anon_key, reader, guest):
    assert ok(request(path_table, token), "dependent path withdrawn") == []
    assert ok(request(relation_table, token), "dependent relations hidden") == []
assert path_snapshot(editor)["status"] == "archived"
print("culture_real_auth_path_cascade_local_passed")
