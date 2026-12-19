from __future__ import annotations

import os
import secrets
from pathlib import Path
from typing import Dict, List, Tuple

from dotenv import load_dotenv

# Resolve project root (.env lives at repo root alongside CONTRACT.md)
BACKEND_DIR = Path(__file__).resolve().parent.parent
ROOT_DIR = BACKEND_DIR.parent
load_dotenv(ROOT_DIR / ".env", override=False)


def _is_real_key(value: str | None) -> bool:
    if not value:
        return False
    stripped = value.strip()
    if not stripped:
        return False
    lowered = stripped.lower()
    if any(
        p in lowered
        for p in (
            "your-key",
            "your-olostep",
            "nvapi-key1",
            "nvapi-key2",
            "replace-with",
            "your-firebase",
            "your-messaging",
            "your-admin",
            "placeholder",
        )
    ):
        return False
    return True


def _resolve_optional_path(raw: str | None) -> Path | None:
    if not raw or not raw.strip():
        return None
    candidate = Path(raw.strip())
    if candidate.is_absolute():
        return candidate
    for base in (ROOT_DIR, BACKEND_DIR):
        resolved = (base / candidate).resolve()
        if resolved.exists():
            return resolved
    return (ROOT_DIR / candidate).resolve()


def mask_key(label: str, key: str | None) -> str:
    if not key or len(key) < 4:
        return f"{label}:unset"
    tail = key.strip()[-4:]
    return f"{label}:nvapi-...{tail}"


