from __future__ import annotations

import math
from typing import Dict, List, Tuple

from sqlalchemy.orm import Session

from .models import AuditLog, Grievance, Notification, new_uuid, utc_now_iso

# Deterministic ownership matrix mapping category -> municipal department
DEPARTMENT_MATRIX: Dict[str, str] = {
    "drainage_waterlogging": "stormwater_drainage",
    "stormwater_blockage": "stormwater_drainage",
    "overflowing_culvert": "stormwater_drainage",
    "school_zone_waterlogging": "stormwater_drainage",
    "pothole_road_damage": "roads_pwd",
    "footpath_hazard": "roads_pwd",
    "broken_divider": "roads_pwd",
    "garbage_dump": "sanitation",
    "waste_pickup_missed": "sanitation",
    "bio_hazard_debris": "sanitation",
    "pipe_leakage": "water_supply",
    "contaminated_water": "water_supply",
    "low_pressure": "water_supply",
    "streetlight_outage": "street_lighting",
    "exposed_wiring": "street_lighting",
    "signal_malfunction": "street_lighting",
    "school_crossing_hazard": "school_zone_safety",
    "missing_signage": "school_zone_safety",
    "encroachment": "general_civic",
    "park_maintenance": "general_civic",
    "other_civic": "general_civic",
}

OPPOSITE_PAIRS = {
    ("NORTH", "SOUTH"),
    ("SOUTH", "NORTH"),
    ("EAST", "WEST"),
    ("WEST", "EAST"),
    ("SIDE_A", "SIDE_B"),
    ("SIDE_B", "SIDE_A"),
}

ALLOWED_TRANSITIONS: Dict[Tuple[str, str], List[str]] = {
    ("OPEN", "system"): ["ASSIGNED"],
    ("OPEN", "ADMINISTRATOR"): ["ASSIGNED", "IN_PROGRESS", "CLOSED"],
    ("ASSIGNED", "DEPARTMENT_OFFICIAL"): ["IN_PROGRESS", "ESCALATED", "PENDING_VERIFICATION"],
    ("IN_PROGRESS", "DEPARTMENT_OFFICIAL"): ["PENDING_VERIFICATION", "ESCALATED", "IN_PROGRESS"],
    ("PENDING_VERIFICATION", "CITIZEN"): ["PENDING_VERIFICATION", "DISPUTED", "PARTIALLY_RESOLVED"],
    ("ASSIGNED", "CITIZEN"): ["DISPUTED", "PARTIALLY_RESOLVED"],
    ("IN_PROGRESS", "CITIZEN"): ["DISPUTED", "PARTIALLY_RESOLVED"],
    ("PENDING_VERIFICATION", "ADMINISTRATOR"): ["IN_PROGRESS", "PARTIALLY_RESOLVED", "PENDING_VERIFICATION", "VERIFIED_RESOLVED", "CLOSED", "ASSIGNED"],
    ("DISPUTED", "ADMINISTRATOR"): ["IN_PROGRESS", "PARTIALLY_RESOLVED", "PENDING_VERIFICATION", "VERIFIED_RESOLVED", "CLOSED", "ASSIGNED"],
    ("PARTIALLY_RESOLVED", "ADMINISTRATOR"): ["IN_PROGRESS", "PARTIALLY_RESOLVED", "PENDING_VERIFICATION", "VERIFIED_RESOLVED", "CLOSED", "ASSIGNED"],
    ("ESCALATED", "ADMINISTRATOR"): ["IN_PROGRESS", "PARTIALLY_RESOLVED", "PENDING_VERIFICATION", "VERIFIED_RESOLVED", "CLOSED", "ASSIGNED"],
    ("ASSIGNED", "ADMINISTRATOR"): ["IN_PROGRESS", "PARTIALLY_RESOLVED", "ASSIGNED", "CLOSED"],
    ("IN_PROGRESS", "ADMINISTRATOR"): ["IN_PROGRESS", "PARTIALLY_RESOLVED", "ASSIGNED", "CLOSED"],
    ("VERIFIED_RESOLVED", "ADMINISTRATOR"): ["CLOSED", "IN_PROGRESS"],
    ("CLOSED", "ADMINISTRATOR"): ["IN_PROGRESS", "OPEN"],
}


def haversine_m(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371000.0
    p1 = math.radians(lat1)
    p2 = math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return r * 2 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1 - a)))


def cosine_similarity(a: List[float] | None, b: List[float] | None) -> float:
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    if na == 0.0 or nb == 0.0:
        return 0.0
    return max(-1.0, min(1.0, dot / (na * nb)))


