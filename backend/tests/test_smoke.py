from __future__ import annotations

import asyncio
import io
import os
import sys
from pathlib import Path

# Ensure backend package importable
BACKEND = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND))

from fastapi import HTTPException, UploadFile  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from starlette.datastructures import Headers  # noqa: E402

from app.firebase_service import (  # noqa: E402
    FirebaseConfigurationError,
    is_firebase_configured,
    require_firebase_if_selected,
)
from app.guards import duplicate_guard, enforce_official_lock, geo_check  # noqa: E402
from app.main import _parse_firebase_media_urls, _save_upload, app  # noqa: E402


def _make_upload(filename: str, content: bytes, content_type: str) -> UploadFile:
    return UploadFile(
        file=io.BytesIO(content),
        filename=filename,
        headers=Headers({"content-type": content_type}),
    )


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

    # 3. Direct upload validation (.mp4 & .webm accepted, .exe 400, oversized > limit 413, media URL validation)
    created_files: list[Path] = []
    old_max_video = os.environ.get("MAX_VIDEO_UPLOAD_MB")
    try:
        mp4_sample = b"\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00mp42isom"
        saved_mp4, mime_mp4 = asyncio.run(_save_upload(_make_upload("clip.mp4", mp4_sample, "video/mp4")))
        created_files.append(Path(saved_mp4))
        assert saved_mp4.endswith(".mp4") and mime_mp4 == "video/mp4"
        assert Path(saved_mp4).read_bytes() == mp4_sample

        webm_sample = b"\x1a\x45\xdf\xa3" + b"\x00" * 64
        saved_webm, mime_webm = asyncio.run(
            _save_upload(_make_upload("capture.webm", webm_sample, "video/webm;codecs=vp8,opus"))
        )
        created_files.append(Path(saved_webm))
        assert saved_webm.endswith(".webm") and mime_webm == "video/webm"
        print("PASS: valid .mp4 and .webm (with codecs param) uploads accepted and normalized")

        # Disallowed extension (.exe) -> HTTP 400
        try:
            asyncio.run(_save_upload(_make_upload("malware.exe", b"MZ1234", "application/octet-stream")))
            raise AssertionError("Expected HTTP 400 for .exe upload")
        except HTTPException as exc:
            assert exc.status_code == 400, exc.detail
            assert exc.detail["error"]["code"] == "UNSUPPORTED_MEDIA_TYPE", exc.detail
        print("PASS: disallowed .exe upload rejected with HTTP 400")

        # Oversized video (> temp MAX_VIDEO_UPLOAD_MB=1 limit) -> HTTP 413
        os.environ["MAX_VIDEO_UPLOAD_MB"] = "1"
        oversized = b"\x00" * (1024 * 1024 + 512)
        try:
            asyncio.run(_save_upload(_make_upload("huge.mp4", oversized, "video/mp4")))
            raise AssertionError("Expected HTTP 413 for oversized video")
        except HTTPException as exc:
            assert exc.status_code == 413, exc.detail
            assert exc.detail["error"]["code"] == "PAYLOAD_TOO_LARGE", exc.detail
        print("PASS: oversized video upload rejected with HTTP 413")

        # firebase_media_urls validation
        valid_urls = _parse_firebase_media_urls(
            '[{"url":"https://firebasestorage.googleapis.com/v0/b/my-proj/o/a.mp4?alt=media","media_type":"video/mp4","filename":"a.mp4","size_bytes":1234}]'
        )
        assert len(valid_urls) == 1 and valid_urls[0].media_type == "video/mp4"
        for bad_json in (
            '[{"url":"javascript:alert(1)","media_type":"video/mp4"}]',
            '[{"url":"demo://fake.mp4","media_type":"video/mp4"}]',
            'not-json',
        ):
            try:
                _parse_firebase_media_urls(bad_json)
                raise AssertionError(f"Expected HTTP 400 for bad firebase_media_urls: {bad_json}")
            except HTTPException as exc:
                assert exc.status_code == 400
        print("PASS: firebase_media_urls strict HTTPS validation passed")
    finally:
        if old_max_video is None:
            os.environ.pop("MAX_VIDEO_UPLOAD_MB", None)
        else:
            os.environ["MAX_VIDEO_UPLOAD_MB"] = old_max_video
        for f in created_files:
            f.unlink(missing_ok=True)

    # 4. Fail-closed DB_BACKEND=firebase guard (zero silent SQLite fallback)
    env_backup = {
        k: os.environ.get(k)
        for k in ("DB_BACKEND", "FIREBASE_PROJECT_ID", "FIREBASE_CREDENTIALS_PATH", "FIREBASE_STORAGE_BUCKET")
    }
    try:
        os.environ["DB_BACKEND"] = "firebase"
        os.environ["FIREBASE_PROJECT_ID"] = "your-firebase-project-id"
        os.environ["FIREBASE_CREDENTIALS_PATH"] = ""
        assert is_firebase_configured() is False
        try:
            require_firebase_if_selected()
            raise AssertionError("Expected FirebaseConfigurationError when DB_BACKEND=firebase is unconfigured")
        except FirebaseConfigurationError:
            pass
        print("PASS: unconfigured DB_BACKEND=firebase raises FirebaseConfigurationError (fail-closed)")
    finally:
        for k, v in env_backup.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v

    # 5. API Health, Auth, RBAC, and HTTP-level fail-closed checks (zero secrets leaked)
    with TestClient(app) as client:
        h = client.get("/api/health")
        assert h.status_code == 200, h.text
        body = h.json()
        assert body["status"] == "ok"
        assert "db_backend" in body and body["db_backend"] in ("sqlite", "postgresql", "firebase")
        assert isinstance(body["firebase_configured"], bool)
        assert body["max_image_upload_mb"] == 10, body
        assert body["max_video_upload_mb"] == 50, body
        assert "FIREBASE_CREDENTIALS_PATH" not in h.text
        assert "credentials_path" not in h.text
        admin_pass = os.getenv("ADMIN_PASSWORD", "")
        assert "nvapi-" not in h.text
        assert ("BEGIN " + "PRIVATE KEY") not in h.text
        if admin_pass:
            assert admin_pass not in h.text
        print(
            f"PASS: /api/health ok (db_backend={body['db_backend']}, "
            f"firebase_configured={body['firebase_configured']}, "
            f"max_video_upload_mb={body['max_video_upload_mb']}, zero secrets)"
        )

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

        auth_headers = {"Authorization": f"Bearer {admin_token}"}

        # Admin /api/users -> 200
        users_res = client.get("/api/users", headers=auth_headers)
        assert users_res.status_code == 200, users_res.text
        assert "password_hash" not in users_res.text
        print(f"PASS: admin /api/users returned {len(users_res.json())} user(s) with no hashes leaked")

        # HTTP-level disallowed .exe on POST /api/grievances -> 400 (no DB row created)
        bad_ext_res = client.post(
            "/api/grievances",
            headers=auth_headers,
            data={
                "title": "Validation check",
                "description": "Disallowed executable test payload",
                "category": "drainage_waterlogging",
                "latitude": "18.52",
                "longitude": "73.85",
            },
            files={"video": ("bad.exe", b"MZtest", "application/octet-stream")},
        )
        assert bad_ext_res.status_code == 400, bad_ext_res.text
        print("PASS: HTTP POST /api/grievances rejects .exe with 400")

        # HTTP-level fail-closed 503 when DB_BACKEND=firebase is unconfigured at runtime
        saved_backend = os.environ.get("DB_BACKEND")
        saved_proj = os.environ.get("FIREBASE_PROJECT_ID")
        try:
            os.environ["DB_BACKEND"] = "firebase"
            os.environ["FIREBASE_PROJECT_ID"] = ""
            h_fb = client.get("/api/health")
            assert h_fb.status_code == 200
            assert h_fb.json()["db_backend"] == "firebase"
            assert h_fb.json()["firebase_configured"] is False

            fb_fail = client.post(
                "/api/grievances",
                headers=auth_headers,
                data={
                    "title": "Fail closed test",
                    "description": "Should fail with 503 when Firebase unconfigured",
                    "category": "drainage_waterlogging",
                    "latitude": "18.52",
                    "longitude": "73.85",
                },
            )
            assert fb_fail.status_code == 503, fb_fail.text
            assert fb_fail.json()["error"]["code"] == "FIREBASE_UNCONFIGURED", fb_fail.text
            print("PASS: HTTP POST /api/grievances fails closed with 503 FIREBASE_UNCONFIGURED")
        finally:
            if saved_backend is None:
                os.environ.pop("DB_BACKEND", None)
            else:
                os.environ["DB_BACKEND"] = saved_backend
            if saved_proj is None:
                os.environ.pop("FIREBASE_PROJECT_ID", None)
            else:
                os.environ["FIREBASE_PROJECT_ID"] = saved_proj


if __name__ == "__main__":
    run_tests()
    print("ALL_BACKEND_TESTS_PASSED")
