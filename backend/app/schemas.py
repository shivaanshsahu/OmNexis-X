from __future__ import annotations

from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field, field_validator


class FirebaseMediaItem(BaseModel):
    url: str = Field(..., min_length=8, max_length=1024)
    media_type: str = Field(default="application/octet-stream", min_length=3, max_length=128)
    filename: Optional[str] = Field(default=None, max_length=255)
    size_bytes: Optional[int] = Field(default=None, ge=0)

    @field_validator("url")
    @classmethod
    def _validate_https_url(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned.startswith("https://"):
            raise ValueError("storage URL must use https://")
        lowered = cleaned.lower()
        if lowered.startswith(("https://example.com", "https://placeholder")):
            raise ValueError("placeholder storage URLs are not permitted")
        return cleaned


class LoginRequest(BaseModel):
    identifier: str = Field(..., min_length=1, max_length=160)
    password: str = Field(..., min_length=1, max_length=200)


import re

_INDIAN_MOBILE_RE = re.compile(r"^(\+91[-\s]?)?[6-9]\d{9}$")
_INDIAN_PIN_RE = re.compile(r"^[1-9]\d{5}$")


def _validate_optional_indian_phone(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    if not _INDIAN_MOBILE_RE.match(cleaned):
        raise ValueError("Enter a valid 10-digit Indian mobile number (starting with 6-9).")
    return cleaned


def _validate_optional_pin_code(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    if not _INDIAN_PIN_RE.match(cleaned):
        raise ValueError("Enter a valid 6-digit Indian PIN code.")
    return cleaned


class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=4, max_length=160)
    password: str = Field(..., min_length=6, max_length=200)
    username: Optional[str] = Field(default=None, max_length=80)
    phone: Optional[str] = Field(default=None, max_length=40)
    ward: Optional[str] = Field(default=None, max_length=80)
    state: Optional[str] = Field(default=None, max_length=80)
    district: Optional[str] = Field(default=None, max_length=100)
    city: Optional[str] = Field(default=None, max_length=100)
    municipal_authority: Optional[str] = Field(default=None, max_length=160)
    ward_number: Optional[str] = Field(default=None, max_length=40)
    ward_name: Optional[str] = Field(default=None, max_length=160)
    residential_address: Optional[str] = Field(default=None, max_length=600)
    pin_code: Optional[str] = Field(default=None, max_length=10)

    @field_validator("phone")
    @classmethod
    def _check_phone(cls, v: Optional[str]) -> Optional[str]:
        return _validate_optional_indian_phone(v)

    @field_validator("pin_code")
    @classmethod
    def _check_pin(cls, v: Optional[str]) -> Optional[str]:
        return _validate_optional_pin_code(v)


class FirebaseAuthSyncRequest(BaseModel):
    id_token: str = Field(..., min_length=20, max_length=8192)
    full_name: Optional[str] = Field(default=None, max_length=120)
    phone: Optional[str] = Field(default=None, max_length=40)
    ward: Optional[str] = Field(default=None, max_length=80)
    state: Optional[str] = Field(default=None, max_length=80)
    district: Optional[str] = Field(default=None, max_length=100)
    city: Optional[str] = Field(default=None, max_length=100)
    municipal_authority: Optional[str] = Field(default=None, max_length=160)
    ward_number: Optional[str] = Field(default=None, max_length=40)
    ward_name: Optional[str] = Field(default=None, max_length=160)
    residential_address: Optional[str] = Field(default=None, max_length=600)
    pin_code: Optional[str] = Field(default=None, max_length=10)

    @field_validator("phone")
    @classmethod
    def _check_phone(cls, v: Optional[str]) -> Optional[str]:
        return _validate_optional_indian_phone(v)

    @field_validator("pin_code")
    @classmethod
    def _check_pin(cls, v: Optional[str]) -> Optional[str]:
        return _validate_optional_pin_code(v)


class UpdateMeRequest(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    phone: Optional[str] = Field(default=None, max_length=40)
    ward: Optional[str] = Field(default=None, max_length=80)
    state: Optional[str] = Field(default=None, max_length=80)
    district: Optional[str] = Field(default=None, max_length=100)
    city: Optional[str] = Field(default=None, max_length=100)
    municipal_authority: Optional[str] = Field(default=None, max_length=160)
    ward_number: Optional[str] = Field(default=None, max_length=40)
    ward_name: Optional[str] = Field(default=None, max_length=160)
    residential_address: Optional[str] = Field(default=None, max_length=600)
    pin_code: Optional[str] = Field(default=None, max_length=10)

    @field_validator("phone")
    @classmethod
    def _check_phone(cls, v: Optional[str]) -> Optional[str]:
        return _validate_optional_indian_phone(v)

    @field_validator("pin_code")
    @classmethod
    def _check_pin(cls, v: Optional[str]) -> Optional[str]:
        return _validate_optional_pin_code(v)


class CreateUserRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=80)
    full_name: str = Field(..., min_length=2, max_length=120)
    email: Optional[str] = Field(default=None, max_length=160)
    password: str = Field(..., min_length=6, max_length=200)
    role: str = Field(..., pattern="^(CITIZEN|DEPARTMENT_OFFICIAL|ADMINISTRATOR)$")
    department: Optional[str] = Field(default=None, max_length=60)
    ward: Optional[str] = Field(default=None, max_length=80)
    phone: Optional[str] = Field(default=None, max_length=40)


class UpdateUserRequest(BaseModel):
    full_name: Optional[str] = Field(default=None, max_length=120)
    role: Optional[str] = Field(default=None, pattern="^(CITIZEN|DEPARTMENT_OFFICIAL|ADMINISTRATOR)$")
    department: Optional[str] = Field(default=None, max_length=60)
    ward: Optional[str] = Field(default=None, max_length=80)
    phone: Optional[str] = Field(default=None, max_length=40)
    status: Optional[str] = Field(default=None, pattern="^(ACTIVE|SUSPENDED)$")


class ConfirmRequest(BaseModel):
    citizen_id: Optional[str] = None
    note: str = ""


class AcceptRequest(BaseModel):
    official_id: Optional[str] = None
    note: str = ""


class RejectRequest(BaseModel):
    official_id: Optional[str] = None
    reason: str = Field(..., min_length=3, max_length=1500)


class AdminDecisionRequest(BaseModel):
    actor_id: str = Field(..., min_length=1)
    actor_role: str = Field(..., min_length=1)
    action: str = Field(
        ...,
        pattern="^(ACCEPT_REQUEST|APPROVE_CLOSE|REQUEST_MORE_EVIDENCE|MARK_PARTIAL|REOPEN|SPLIT_NEW_CASE|REASSIGN_DEPT|DISMISS_DISPUTE)$",
    )
    rationale: str = Field(..., min_length=3, max_length=2000)
    target_department: Optional[str] = None
    split_evidence_id: Optional[str] = None
    override_dispute_warning: bool = False


class VisionVerdict(BaseModel):
    verdict: str = "UNCERTAIN"
    standing_water_detected: Optional[bool] = None
    drain_state: Optional[str] = None
    same_scene_or_opposite_side_clues: Optional[str] = None
    occlusion_or_lighting_issues: Optional[str] = None
    confidence_score: float = Field(default=0.5, ge=0.0, le=1.0)
    uncertainty_note: Optional[str] = None
    extra: Dict[str, Any] = Field(default_factory=dict)
    raw_excerpt: Optional[str] = None


def extract_json_objects(text: str) -> List[dict]:
    """Defensive balanced-brace JSON extraction for reasoning vision models."""
    results: List[dict] = []
    if not text:
        return results
    import json
    import re

    # 1. Strip <think>...</think> blocks
    cleaned = re.sub(r"<think>.*?</think>", "", text, flags=re.DOTALL | re.IGNORECASE).strip()

    # 2. Check fenced ```json blocks first
    for m in re.finditer(r"```(?:json)?\s*(\{.*?\})\s*```", cleaned, flags=re.DOTALL | re.IGNORECASE):
        try:
            obj = json.loads(m.group(1))
            if isinstance(obj, dict):
                results.append(obj)
        except Exception:
            continue

    if results:
        return results

    # 3. Balanced-brace scan
    start = None
    depth = 0
    in_str = False
    esc = False
    for idx, ch in enumerate(cleaned):
        if esc:
            esc = False
            continue
        if ch == "\\" and in_str:
            esc = True
            continue
        if ch == '"':
            in_str = not in_str
            continue
        if in_str:
            continue
        if ch == "{":
            if depth == 0:
                start = idx
            depth += 1
        elif ch == "}" and depth > 0:
            depth -= 1
            if depth == 0 and start is not None:
                snippet = cleaned[start : idx + 1]
                try:
                    obj = json.loads(snippet)
                    if isinstance(obj, dict):
                        results.append(obj)
                except Exception:
                    pass
                start = None
    return results
