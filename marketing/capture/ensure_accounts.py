#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""Find or create the two accounts needed for the handbook capture run."""
import json
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ENV = Path(r"E:\Books\lms_yemen\.env")
BASE = "https://okpruwomwojoshrbdewg.supabase.co"
PASSWORD = "lms12345"

WANTED = [
    {"email": "student11@lms.com", "role": "student",
     "full_name": "طالب تجريبي — student11", "grade": "10", "governorate": "صنعاء"},
    {"email": "hossam@lms.com", "role": "teacher",
     "full_name": "الأستاذ حسام", "specialization": "فيزياء",
     "grades_taught": ["10", "11", "12"], "school_name": "مدرسة النموذجية",
     "governorate": "صنعاء", "whatsapp": "770000000"},
]


def load_env() -> dict:
    env = {}
    for line in ENV.read_text(encoding="utf-8", errors="replace").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        env[k.strip()] = v.strip().strip('"').strip("'")
    return env


def req(method, url, svc, payload=None):
    data = json.dumps(payload).encode() if payload is not None else None
    r = urllib.request.Request(url, data=data, method=method, headers={
        "apikey": svc, "Authorization": f"Bearer {svc}",
        "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(r, timeout=25) as resp:
            raw = resp.read().decode()
            return resp.status, (json.loads(raw) if raw else None)
    except urllib.error.HTTPError as e:
        body = e.read().decode(errors="replace")
        try:
            return e.code, json.loads(body)
        except Exception:
            return e.code, {"raw": body}
    except Exception as e:  # noqa: BLE001
        return 0, {"error": str(e)}


def list_all_users(svc):
    users, page = [], 1
    while True:
        st, data = req("GET", f"{BASE}/auth/v1/admin/users?page={page}&per_page=200", svc)
        if st != 200:
            print(f"  list users failed HTTP {st}: {str(data)[:160]}")
            break
        batch = data.get("users", []) if isinstance(data, dict) else data
        users.extend(batch)
        if len(batch) < 200:
            break
        page += 1
    return users


def table_upsert(svc, table, payload, on_conflict=None):
    url = f"{BASE}/rest/v1/{table}"
    if on_conflict:
        url += f"?on_conflict={on_conflict}"
    r = urllib.request.Request(url, data=json.dumps(payload).encode(), method="POST",
                              headers={"apikey": svc, "Authorization": f"Bearer {svc}",
                                       "Content-Type": "application/json",
                                       "Prefer": "resolution=merge-duplicates,return=representation"})
    try:
        with urllib.request.urlopen(r, timeout=25) as resp:
            return resp.status, json.loads(resp.read().decode() or "null")
    except urllib.error.HTTPError as e:
        body = e.read().decode(errors="replace")
        return e.code, body[:300]
    except Exception as e:  # noqa: BLE001
        return 0, str(e)


def main() -> None:
    env = load_env()
    svc = env.get("SUPABASE_SERVICE_ROLE_KEY")
    anon = env.get("VITE_SUPABASE_ANON_KEY")
    if not svc:
        print("no service role key"); sys.exit(2)

    print(f"service key present: True  anon key present: {bool(anon)}")
    users = list_all_users(svc)
    print(f"total auth users: {len(users)}")
    by_email = {(u.get("email") or "").lower(): u for u in users}
    for e in ("student11@lms.com", "hossam@lms.com"):
        u = by_email.get(e)
        print(f"  {e}: {'EXISTS id=' + str(u.get('id')) if u else 'not found'}")

    # non-auth profile tables
    for tbl in ("user_roles", "profiles", "users"):
        st, data = req("GET", f"{BASE}/rest/v1/{tbl}?select=*&limit=1", svc)
        print(f"  table {tbl}: HTTP {st}")

    for spec in WANTED:
        email = spec["email"]
        if email.lower() in by_email:
            u = by_email[email.lower()]
            print(f"\n{email} already exists (id={u['id']}) — updating password+metadata")
            st, data = req("PUT", f"{BASE}/auth/v1/admin/users/{u['id']}", svc,
                           {"password": PASSWORD, "email_confirm": True,
                            "user_metadata": {**spec, "password": None}})
            print(f"  update -> HTTP {st} {str(data)[:140]}")
        else:
            print(f"\ncreating {email} ...")
            st, data = req("POST", f"{BASE}/auth/v1/admin/users", svc, {
                "email": email, "password": PASSWORD, "email_confirm": True,
                "user_metadata": spec})
            print(f"  create -> HTTP {st} {str(data)[:200]}")
    print(f"\npassword for both accounts: {PASSWORD}")


if __name__ == "__main__":
    main()
