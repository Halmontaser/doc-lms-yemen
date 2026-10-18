#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""Verify both accounts sign in, and inspect the profiles row for each."""
import json
import sys
import urllib.error
import urllib.request
from pathlib import Path

ENV = Path(r"E:\Books\lms_yemen\.env")
BASE = "https://okpruwomwojoshrbdewg.supabase.co"
PASSWORD = "lms12345"
ACCOUNTS = ["student11@lms.com", "hossam@lms.com"]


def load_env() -> dict:
    env = {}
    for line in ENV.read_text(encoding="utf-8", errors="replace").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            k, v = line.split("=", 1)
            env[k.strip()] = v.strip().strip('"').strip("'")
    return env


def call(method, url, headers, payload=None, timeout=25):
    data = json.dumps(payload).encode() if payload is not None else None
    r = urllib.request.Request(url, data=data, method=method, headers=headers)
    try:
        with urllib.request.urlopen(r, timeout=timeout) as resp:
            raw = resp.read().decode()
            return resp.status, (json.loads(raw) if raw else None)
    except urllib.error.HTTPError as e:
        body = e.read().decode(errors="replace")
        try:
            return e.code, json.loads(body)
        except Exception:
            return e.code, {"raw": body[:300]}
    except Exception as e:  # noqa: BLE001
        return 0, {"error": str(e)}


def main() -> None:
    env = load_env()
    anon = env["VITE_SUPABASE_ANON_KEY"]
    svc = env["SUPABASE_SERVICE_ROLE_KEY"]

    print("=== sign-in check (anon, password grant) ===")
    tokens = {}
    for email in ACCOUNTS:
        st, body = call("POST", f"{BASE}/auth/v1/token?grant_type=password",
                        {"apikey": anon, "Content-Type": "application/json"},
                        {"email": email, "password": PASSWORD})
        ok = st == 200 and isinstance(body, dict) and body.get("access_token")
        print(f"  {email}: HTTP {st} {'OK' if ok else str(body)[:140]}")
        if ok:
            tokens[email] = body["access_token"]

    # inspect profiles columns
    print("\n=== profiles columns ===")
    st, body = call("GET", f"{BASE}/rest/v1/profiles?select=*&limit=1",
                    {"apikey": svc, "Authorization": f"Bearer {svc}"})
    if st == 200 and isinstance(body, list) and body:
        print("  " + ", ".join(sorted(body[0].keys())))
    else:
        print(f"  HTTP {st}: {str(body)[:200]}")

    print("\n=== profile rows for our accounts ===")
    for email in ACCOUNTS:
        st, body = call(
            "GET",
            f"{BASE}/rest/v1/profiles?select=*&email=eq.{urllib.parse.quote(email)}",
            {"apikey": svc, "Authorization": f"Bearer {svc}"})
        print(f"  {email}: HTTP {st} -> {json.dumps(body, ensure_ascii=False)[:400] if body else body}")


if __name__ == "__main__":
    import urllib.parse  # noqa: E402
    main()
