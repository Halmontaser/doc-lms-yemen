#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
Configure the two capture accounts for the handbook run:
  student11@lms.com  -> role=student, grade=10, member of General tenant
  hossam@lms.com     -> role=teacher, member of General tenant
Writes profiles + memberships only (no destructive changes).
"""
import json
import urllib.error
import urllib.request
from pathlib import Path

ENV = Path(r"E:\Books\lms_yemen\.env")
BASE = "https://okpruwomwojoshrbdewg.supabase.co"
TENANT_GENERAL = "bf9c76f6-0d37-41ba-8a55-731270ad1af7"

STUDENT = {"id": "69adf07d-c7ef-411a-b4e6-e2e013ff2a4e",
           "email": "student11@lms.com", "role": "student", "grade": "10"}
TEACHER = {"id": "75094046-fb3b-44d8-920c-b095bdfbd574",
           "email": "hossam@lms.com", "role": "teacher", "grade": None}


def load_env() -> dict:
    env = {}
    for line in ENV.read_text(encoding="utf-8", errors="replace").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            k, v = line.split("=", 1)
            env[k.strip()] = v.strip().strip('"').strip("'")
    return env


def call(method, path, svc, payload=None, prefer=None):
    url = BASE + path
    headers = {"apikey": svc, "Authorization": f"Bearer {svc}",
               "Content-Type": "application/json"}
    if prefer:
        headers["Prefer"] = prefer
    data = json.dumps(payload).encode() if payload is not None else None
    r = urllib.request.Request(url, data=data, method=method, headers=headers)
    try:
        with urllib.request.urlopen(r, timeout=25) as resp:
            raw = resp.read().decode()
            return resp.status, (json.loads(raw) if raw.strip() else None)
    except urllib.error.HTTPError as e:
        body = e.read().decode(errors="replace")
        try:
            return e.code, json.loads(body)
        except Exception:
            return e.code, body[:300]
    except Exception as e:  # noqa: BLE001
        return 0, str(e)


def main() -> None:
    svc = load_env()["SUPABASE_SERVICE_ROLE_KEY"]

    for acct in (STUDENT, TEACHER):
        uid, email, role = acct["id"], acct["email"], acct["role"]
        print(f"\n=== {email} ({role}) ===")

        # 1) profiles.role (+ grade for the student)
        patch = {"role": role}
        if acct["grade"]:
            patch["grade"] = acct["grade"]
        st, body = call("PATCH", f"/rest/v1/profiles?id=eq.{uid}", svc, patch,
                        prefer="return=representation")
        print(f"  profiles patch -> HTTP {st} {json.dumps(body, ensure_ascii=False)[:180]}")

        # 2) auth user_metadata so user_metadata.role also resolves
        st, body = call("PUT", f"/auth/v1/admin/users/{uid}", svc,
                        {"user_metadata": {"role": role, "email": email,
                                           "grade": acct["grade"]}})
        print(f"  metadata update -> HTTP {st}")

        # 3) membership row (idempotent)
        st, body = call(
            "GET", f"/rest/v1/memberships?select=id,role&user_id=eq.{uid}"
                   f"&tenant_id=eq.{TENANT_GENERAL}", svc)
        existing = body if isinstance(body, list) else []
        if existing:
            mid = existing[0]["id"]
            st, body = call("PATCH", f"/rest/v1/memberships?id=eq.{mid}", svc,
                            {"role": role}, prefer="return=representation")
            print(f"  membership updated -> HTTP {st} role={role}")
        else:
            st, body = call("POST", "/rest/v1/memberships", svc,
                            {"user_id": uid, "tenant_id": TENANT_GENERAL, "role": role},
                            prefer="return=representation")
            print(f"  membership created -> HTTP {st} {str(body)[:160]}")


if __name__ == "__main__":
    main()
