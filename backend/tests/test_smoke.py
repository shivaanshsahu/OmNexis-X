from __future__ import annotations

import os
import sys
from pathlib import Path

# Ensure backend package importable
BACKEND = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND))

from fastapi.testclient import TestClient  # noqa: E402

from app.guards import duplicate_guard, enforce_official_lock, geo_check  # noqa: E402
from app.main import app  # noqa: E402


def run_tests() -> None:
    # 1. Deterministic geo_check override (OPPOSITE_SIDE ALWAYS blocks merge)
    g_res = geo_check(
        18.52095, 73.85615, "NORTH", "North Gate Drain A",
        18.52048, 73.85630, "SOUTH", "South Gate Drain B",
        accuracy_m=5.0,
    )
    assert g_res["relation"] == "OPPOSITE_SIDE", g_res
    assert g_res["merge_allowed"] is False, g_res
    d_res = duplicate_guard(0.99, g_res)
    assert d_res["merge_allowed"] is False and d_res["verdict"] == "NO_MERGE", d_res
    print("PASS: geo_check + duplicate_guard override similarity=0.99")

    # 2. Hard official_lock red line
    ok, code, _ = enforce_official_lock("CITIZEN", "APPROVE_CLOSE", False, False)
    assert not ok and code == "OFFICIAL_LOCK_ACTIVE"
    ok, code, _ = enforce_official_lock("ADMINISTRATOR", "APPROVE_CLOSE", True, False)
    assert not ok and code == "DISPUTE_OVERRIDE_REQUIRED"
    ok, code, _ = enforce_official_lock("ADMINISTRATOR", "APPROVE_CLOSE", True, True)
    assert ok and code is None
    print("PASS: official_lock red line enforced")

    # 3. API Health, Auth, RBAC (zero secrets leaked)
    with TestClient(app) as client:
        h = client.get("/api/health")
        assert h.status_code == 200, h.text
        body = h.json()
        assert body["status"] == "ok"
        admin_pass = os.getenv("ADMIN_PASSWORD", "")
        assert "nvapi-" not in h.text
        if admin_pass:
            assert admin_pass not in h.text
        print(f"PASS: /api/health ok (dialect={body['database_dialect']}, models={len(body['models'])}, zero secrets)")

        # Invalid login -> 401
        bad = client.post("/api/auth/login", json={"identifier": "OMNEXIS-X", "password": "wrong"})
        assert bad.status_code == 401, bad.text
        print("PASS: invalid password rejected with 401")

        # Unauthenticated /api/users -> 401
        unauth = client.get("/api/users")
        assert unauth.status_code == 401, unauth.text
        print("PASS: unauthenticated /api/users returns 401")

        # Real Admin login using local env vars
        admin_user = os.getenv("ADMIN_USERNAME", "")
        admin_pass = os.getenv("ADMIN_PASSWORD", "")
        assert admin_user and admin_pass, "ADMIN_USERNAME / ADMIN_PASSWORD must be configured in .env"
        login_res = client.post("/api/auth/login", json={"identifier": admin_user, "password": admin_pass})
        assert login_res.status_code == 200, login_res.text
        admin_token = login_res.json()["access_token"]
        assert login_res.json()["user"]["role"] == "ADMINISTRATOR"
        assert login_res.json()["user"]["username"] == admin_user
        assert "password_hash" not in login_res.text
        print(f"PASS: real admin login succeeded for {admin_user}")

        # Admin /api/users -> 200
        users_res = client.get("/api/users", headers={"Authorization": f"Bearer {admin_token}"})
        assert users_res.status_code == 200, users_res.text
        assert "password_hash" not in users_res.text
        print(f"PASS: admin /api/users returned {len(users_res.json())} user(s) with no hashes leaked")


if __name__ == "__main__":
    run_tests()
    print("ALL_BACKEND_TESTS_PASSED")
