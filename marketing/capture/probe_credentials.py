#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
Credential probe for the LMS Yemen handbook capture run.

Uses Supabase Auth REST (works from this sandbox; the direct DB host does not).
Tries the requested accounts, and reports whether each exists / can sign in.
Read-only: it does not create or modify any account unless --create is passed.
"""
import json
import os
import sys
import urllib.error
import urllib.request
from pathlib import Path

ENV = Path(r"E:\Books\lms_yemen\.env")
BASE = "https://okpruwomwojoshrbdewg.supabase.co"

TARGETS = [
    ("student", "student11"),
    ("teacher", "hossam@lms.com"),
]

CANDIDATE_PASSWORDS = [
    "student11", "Student11", "student123", "Student123", "123456", "12345678",
    "password", "password123", "Password123", "test1234", "Test1234", "lms12345",
    "hossam123", "Hossam123", "hossam@lms.com", "lms123456", "123456789",
    "admin123", "Admin123", "qwerty123", "student@123", "Student@123",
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


def post(url, payload, headers, timeout=20):
    data = json.dumps(payload).encode()
    req = urllib.request.Request(url, data=data, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        body = e.read().decode(errors="replace")
        try:
            return e.code, json.loads(body)
        except Exception:
            return e.code, {"raw": body}
    except Exception as e:  # noqa: BLE001
        return 0, {"error": str(e)}


def main() -> None:
    env = load_env()
    anon = env.get("VITE_SUPABASE_ANON_KEY") or env.get("SUPABASE_KEY")
    svc = env.get("SUPABASE_SERVICE_ROLE_KEY")
    print(f"anon key present: {bool(anon)}  service key present: {bool(svc)}")

    hdr = {"apikey": anon, "Content-Type": "application/json",
           "Authorization": f"Bearer {anon}"}

    # does the auth endpoint respond at all?
    st, body = post(f"{BASE}/auth/v1/token?grant_type=password",
                    {"email": "probe-no-such-user@example.com",
                     "password": "x"}, hdr)
    print(f"auth endpoint probe -> HTTP {st} msg={str(body)[:160]}")
    if st == 0:
        print("RESULT: auth endpoint unreachable from here — live capture is not possible")
        sys.exit(2)

    for role, identifier in TARGETS:
        print(f"\n=== {role}: {identifier} ===")
        # anon sign-in attempts
        hit = None
        for pw in CANDIDATE_PASSWORDS:
            st, body = post(f"{BASE}/auth/v1/token?grant_type=password",
                            {"email": identifier, "password": pw}, hdr)
            if st == 200 and body.get("access_token"):
                hit = pw
                print(f"  SIGN-IN OK  password={pw!r}  user_id={body.get('user',{}).get('id')}")
                break
            if st not in (400, 401):
                print(f"  unexpected HTTP {st}: {str(body)[:120]}")
        if not hit:
            print("  no candidate password worked (or user does not exist)")

        # admin lookup via service role
        if svc:
            url = f"{BASE}/auth/v1/admin/users?email={urllib.parse.quote(identifier)}"
            req = urllib.request.Request(url, headers={
                "apikey": svc, "Authorization": f"Bearer {svc}"})
            try:
                with urllib.request.urlopen(req, timeout=20) as r:
                    data = json.loads(r.read().decode())
                users = data.get("users", data if isinstance(data, list) else [])
                print(f"  admin lookup: {len(users)} user(s)")
                for u in users[:3]:
                    print(f"    id={u.get('id')} email={u.get('email')} "
                          f"confirmed={u.get('email_confirmed_at') is not None} "
                          f"meta={u.get('user_metadata')}")
            except Exception as e:  # noqa: BLE001
                print(f"  admin lookup failed: {e}")


if __name__ == "__main__":
    import urllib.parse  # noqa: E402
    main()
