from __future__ import annotations

import base64
import hashlib
import hmac
import json
import secrets
import time
from typing import Iterable

from fastapi import Depends, Header, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from .config import settings
from .database import get_db
from .models import User, new_uuid, utc_now_iso


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    dk = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=2**14, r=8, p=1, dklen=32)
    return f"scrypt${base64.b64encode(salt).decode()}${base64.b64encode(dk).decode()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        scheme, salt_b64, dk_b64 = stored_hash.split("$", 2)
        if scheme != "scrypt":
            return False
        salt = base64.b64decode(salt_b64.encode())
        expected = base64.b64decode(dk_b64.encode())
        actual = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=2**14, r=8, p=1, dklen=32)
        return hmac.compare_digest(actual, expected)
    except Exception:
        return False


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(text: str) -> bytes:
    padding = "=" * ((4 - len(text) % 4) % 4)
    return base64.urlsafe_b64decode((text + padding).encode("ascii"))


def create_access_token(user: User) -> str:
    now = int(time.time())
    exp = now + settings.TOKEN_TTL_HOURS * 3600
    payload = {
        "sub": user.id,
        "username": user.username,
        "role": user.role,
        "iat": now,
        "exp": exp,
    }
    body = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    sig = hmac.new(settings.AUTH_SECRET_KEY.encode("utf-8"), body.encode("ascii"), hashlib.sha256).digest()
    return f"{body}.{_b64url_encode(sig)}"


def decode_access_token(token: str) -> dict | None:
    try:
        body, sig_b64 = token.split(".", 1)
        expected_sig = hmac.new(
            settings.AUTH_SECRET_KEY.encode("utf-8"), body.encode("ascii"), hashlib.sha256
        ).digest()
        if not hmac.compare_digest(expected_sig, _b64url_decode(sig_b64)):
            return None
        payload = json.loads(_b64url_decode(body).decode("utf-8"))
        if int(payload.get("exp", 0)) < int(time.time()):
            return None
        return payload
    except Exception:
        return None


def _api_error(http_status: int, code: str, message: str) -> HTTPException:
    return HTTPException(status_code=http_status, detail={"error": {"code": code, "message": message, "details": {}}})


def get_current_user(
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> User:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise _api_error(status.HTTP_401_UNAUTHORIZED, "UNAUTHORIZED", "Authentication required.")
    token = authorization.split(" ", 1)[1].strip()
    payload = decode_access_token(token)
    if not payload or not payload.get("sub"):
        raise _api_error(status.HTTP_401_UNAUTHORIZED, "INVALID_TOKEN", "Invalid or expired session token.")
    user = db.get(User, str(payload["sub"]))
    if not user or user.status != "ACTIVE":
        raise _api_error(status.HTTP_401_UNAUTHORIZED, "USER_INACTIVE", "User account not found or suspended.")
    return user


def require_roles(allowed: Iterable[str]):
    allowed_set = set(allowed)

    def _checker(user: User = Depends(get_current_user)) -> User:
        if user.role not in allowed_set:
            raise _api_error(
                status.HTTP_403_FORBIDDEN,
                "FORBIDDEN_ROLE",
                f"Role {user.role} is not authorised for this action.",
            )
        return user

    return _checker


def seed_admin_from_env(db: Session) -> None:
    """Idempotently seed/sync Administrator account strictly from local env vars."""
    username = settings.ADMIN_USERNAME
    password = settings.ADMIN_PASSWORD
    if not username or not password:
        return

    existing = (
        db.query(User)
        .filter(func.lower(User.username) == username.lower())
        .first()
    )
    if existing:
        existing.role = "ADMINISTRATOR"
        existing.status = "ACTIVE"
        if not verify_password(password, existing.password_hash):
            existing.password_hash = hash_password(password)
        db.commit()
        return

    admin = User(
        id=new_uuid(),
        username=username,
        email=None,
        full_name=f"{username} (Authorised Administrator)",
        password_hash=hash_password(password),
        role="ADMINISTRATOR",
        ward="All Wards (HQ)",
        status="ACTIVE",
        created_at=utc_now_iso(),
    )
    db.add(admin)
    db.commit()


def serialize_user(user: User) -> dict:
    return {
        "id": user.id,
        "username": user.username,
        "email": user.email,
        "full_name": user.full_name,
        "role": user.role,
        "department": user.department,
        "ward": user.ward,
        "phone": user.phone,
        "status": user.status,
        "created_at": user.created_at,
        "last_login_at": user.last_login_at,
    }