class Settings:
    DATABASE_URL: str = os.getenv("DATABASE_URL", f"sqlite:///{(BACKEND_DIR / 'civicresolve.db').as_posix()}")
    UPLOADS_DIR: Path = Path(os.getenv("UPLOADS_DIR", str(BACKEND_DIR / "data" / "uploads")))
    _ENV_ORIGINS: List[str] = [
        o.strip()
        for o in os.getenv(
            "CORS_ORIGINS",
            "http://localhost:3000,http://localhost:5173,http://localhost:4173,http://127.0.0.1:5173,http://127.0.0.1:4173",
        ).split(",")
        if o.strip()
    ]
    CORS_ORIGINS: List[str] = list(
        dict.fromkeys(
            _ENV_ORIGINS
            + [
                "http://localhost:3000",
                "http://localhost:5173",
                "http://localhost:4173",
                "http://127.0.0.1:5173",
                "http://127.0.0.1:4173",
                "https://civicresolve-drab.vercel.app",
            ]
        )
    )

    # Auth settings (never hardcode real passwords in source)
    AUTH_SECRET_KEY: str = os.getenv("AUTH_SECRET_KEY") or secrets.token_urlsafe(32)
    TOKEN_TTL_HOURS: int = int(os.getenv("TOKEN_TTL_HOURS", "24"))
    ADMIN_USERNAME: str = os.getenv("ADMIN_USERNAME", "").strip()
    ADMIN_PASSWORD: str = os.getenv("ADMIN_PASSWORD", "")

    # NVIDIA NIM base URLs & model IDs
    NVIDIA_BASE_URL: str = os.getenv("NVIDIA_BASE_URL", "https://integrate.api.nvidia.com/v1").rstrip("/")
    NVIDIA_RERANK_URL: str = os.getenv(
        "NVIDIA_RERANK_URL",
        "https://ai.api.nvidia.com/v1/retrieval/nvidia/nemotron-3.5-rerank-1b/reranking",
    ).rstrip("/")
    NVIDIA_REQUEST_TIMEOUT_S: float = float(os.getenv("NVIDIA_REQUEST_TIMEOUT_S", "45"))
    NVIDIA_MAX_RETRIES: int = int(os.getenv("NVIDIA_MAX_RETRIES", "4"))

    MODELS: Dict[str, str] = {
        "intake_coordination_escalation": os.getenv(
            "NVIDIA_MODEL_INTAKE", "nvidia/nemotron-3.5-lightning-30b-a3b"
        ),
        "embeddings": os.getenv("NVIDIA_MODEL_EMBED", "nvidia/nemotron-3.5-embed-1b"),
        "rerank": os.getenv("NVIDIA_MODEL_RERANK", "nvidia/nemotron-3.5-rerank-1b"),
        "routing": os.getenv("NVIDIA_MODEL_ROUTING", "nvidia/nemotron-3.5-decision-8b"),
        "vision": os.getenv("NVIDIA_MODEL_VISION", "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning"),
        "safety": os.getenv("NVIDIA_MODEL_SAFETY", "nvidia/nemoguard-jailbreak-detect"),
    }

    # Exact key resolution pool (role-specific -> pool -> default)
    _ROLE_ENV_MAP = {
        "intake": "NVIDIA_API_KEY_INTAKE",
        "coordination": "NVIDIA_API_KEY_INTAKE",
        "escalation": "NVIDIA_API_KEY_INTAKE",
        "retrieval": "NVIDIA_API_KEY_RETRIEVAL",
        "routing": "NVIDIA_API_KEY_ROUTING",
        "vision": "NVIDIA_API_KEY_VISION",
        "safety": "NVIDIA_API_KEY_SAFETY",
    }

    def __init__(self) -> None:
        self._pool_cursor = 0
        is_vercel = os.getenv("VERCEL", "").strip() == "1"
        if is_vercel:
            if not os.getenv("DATABASE_URL"):
                self.DATABASE_URL = "sqlite:////tmp/civicresolve.db"
            if not os.getenv("UPLOADS_DIR"):
                self.UPLOADS_DIR = Path("/tmp/civicresolve_uploads")
        # Resolve relative sqlite path against backend dir for consistency
        if self.DATABASE_URL.startswith("sqlite:///./"):
            rel = self.DATABASE_URL.replace("sqlite:///./", "")
            self.DATABASE_URL = f"sqlite:///{(BACKEND_DIR / rel).as_posix()}"
        if not self.UPLOADS_DIR.is_absolute():
            self.UPLOADS_DIR = (BACKEND_DIR / self.UPLOADS_DIR).resolve()
        self.UPLOADS_DIR.mkdir(parents=True, exist_ok=True)

    @property
    def db_backend(self) -> str:
        return os.getenv("DB_BACKEND", "sqlite").strip().lower() or "sqlite"

    @property
    def firebase_project_id(self) -> str:
        return os.getenv("FIREBASE_PROJECT_ID", "").strip()

    @property
    def firebase_storage_bucket(self) -> str:
        return os.getenv("FIREBASE_STORAGE_BUCKET", "").strip()

    @property
    def firebase_credentials_path(self) -> Path | None:
        return _resolve_optional_path(os.getenv("FIREBASE_CREDENTIALS_PATH"))

    @property
    def firebase_mirror_on_sqlite(self) -> bool:
        return os.getenv("FIREBASE_MIRROR_ON_SQLITE", "false").strip().lower() in ("1", "true", "yes", "on")

    @property
    def storage_backend(self) -> str:
        raw = os.getenv("STORAGE_BACKEND", "").strip().lower()
        if raw in ("local", "vercel_blob", "firebase"):
            return raw
        return "firebase" if self.db_backend == "firebase" else "local"

    @property
    def blob_read_write_token(self) -> str | None:
        raw = os.getenv("BLOB_READ_WRITE_TOKEN", "").strip()
        return raw if _is_real_key(raw) else None

    @property
    def vercel_blob_store_url(self) -> str:
        return os.getenv("VERCEL_BLOB_STORE_URL", "").strip().rstrip("/")

    @property
    def vercel_project_url(self) -> str:
        return os.getenv("VERCEL_PROJECT_URL", "").strip().rstrip("/")

    @property
    def max_image_upload_mb(self) -> int:
        raw = os.getenv("MAX_IMAGE_UPLOAD_MB", "10").strip()
        try:
            return max(1, int(raw))
        except ValueError:
            return 10

    @property
    def max_video_upload_mb(self) -> int:
        raw = os.getenv("MAX_VIDEO_UPLOAD_MB", "50").strip()
        try:
            return max(1, int(raw))
        except ValueError:
            return 50

    @property
    def pool_keys(self) -> List[str]:
        raw = os.getenv("NVIDIA_API_KEYS_POOL", "")
        return [k.strip() for k in raw.split(",") if _is_real_key(k)]

    @property
    def default_key(self) -> str | None:
        k = os.getenv("NVIDIA_API_KEY")
        return k.strip() if _is_real_key(k) else None

    def key_readiness(self) -> Dict[str, bool | int]:
        return {
            "intake": _is_real_key(os.getenv("NVIDIA_API_KEY_INTAKE")),
            "retrieval": _is_real_key(os.getenv("NVIDIA_API_KEY_RETRIEVAL")),
            "routing": _is_real_key(os.getenv("NVIDIA_API_KEY_ROUTING")),
            "vision": _is_real_key(os.getenv("NVIDIA_API_KEY_VISION")),
            "pool_count": len(self.pool_keys),
            "default": _is_real_key(os.getenv("NVIDIA_API_KEY")),
            "safety": _is_real_key(os.getenv("NVIDIA_API_KEY_SAFETY")),
            "olostep": _is_real_key(os.getenv("OLOSTEP_API_KEY")),
        }

    def resolve_key_chain(self, role: str) -> List[Tuple[str, str]]:
        """Return ordered (alias, raw_key) chain: role-specific -> pool (round-robin) -> default."""
        chain: List[Tuple[str, str]] = []
        seen: set[str] = set()

        env_name = self._ROLE_ENV_MAP.get(role)
        if env_name:
            role_key = os.getenv(env_name)
            if _is_real_key(role_key):
                val = role_key.strip()  # type: ignore[union-attr]
                chain.append((mask_key(role, val), val))
                seen.add(val)

        pool = self.pool_keys
        if pool:
            start = self._pool_cursor % len(pool)
            self._pool_cursor += 1
            for offset in range(len(pool)):
                idx = (start + offset) % len(pool)
                val = pool[idx]
                if val not in seen:
                    chain.append((mask_key(f"pool[{idx}]", val), val))
                    seen.add(val)

        default = self.default_key
        if default and default not in seen:
            chain.append((mask_key("default", default), default))

        return chain


settings = Settings()