def geo_check(
    lat1: float,
    lng1: float,
    side1: str,
    gate1: str | None,
    lat2: float,
    lng2: float,
    side2: str,
    gate2: str | None,
    accuracy_m: float | None = None,
) -> dict:
    """Hard deterministic spatial guard — ALWAYS overrides semantic similarity."""
    dist = round(haversine_m(lat1, lng1, lat2, lng2), 2)
    s1 = (side1 or "UNCERTAIN").upper()
    s2 = (side2 or "UNCERTAIN").upper()
    g1 = (gate1 or "").strip().lower()
    g2 = (gate2 or "").strip().lower()

    # Conflicting explicit sides or gate labels NEVER merge
    if (s1, s2) in OPPOSITE_PAIRS or (g1 and g2 and g1 != g2 and ("north" in g1 and "south" in g2 or "south" in g1 and "north" in g2 or "east" in g1 and "west" in g2 or "west" in g1 and "east" in g2)):
        return {
            "distance_m": dist,
            "relation": "OPPOSITE_SIDE",
            "merge_allowed": False,
            "reason": f"Hard geo_check detected opposite sides ({s1} vs {s2}) / conflicting landmarks.",
        }

    if dist > 80.0:
        return {
            "distance_m": dist,
            "relation": "DISTANT",
            "merge_allowed": False,
            "reason": f"Distance {dist}m exceeds duplicate radius (80m).",
        }

    if accuracy_m and accuracy_m > 25.0:
        return {
            "distance_m": dist,
            "relation": "UNCERTAIN",
            "merge_allowed": False,
            "reason": f"GPS accuracy ±{accuracy_m}m too noisy to permit blind merge.",
        }

    if s1 == "UNCERTAIN" or s2 == "UNCERTAIN":
        return {
            "distance_m": dist,
            "relation": "UNCERTAIN",
            "merge_allowed": False,
            "reason": "One or both reports lack side_of_road; anti-blind-merge keeps separate.",
        }

    if s1 == s2 and dist <= 12.0:
        return {
            "distance_m": dist,
            "relation": "SAME_SPOT",
            "merge_allowed": True,
            "reason": f"Same side ({s1}) within {dist}m — eligible for human duplicate review.",
        }

    if s1 == s2:
        return {
            "distance_m": dist,
            "relation": "SAME_SIDE",
            "merge_allowed": False,
            "reason": f"Same side ({s1}) but {dist}m apart — do not blind-merge.",
        }

    return {
        "distance_m": dist,
        "relation": "UNCERTAIN",
        "merge_allowed": False,
        "reason": "Road-side relation could not be verified safely.",
    }


def department_router(category: str, ai_choice: str | None = None) -> Tuple[str, str]:
    det = DEPARTMENT_MATRIX.get(category, "general_civic")
    if ai_choice and ai_choice in DEPARTMENT_MATRIX.values():
        # Deterministic matrix takes priority for core categories; log AI choice in key metadata
        return det, f"{category}:{det}"
    return det, f"{category}:{det}"


def duplicate_guard(similarity: float, geo_result: dict) -> dict:
    """Anti-blind-merge gate: geo_check ALWAYS beats semantic similarity."""
    allowed = bool(geo_result.get("merge_allowed")) and similarity >= 0.88
    return {
        "semantic_similarity": round(similarity, 4),
        "geo_relation": geo_result.get("relation"),
        "distance_m": geo_result.get("distance_m"),
        "merge_allowed": allowed,
        "verdict": "POSSIBLE_DUPLICATE_REVIEW" if allowed else "NO_MERGE",
    }


def validate_transition(from_status: str, to_status: str, actor_role: str) -> bool:
    allowed = ALLOWED_TRANSITIONS.get((from_status, actor_role), [])
    return to_status in allowed


def enforce_official_lock(
    actor_role: str,
    action: str,
    has_open_dispute: bool,
    override_dispute_warning: bool,
) -> Tuple[bool, str | None, str | None]:
    if action == "APPROVE_CLOSE":
        if actor_role != "ADMINISTRATOR":
            return False, "OFFICIAL_LOCK_ACTIVE", "Only an Authorised Administrator can close a case."
        if has_open_dispute and not override_dispute_warning:
            return (
                False,
                "DISPUTE_OVERRIDE_REQUIRED",
                "Cannot APPROVE_CLOSE while an open dispute exists without explicit override_dispute_warning=true.",
            )
    return True, None, None


def append_audit_log(
    db: Session,
    grievance_id: str,
    actor_id: str,
    actor_role: str,
    action: str,
    from_status: str | None,
    to_status: str | None,
    rationale: str | None = None,
    metadata: dict | None = None,
) -> AuditLog:
    row = AuditLog(
        id=new_uuid(),
        grievance_id=grievance_id,
        actor_id=actor_id,
        actor_role=actor_role,
        action=action,
        from_status=from_status,
        to_status=to_status,
        rationale=rationale,
        metadata_json=metadata or {},
        created_at=utc_now_iso(),
    )
    db.add(row)
    return row


def push_notification(
    db: Session,
    recipient_role: str,
    title: str,
    message: str,
    ntype: str = "info",
    grievance_id: str | None = None,
    recipient_user_id: str | None = None,
) -> Notification:
    row = Notification(
        id=new_uuid(),
        recipient_role=recipient_role,
        recipient_user_id=recipient_user_id,
        grievance_id=grievance_id,
        title=title,
        message=message,
        type=ntype,
        read=False,
        created_at=utc_now_iso(),
    )
    db.add(row)
    return row


def compute_allowed_actions(g: Grievance, has_open_dispute: bool) -> List[str]:
    actions: List[str] = []
    if g.status == "ASSIGNED":
        actions.extend(["accept", "reject", "progress"])
    if g.status == "IN_PROGRESS":
        actions.extend(["progress", "completion-evidence", "reject"])
    if g.status in ("PENDING_VERIFICATION", "ASSIGNED", "IN_PROGRESS"):
        actions.append("dispute")
    if g.status == "PENDING_VERIFICATION":
        actions.append("confirm")
    if g.status in ("PENDING_VERIFICATION", "DISPUTED", "PARTIALLY_RESOLVED", "ESCALATED"):
        actions.append("admin:decision")
    if has_open_dispute:
        actions.append("override_dispute_warning_required_for_close")
    if g.status == "CLOSED":
        actions.append("admin:REOPEN")
    return actions
